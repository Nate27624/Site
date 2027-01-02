"""Real-clock product behavior independent of controlled visual proof."""
import functools,http.server,json,pathlib,sys,threading,traceback
from playwright.sync_api import sync_playwright
P=pathlib.Path
def main(root,out):
 out.mkdir();report={"scope":"Hosted software actual trusted input, no physical FPS","pass":False,"steps":[]}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 url=f"http://127.0.0.1:{srv.server_port}/patch/test/g8-dish.html?profile=1&softwareCorrectness=1"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"]
  return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def openp(b,reduced=False):
  c=b.new_context(viewport={"width":1280,"height":800},device_scale_factor=1,reduced_motion="reduce" if reduced else "no-preference")
  p=c.new_page();p.goto(url,wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
  assert p.evaluate("__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR??null")
  assert prof(p)["sourceSeal"]["buildCommit"]=="3620584d4f5093813f488cb580b7fa4ddbd685d4"
  return c,p
 def click(p,xy,serial,rapid=False):
  old=prof(p)["sourceCounters"]["dishCels"];point=world(p,xy);p.mouse.click(*point)
  if rapid:p.mouse.click(*point)
  p.wait_for_function("n=>window.__dishWitness?.serial===n",arg=serial,timeout=30000)
  p.wait_for_function("()=>window.__dishWitness?.active===false",timeout=40000)
  new=prof(p)["sourceCounters"]["dishCels"];assert new["uploads"]==1 and new["samples"]>old["samples"],(old,new,prof(p)["actions"])
  report["steps"].append({"trustedPoint":xy,"serial":serial,"rapid":rapid,"samples":new["samples"]-old["samples"],"oneUpload":new["uploads"]==1});save()
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   c,p=openp(b)
   try:
    click(p,(473,34),1,True)
    click(p,(477,64),2)
    p.set_viewport_size({"width":1100,"height":720})
    p.wait_for_function("()=>__nativeWorldProfile().viewport.cssWidth===1100&&!__nativeWorldProfile().authority.inputLocked",timeout=90000)
    click(p,(473,34),3)
    # Genuine browser WebGL context loss; exact fresh source lease must
    # reconstruct the immutable atlas once in the restored generation.
    old=prof(p)["sourceCounters"]["recoveryCount"]
    p.evaluate("""()=>{const g=document.querySelector('canvas').getContext('webgl2');const e=g.getExtension('WEBGL_lose_context');if(!e)throw Error('Missing real loss extension');window.__proofLoss=e;e.loseContext()}""")
    p.wait_for_function("()=>__nativeWorldProfile().authority.status!=='ready'",timeout=30000)
    p.wait_for_timeout(350);p.evaluate("window.__proofLoss.restoreContext()")
    p.wait_for_function("n=>__nativeWorldProfile().authority.status==='ready'&&__nativeWorldProfile().sourceCounters.recoveryCount>n",arg=old,timeout=90000)
    assert prof(p)["sourceCounters"]["dishCels"]["uploads"]==1
    click(p,(473,34),4)
    report["steps"].append({"genuineContextRestore":True});save()
   finally:c.close()
   c,p=openp(b,True)
   try:
    p.mouse.click(*world(p,(473,34)));p.wait_for_timeout(700);assert p.evaluate("__dishWitness?.serial===0") and prof(p)["sourceCounters"]["dishCels"]["samples"]==0
    report["steps"].append({"reducedMotion":True});save()
   finally:c.close()
   b.close()
  report["pass"]=len(report["steps"])==6;save();print(json.dumps(report));assert report["pass"]
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
