"""Actual matched full70 source with test-only existing method wall-time attribution."""
import functools,http.server,json,pathlib,sys,threading,traceback,time,math
from playwright.sync_api import sync_playwright
P=pathlib.Path
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
class Server(http.server.ThreadingHTTPServer):
 request_queue_size=128
 daemon_threads=True
 allow_reuse_address=True
WITNESS="""(()=>{
 let current=null;
 const dist=a=>{a=a.slice().sort((x,y)=>x-y);const q=p=>a.length?a[Math.min(a.length-1,Math.ceil(a.length*p)-1)]:null;return {count:a.length,p50:q(.5),p95:q(.95),p99:q(.99),max:a.length?a.at(-1):null};};
 globalThis.__auditGL=(key,obj,method,...args)=>{
   const a=current;
   if(!a||!a.methods)return Reflect.apply(obj[method],obj,args);
   const start=performance.now();
   try{return Reflect.apply(obj[method],obj,args);}
   finally{const elapsed=performance.now()-start,r=a.rows[key]??={count:0,total:0,values:[],max:0};r.count++;r.total+=elapsed;r.max=Math.max(elapsed,r.max);if(r.values.length<10000)r.values.push(elapsed);}
 };
 globalThis.__auditFrameBegin=()=>current?performance.now():null;
 globalThis.__auditFrameEnd=t=>{if(current&&t!==null){current.frames++;current.submit.push(performance.now()-t);}};
 globalThis.__auditStart=(methods=false)=>{current={start:performance.now(),rows:{},frames:0,submit:[],methods};};
 globalThis.__auditStop=()=>{const a=current;current=null;const rows=Object.entries(a.rows).map(([key,r])=>({key,count:r.count,total:r.total,perFrame:r.total/a.frames,callsPerFrame:r.count/a.frames,dist:dist(r.values),max:r.max})).sort((x,y)=>y.total-x.total);return {durationMs:performance.now()-a.start,frames:a.frames,submit:dist(a.submit),rows};};
 globalThis.__auditCount=()=>current?.frames??0;
})()"""
BASE="4a367796e1068f6583742a725f5238a834fa59d4"
CAND="0ba376f42d7f1e80455c937322d083cd1bae49a8"
TREE="9ea008106ffcaf0152d02a23db4c628595542afe"
from PIL import Image
import base64,statistics
def main(root,out):
 out.mkdir();report={"scope":"actual hosted exact full70 matched GPU cat stroke replacement; physical FPS not claimed","rest":[],"behavior":[],"trials":[],"pass":False}
 def save(): (out/"report.json").write_text(json.dumps(report,indent=2));print("CAT_PRODUCT_RESULT",json.dumps({"rest":report["rest"],"behavior":report["behavior"],"comparison":report.get("comparison"),"pass":report["pass"],"error":report.get("error")}),flush=True)
 srv=Server(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def wait(p,expr,timeout=90000):
  p.wait_for_function(f"()=>({expr})||window.__NATIVE_ERROR",timeout=timeout)
  assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
 def arm(b,key,viewport,dpr=1,proof=False,reduced=False):
  c=b.new_context(viewport=viewport,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)));p.add_init_script(WITNESS)
  p.add_init_script(("window.__coalesceProofMode=true;" if proof else "window.__coalesceProofMode=false;")+"""window.__trusted=[];document.addEventListener('click',e=>window.__trusted.push(e.isTrusted),true);localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));""")
  p.goto(f"{origin}/{key}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded");wait(p,"window.__NATIVE_READY===true")
  q=prof(p);assert q["sourceSeal"]["buildCommit"]==(BASE if key=="base" else CAND) and q["device"]["gpuWitness"]["correctnessOnly"]
  if key=="patch":assert q["sourceSeal"]["buildTree"]==TREE and q["sourceCounters"]["catDreamRaster"]["uploads"]==0 and q["sourceCounters"]["catDreamRaster"]["allocatedPixels"]==0
  else:assert q["sourceCounters"]["catDreamRaster"]["uploads"]>0
  return c,p,errors
 def fixed(p):
  wait(p,"window.__coalesceProofReceipt&&!__coalesceProofReceipt.pending")
  rec=p.evaluate("__coalesceProofReceipt")
  raw=base64.b64decode(p.evaluate("()=>{const a=__gearPixels;let s='';for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384));return btoa(s)}"))
  return rec,raw
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"];return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def click(p,pt):
  xy=world(p,pt);p.mouse.move(*xy);p.wait_for_timeout(100);p.mouse.click(*xy)
 def frames(p,n):
  f=prof(p)["sourceCounters"]["frames"];wait(p,f"__nativeWorldProfile().sourceCounters.frames>={f+n}")
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for size,dpr in [({"width":1280,"height":800},1),({"width":800,"height":500},1),({"width":1536,"height":791},2.5)]:
    rows=[]
    for key in ["base","patch"]:
     c,p,errors=arm(b,key,size,dpr,proof=True);rows.append(fixed(p));assert not errors,errors;c.close()
    a,ar=rows[0];z,zr=rows[1];assert a["viewport"]==z["viewport"] and a["projection"]==z["projection"] and a["stateJSON"]==z["stateJSON"] and a["commandSHA"]==z["commandSHA"],"Unrelated source pose/command drift"
    W,H=z["viewport"];sx,sy,ox,oy=z["projection"];left=math.floor(ox+461*sx)-3;right=math.ceil(ox+509*sx)+3;top=math.floor(oy+338*sy)-3;bottom=math.ceil(oy+393*sy)+3
    A=Image.frombytes("RGBA",(W,H),ar).transpose(Image.Transpose.FLIP_TOP_BOTTOM);Z=Image.frombytes("RGBA",(W,H),zr).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    A.crop((left,top,right,bottom)).resize(((right-left)*5,(bottom-top)*5),Image.Resampling.NEAREST).save(out/f"base-cat-{W}.png");Z.crop((left,top,right,bottom)).resize(((right-left)*5,(bottom-top)*5),Image.Resampling.NEAREST).save(out/f"patch-cat-{W}.png")
    aa=A.tobytes();zz=Z.tobytes();n=outside=peak=total=0
    for py in range(H):
     for px in range(W):
      i=(py*W+px)*4;diff=max(abs(a-b) for a,b in zip(aa[i:i+4],zz[i:i+4]))
      if diff:
       if not(left<=px<right and top<=py<bottom):outside+=1
       else:n+=1;peak=max(peak,diff);total+=diff
    r={"viewport":[W,H],"changed":n,"outside":outside,"peak":peak,"meanChanged":total/max(1,n)};report["rest"].append(r);save()
    assert outside==0 and n<=500 and total/max(1,n)<=25,"Unrelated actual scene drift or substantial local sleep mark mismatch"
   # Trusted cat seating/petting, reduced and actual GL recovery, zero dynamic pixel transfers.
   for reduced in [False,True]:
    c,p,errors=arm(b,"patch",{"width":1280,"height":800},reduced=reduced);wait(p,"window.__dreamWitness")
    assert p.evaluate("__dreamWitness.still")==reduced
    if not reduced:
     click(p,[458,380]);wait(p,"__dreamWitness.petting===true",45000)
     frames(p,4);p.mouse.move(*world(p,[620,540]));wait(p,"__dreamWitness.petting===false",45000)
     p.evaluate("()=>{const g=document.querySelector('canvas').getContext('webgl2');window.__catLoss=g.getExtension('WEBGL_lose_context');__catLoss.loseContext()}")
     wait(p,"__nativeWorldProfile().authority.inputLocked");p.wait_for_timeout(350);p.evaluate("__catLoss.restoreContext()")
     wait(p,"window.__NATIVE_READY===true&&__nativeWorldProfile().sourceCounters.recoveryCount===1&&!__nativeWorldProfile().authority.inputLocked");frames(p,3)
     assert p.evaluate("__trusted.every(Boolean)")
    q=prof(p);assert q["sourceCounters"]["catDreamRaster"]["uploads"]==0 and q["sourceCounters"]["catDreamRaster"]["bytes"]==0 and q["sourceCounters"]["catDreamRaster"]["samples"]>0
    report["behavior"].append({"reduced":reduced,"recovery":q["sourceCounters"]["recoveryCount"],"dream":q["sourceCounters"]["catDreamRaster"],"pass":True});assert not errors,errors;save();c.close()
   # Inject a genuine invalid enum, BEFORE exact sample guard. No successful accepted frame.
   c,p,errors=arm(b,"patch",{"width":1280,"height":800});before=p.evaluate("()=>{const n=window.__full64Frame.submission;window.__catGuardFault=true;return n}")
   p.wait_for_function("window.__NATIVE_ERROR&&window.__catFaultInjected===true",timeout=30000)
   after=p.evaluate("window.__full64Frame.submission");err=p.evaluate("window.__NATIVE_ERROR");assert before==after and "ordered original dream sample" in err,(before,after,err)
   report["behavior"].append({"realInvalidEnum":True,"prior":before,"after":after,"error":err,"pass":True});save();c.close()
   # ABBA matched actual physical-size host, no timing added per GL call.
   for trial,key in enumerate(["base","patch","patch","base"]):
    c,p,errors=arm(b,key,{"width":1536,"height":791},2.5);frames(p,12)
    for phase in ["idle","movement"]:
     before=prof(p);p.evaluate("__auditStart(false)")
     if phase=="movement":
      for i in range(32):p.mouse.move(340+(i%16)*20,420+60*math.sin(i/5));p.wait_for_timeout(12)
     wait(p,"__auditCount()>=60");measure=p.evaluate("__auditStop()");q=prof(p)
     assert q["sourceCounters"]["catDreamRaster"]["uploads"]==0 if key=="patch" else q["sourceCounters"]["catDreamRaster"]["uploads"]>before["sourceCounters"]["catDreamRaster"]["uploads"]
     rec={"arm":key,"trial":trial,"phase":phase,"measure":measure,"sourceBefore":before["sourceCounters"],"sourceAfter":q["sourceCounters"],"gpuElapsed":q["gpuElapsed"],"ownerCpu":q["ownerCpu"],"profiler":q["profiler"]}
     report["trials"].append(rec);print("CAT_TRIAL",json.dumps({"arm":key,"trial":trial,"phase":phase,"measure":measure}),flush=True);(out/"report.json").write_text(json.dumps(report,indent=2))
    assert not errors,errors;c.close()
   b.close()
  comp={}
  for phase in ["idle","movement"]:
   a=[r["measure"] for r in report["trials"] if r["arm"]=="base" and r["phase"]==phase];z=[r["measure"] for r in report["trials"] if r["arm"]=="patch" and r["phase"]==phase]
   mean=lambda rs,k:statistics.mean(r["submit"][k] for r in rs)
   comp[phase]={"baseP50":mean(a,"p50"),"patchP50":mean(z,"p50"),"baseP95":mean(a,"p95"),"patchP95":mean(z,"p95"),"p50Fraction":mean(z,"p50")/mean(a,"p50"),"p95Fraction":mean(z,"p95")/mean(a,"p95")}
   comp[phase]["material"]=comp[phase]["p50Fraction"]<=.85 and comp[phase]["p95Fraction"]<=1.1
  report["comparison"]=comp;report["pass"]=True
 except Exception as e:
  report["error"]=str(e);traceback.print_exc();raise
 finally:save();srv.shutdown()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
