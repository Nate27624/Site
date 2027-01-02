"""Actual hosted owner clock and trusted input attribution; no physical FPS claim."""
import functools,http.server,json,pathlib,sys,threading,traceback
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="e62e0ec6ca581d5c69a01b96c74d1c61629586ad"
CAND="55c93d963119bfa1dc6f5b2fa161b2dd4e43c0b2"
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
def main(root,out):
 out.mkdir();result={"scope":"actual software browser; exact controlled pixels and opt-in JS phase/delivery samples, not physical FPS","proofs":[],"behavior":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(result,indent=2))
 http.server.ThreadingHTTPServer.request_queue_size=128
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 def wait(p,expr,timeout=90000):
  p.wait_for_function(f"()=>({expr})||window.__NATIVE_ERROR",timeout=timeout);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def open_arm(b,arm,v,dpr,enable,proof):
  c=b.new_context(viewport=v,device_scale_factor=dpr,reduced_motion="no-preference");p=c.new_page();errs=[]
  p.on("requestfailed",lambda req:errs.append(req.url+" "+str(req.failure)));p.on("pageerror",lambda e:errs.append(str(e)))
  if proof:p.add_init_script("""window.__coalesceProofMode=true;localStorage.setItem('personalrealm.workshop-print.v1',JSON.stringify({index:0,start:1798849990000}));""")
  p.goto(f"{origin}/{arm}/test/g7-coalesce.html?softwareCorrectness=1"+("&profile=1" if enable else ""),wait_until="domcontentloaded")
  wait(p,"window.__NATIVE_READY===true");assert p.evaluate("__ownerBuild.commit")==(BASE if arm=="base" else CAND)
  assert p.evaluate("typeof window.__nativeWorldProfile==='function'")==enable
  return c,p,errs
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for label,v,dpr in [("desktop",{"width":1280,"height":800},1),("high-dpr",{"width":1536,"height":791},2.5)]:
    rows={}
    for name,arm,active in [("base","base",True),("patch","patch",True),("no-profile","patch",False)]:
     c,p,errors=open_arm(b,arm,v,dpr,active,True)
     try:
      wait(p,"window.__coalesceProofReceipt&&!window.__coalesceProofReceipt.pending")
      q=p.evaluate("__coalesceProofReceipt");assert q["revision"]==30 and not errors,errors
      rows[name]={k:q[k] for k in ("revision","viewport","frameSHA","commandSHA","pixelSHA")}
      has=p.evaluate("Object.hasOwn(__ownerRuntimeSnapshot(),'ownerCpu')")
      assert has==(arm=="patch" and active)
     finally:c.close()
    assert rows["base"]==rows["patch"]==rows["no-profile"],rows
    result["proofs"].append({"viewport":label,"exact":True,"receipts":rows});save()
   c,p,errors=open_arm(b,"patch",{"width":1280,"height":800},1,True,False)
   try:
    def point(x,y):
     v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"];return ((ox+sx*x)*v["cssWidth"]/v["backingWidth"],(oy+sy*y)*v["cssHeight"]/v["backingHeight"])
    a=prof(p)["profiler"]["inputDelivery"]["categories"]["native-scene"]
    p.mouse.move(*point(620,530));p.mouse.move(*point(640,550));p.mouse.click(*point(761,595))
    wait(p,"__nativeWorldProfile().actions.hitActions>=1")
    wait(p,"__nativeWorldProfile().ownerCpu.phases.submit.scene.count>=3",180000)
    q=prof(p);native=q["profiler"]["inputDelivery"]["categories"]["native-scene"]
    assert native["accepted"]>a["accepted"] and native["byEventType"]["pointerdown"]["accepted"]>=1 and native["byEventType"]["pointerup"]["accepted"]>=1 and native["byEventType"]["click"]["accepted"]>=1,native
    old=native["ignoredUntrusted"]
    p.evaluate("document.querySelector('canvas').dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:10,clientY:10,pointerId:1,isPrimary:true}))")
    q=prof(p);native=q["profiler"]["inputDelivery"]["categories"]["native-scene"];assert native["ignoredUntrusted"]==old+1,native
    cpu=q["ownerCpu"];assert cpu["ownerCount"]>=8 and cpu["sampleEvery"]==16 and cpu["historyPerOwnerPhase"]==128 and cpu["rejected"]==0
    for name in ("advance","snapshot","validation"):
     assert len(cpu["phases"][name])==cpu["ownerCount"]
     assert all(0<x["count"]<=128 and 0<=x["p50"]<=x["p95"]<=x["worst"] for x in cpu["phases"][name].values()),cpu
    assert cpu["phases"]["compose"]["scene"]["count"]>=3 and cpu["phases"]["submit"]["scene"]["count"]>=3 and not errors
    result["behavior"].append({"trusted":native,"ownerCpu":cpu,"pass":True});save()
   finally:c.close()
   b.close()
  result["pass"]=len(result["proofs"])==2 and len(result["behavior"])==1;save();print(json.dumps(result,indent=2));assert result["pass"]
 except BaseException as e:result["failure"]=str(e);result["trace"]=traceback.format_exc();save();print(json.dumps(result,indent=2));raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
