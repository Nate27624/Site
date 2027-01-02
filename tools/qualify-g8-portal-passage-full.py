"""Exact full61 source A/B; actual trusted portal passage in software Chromium."""
import functools,http.server,json,pathlib,sys,threading,traceback,math
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="834460ab854ff4cb91627a2579e9885f214a9b30"
CAND="130d6f1b7707095370f7c6eda61093fe6294093f"
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def main(root,out):
 out.mkdir();report={"scope":"actual trusted browser software WebGL2; no physical FPS claim","idle":[],"passages":[],"reduced":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def open_arm(b,arm,viewport,dpr,controlled=False,reduced=False):
  c=b.new_context(viewport=viewport,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page();errors=[]
  p.on("requestfailed",lambda req:errors.append({"url":req.url,"failure":req.failure}));p.on("pageerror",lambda e:errors.append({"pageError":str(e)}))
  p.add_init_script(("window.__coalesceProofMode=true;" if controlled else "window.__coalesceProofMode=false;window.__portalTestWall=10;")+"""window.__trusted=[];document.addEventListener('click',e=>window.__trusted.push({trust:e.isTrusted,target:e.target.id,x:e.clientX,y:e.clientY}),true);localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));""")
  p.goto(f"{origin}/{arm}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
  p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
  assert p.evaluate("window.__NATIVE_READY===true"),(arm,p.evaluate("window.__NATIVE_ERROR??null"),errors)
  q=prof(p);assert q["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND) and q["device"]["gpuWitness"]["correctnessOnly"]
  return c,p,errors
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"]
  return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def wait(p,expr,timeout=90000):
  p.wait_for_function(f"()=>({expr})||window.__NATIVE_ERROR",timeout=timeout);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
 def phase(p,t,visual=False):
  p.evaluate("x=>{window.__portalTestWall=x.wall;window.__portalProofRequest=x.visual?x.wall:null}",{"wall":t,"visual":visual})
  wait(p,f"window.__passageWitness?.portal?.wall==={t}")
  if visual:wait(p,f"window.__portalContextProof?.wall==={t}")
  return p.evaluate("__passageWitness")
 def click(p,point):
  xy=world(p,point);p.mouse.move(*xy);p.wait_for_timeout(150);p.mouse.click(*xy)
 def flight_expected(age):
  x=age/3.4;lo=0;hi=1
  for i in range(48):
   u=(lo+hi)/2;v=1-u
   if 3*v*v*u*.42+3*v*u*u*.58+u*u*u<x:lo=u
   else:hi=u
  u=(lo+hi)/2;v=1-u;q=3*v*u*u+u*u*u
  fade=1-q/.24 if q<.24 else 0 if q<=.83 else (q-.83)/.17
  return (.06+.94*fade,fade,q/.24 if q<.24 else (1-q)/.76)
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for label,v,dpr in [("desktop",{"width":1280,"height":800},1),("compact",{"width":800,"height":600},1)]:
    receipts={}
    for arm in ("base","patch"):
     c,p,errors=open_arm(b,arm,v,dpr,controlled=True)
     try:
      wait(p,"window.__coalesceProofReceipt&&!window.__coalesceProofReceipt.pending")
      receipts[arm]=p.evaluate("__coalesceProofReceipt");assert not errors,errors
     finally:c.close()
    same={k:receipts["base"][k]==receipts["patch"][k] for k in ("revision","viewport","projection","frameSHA","commandSHA","pixelSHA")}
    report["idle"].append({"label":label,"same":same,"receipts":receipts});save();assert all(same.values()),same
    c,p,errors=open_arm(b,"patch",v,dpr)
    row={"label":label,"phases":[],"pass":False};report["passages"].append(row)
    try:
     click(p,(405.675,278.495));wait(p,"window.__passageWitness?.portal?.passageStarts===1")
     first=p.evaluate("__passageWitness");assert first["portal"]["activations"]==1 and first["portal"]["flight"] is not None,first
     assert first["player"]["avatarPresented"] and first["player"]["riders"]==1,first
     for age in [.2,.816,1.0,1.7,2.46,2.822,3.399]:
      visual=age>=.816
      q=phase(p,10+age,visual);f=q["portal"]["flight"];pose=q["portal"]["passage"];a,beta,travel=flight_expected(age)
      assert abs(f["scale"]-a)<1e-6 and abs(f["opacity"]-beta)<1e-6 and abs(f["age"]-age)<1e-8,(age,f,a,beta)
      assert q["player"]["riders"]==1 and q["player"]["avatarPresented"] and sum(x.get("key")=="playerCompact" for x in q["flightCommands"])==1,q
      assert q["portal"]["passageStarts"]==1
      result={"age":age,"flight":f,"pose":pose,"visiblePlayer":q["player"]["visiblePlayer"],"flightCommands":len(q["flightCommands"])}
      if visual:
       context=p.evaluate("__portalContextProof");result["context"]=context;row["phases"].append(result);save()
       assert context["outside"]==0 and context["changed"]>0 and context["mean"]<=3 and context["p95"]<=18 and context["glError"]==0 and not context["lost"],context
       p.screenshot(path=str(out/f"{label}-{age}.png"))
      else:row["phases"].append(result)
      if age==1.0:
       click(p,(405.675,278.495));wait(p,"window.__passageWitness?.portal?.activations===2")
       assert p.evaluate("__passageWitness.portal.passageStarts")==1
     end=phase(p,13.401);assert end["portal"]["flight"] is None and end["portal"]["passage"] is None and not end["flightCommands"] and end["player"]["avatarPresented"] and end["player"]["riders"]==1,end
     resource=prof(p)["sourceCounters"]["privatePortalOpening"]["passage"];assert resource["residentPixels"]==0 and resource["maxCpuPixels"]<=20000 and resource["draws"]>0 and resource["samples"]>0,resource
     row.update({"resource":resource,"trusted":p.evaluate("__trusted"),"pass":True});assert len(row["trusted"])==2 and all(x["trust"] for x in row["trusted"]) and not errors,errors
     save()
    except BaseException:
     row.update({"errors":errors,"last":p.evaluate("window.__passageWitness??null"),"nativeError":p.evaluate("window.__NATIVE_ERROR??null"),"trusted":p.evaluate("window.__trusted??[]")});save();raise
    finally:c.close()
    c,p,errors=open_arm(b,"patch",v,dpr,reduced=True)
    try:
     click(p,(405.675,278.495));p.wait_for_timeout(500);q=p.evaluate("__passageWitness")
     assert q["portal"]["activations"]==0 and q["portal"]["passageStarts"]==0 and q["portal"]["passage"] is None and q["portal"]["flight"] is None and not q["flightCommands"],q
     report["reduced"].append({"label":label,"trusted":p.evaluate("__trusted"),"pass":True});save();assert not errors,errors
    finally:c.close()
   b.close()
  report["pass"]=len(report["idle"])==2 and len(report["passages"])==2 and len(report["reduced"])==2 and all(x["pass"] for x in report["passages"])
  save();print(json.dumps(report));assert report["pass"]
 except BaseException as e:
  report["failure"]=str(e);report["trace"]=traceback.format_exc();save();print(json.dumps(report));raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
