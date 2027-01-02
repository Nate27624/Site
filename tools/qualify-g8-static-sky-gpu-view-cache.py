"""Actual exact source opt-in GPU pass timer verification, not physical FPS."""
import functools,http.server,json,pathlib,sys,threading,traceback,math
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="cb4e56c7bf644fc6bd96b082558b78c66900e2fb"
CAND="6fba9ae6e4b35a02098968e06d77643e1f7a43b3"
TREE="95e81129e1b1535174772915cd38176b87d1f459"
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
class Server(http.server.ThreadingHTTPServer):
 request_queue_size=128
 daemon_threads=True
 allow_reuse_address=True
WITNESS="""(()=>{
 const p=WebGL2RenderingContext.prototype,w=window.__gpuWitness={extension:0,create:0,begin:0,end:0,query:0,result:0,del:0,active:0,maxActive:0,finish:0,readback:0,foreignCheck:0};
 const methods={getExtension:"extension",createQuery:"create",beginQuery:"begin",endQuery:"end",getQuery:"query",getQueryParameter:"result",deleteQuery:"del",finish:"finish",readPixels:"readback"};
 for(const [name,key] of Object.entries(methods)){const old=p[name];if(typeof old!=="function")throw Error("actual GL method unavailable "+name);
  p[name]=function(...args){if(name!=="getExtension"||args[0]==="EXT_disjoint_timer_query_webgl2"){w[key]++;if(name==="beginQuery"){w.active++;w.maxActive=Math.max(w.maxActive,w.active);}else if(name==="endQuery")w.active--;}return Reflect.apply(old,this,args);};
 }
})()"""
def main(root,out):
 out.mkdir();report={"scope":"Actual hosted SwiftShader EXT_disjoint_timer_query_webgl2; optional elapsed command intervals, not physical FPS, presentation or active utilization","pass":False,"controlled":[],"phases":[],"guards":[]}
 def save():
  (out/"report.json").write_text(json.dumps(report,indent=2));print("GPU_PASS_CHECKPOINT",json.dumps(report),flush=True)
 srv=Server(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def wait(p,expr,timeout=90000):
  p.wait_for_function(f"()=>({expr})||window.__NATIVE_ERROR",timeout=timeout);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
 def arm(b,key,mode,proof=False,size=None,dpr=1):
  c=b.new_context(viewport=size or {"width":1536,"height":791},device_scale_factor=dpr);p=c.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)));p.add_init_script(WITNESS)
  p.add_init_script(("window.__coalesceProofMode=true;" if proof else "window.__coalesceProofMode=false;")+"""localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798850000000}));""")
  p.goto(f"{origin}/{key}/test/g7-coalesce.html?{mode}&softwareCorrectness=1",wait_until="domcontentloaded");wait(p,"window.__NATIVE_READY===true");assert p.evaluate("__ownerBuild.commit")== (BASE if key=="base" else CAND)
  return c,p,errors
 def frames(p,n):
  f=p.evaluate("__full64Frame?.submission??0");wait(p,f"window.__full64Frame?.submission>={f+n}",120000)
 def world(p,pt):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"];return ((ox+sx*pt[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*pt[1])*v["cssHeight"]/v["backingHeight"])
 def open_daily(p):
  e=p.locator("#daily-deep-dive .trigger").bounding_box();assert e
  x=e["x"]+e["width"]/2;y=e["y"]+e["height"]/2
  p.mouse.move(700,350);p.mouse.move(x-3,y);p.mouse.move(x+3,y)
  wait(p,"document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",30000)
 def cache(p):return prof(p)["sourceCounters"]["packedSky"]["viewCache"]
 def check(p):
  q=prof(p);s=cache(p)
  assert s["valid"] and s["allocatedPixels"]==q["viewport"]["backingWidth"]*q["viewport"]["backingHeight"] and s["allocations"]-s["releases"]==1 and s["conversions"]==s["allocations"] and s["peakPixels"]<=s["cap"],s
  return s
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for size,dpr in [({"width":1280,"height":800},1),({"width":800,"height":500},1),({"width":390,"height":844},2),({"width":1536,"height":791},2.5)]:
    fixed=[]
    for armkey in ["base","patch"]:
     c,p,errors=arm(b,armkey,"profile=0",proof=True,size=size,dpr=dpr);wait(p,"window.__coalesceProofReceipt&&!__coalesceProofReceipt.pending");r=p.evaluate("__coalesceProofReceipt");w=p.evaluate("__gpuWitness")
     assert w["extension"]==w["create"]==w["begin"]==w["query"]==w["result"]==w["del"]==0,w
     fixed.append(r);assert not errors,errors;c.close()
    for k in ["frameSHA","commandSHA","pixelSHA","stateSHA"]:assert fixed[0][k]==fixed[1][k],(k,size,dpr,fixed[0][k],fixed[1][k])
    report["controlled"].append({"size":size,"dpr":dpr,"pixels":fixed[0]["pixelSHA"]});save()
   for phase in ["idle","movement"]:
    for armkey in ["base","patch","patch","base"]:
     c,p,errors=arm(b,armkey,"profile=1",dpr=2.5);frames(p,12)
     if armkey=="patch":a=check(p);frames(p,10);assert check(p)["conversions"]==a["conversions"]
     p.evaluate("window.__portalPerfMode=true;window.__portalPerfRows=[]")
     if phase=="movement":
      for i in range(24):
       pt=[[620,540],[458,380],[520,400],[900,360],[1040,310],[730,430]][i%6]
       p.mouse.move(*world(p,pt));frames(p,3)
     else:frames(p,72)
     q=prof(p);g=q["gpuElapsed"];w=p.evaluate("__gpuWitness");rows=p.evaluate("__portalPerfRows");assert g["supported"] and g["status"]=="ready" and not g["active"] and w["maxActive"]==1 and w["finish"]==w["readback"]==0
     assert g["wholeFrameGpuElapsedMs"]["count"]>=4 and g["passGpuElapsedMs"]["sky"]["count"]>=4,g
     ms=sorted(r["ms"] for r in rows);report["phases"].append({"phase":phase,"arm":armkey,"gpu":g,"cpu":{"count":len(ms),"p50":ms[len(ms)//2],"p95":ms[int(len(ms)*.95)]},"viewport":q["viewport"]});assert not errors,errors;c.close();save()
   c,p,errors=arm(b,"patch","profile=1",size={"width":1280,"height":800});frames(p,8);a=check(p)
   p.set_viewport_size({"width":800,"height":500});wait(p,"__nativeWorldProfile().viewport.cssWidth===800&&!__nativeWorldProfile().authority.inputLocked");frames(p,8);d=check(p);assert d["conversions"]>a["conversions"] and d["releases"]>a["releases"]
   p.set_viewport_size({"width":1280,"height":800});wait(p,"__nativeWorldProfile().viewport.cssWidth===1280&&!__nativeWorldProfile().authority.inputLocked");frames(p,8);e=check(p);assert e["conversions"]>d["conversions"] and e["releases"]>d["releases"]
   p.evaluate("()=>{const g=document.querySelector('canvas').getContext('webgl2');window.__loss=g.getExtension('WEBGL_lose_context');__loss.loseContext()}")
   wait(p,"__nativeWorldProfile().authority.inputLocked");p.wait_for_timeout(350);p.evaluate("__loss.restoreContext()");wait(p,"window.__NATIVE_READY===true&&__nativeWorldProfile().sourceCounters.recoveryCount===1&&!__nativeWorldProfile().authority.inputLocked")
   frames(p,10);f=check(p);assert f["allocations"]==f["conversions"]==1
   report["guards"].append({"resizeAndRecovery":True,"before":a,"compact":d,"returned":e,"recovered":f});assert not errors,errors;c.close();b.close()
  report["material"]={}
  for phase in ["idle","movement"]:
   r=[x for x in report["phases"] if x["phase"]==phase];dist=lambda k,n:sum(x["gpu"]["wholeFrameGpuElapsedMs"][n] for x in r if x["arm"]==k)/2
   sky=lambda k:sum(x["gpu"]["passGpuElapsedMs"]["sky"]["p50"] for x in r if x["arm"]==k)/2
   gain=1-dist("patch","p50")/dist("base","p50")
   report["material"][phase]={"wholeMedianGain":gain,"p95Ratio":dist("patch","p95")/dist("base","p95"),"skyMedianGain":1-sky("patch")/sky("base"),"pass":gain>=.10 and dist("patch","p95")<=1.10*dist("base","p95")}
  report["pass"]=True
 except Exception as e:
  report["error"]=str(e);traceback.print_exc();raise
 finally:
  save();srv.shutdown()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
