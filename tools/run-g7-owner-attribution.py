"""Run the exact G7 attribution fixture at the physical user's viewport and a
common desktop size. Hosted SwiftShader evidence is attribution, not FPS."""
import functools,http.server,json,pathlib,sys,threading
from playwright.sync_api import sync_playwright
P=pathlib.Path
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def verify(page):
 p=page.evaluate("__nativeWorldProfile()")
 assert p["sourceSeal"]["buildCommit"]=="9ce96dcdcde5836d88d95d021e5dc19822e32a3a"
 assert p["device"]["gpuWitness"]["correctnessOnly"] and not p["device"]["gpuWitness"]["physicalCandidate"]
 return p
def project(p,v):
 sx,sy,ox,oy=v["projection"]
 return (ox+sx*p[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*p[1])*v["cssHeight"]/v["backingHeight"]
def main(root,out):
 out.mkdir()
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 report={"scope":"actual hosted software attribution, not physical device","arms":[]}
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for label,viewport,dpr in [("physical-viewport",{"width":1536,"height":791},2.5),("desktop",{"width":1280,"height":800},1)]:
    ctx=b.new_context(viewport=viewport,device_scale_factor=dpr)
    page=ctx.new_page();errs=[];page.on("pageerror",lambda e:errs.append(str(e)))
    try:
     page.goto(f"http://127.0.0.1:{srv.server_port}/test/g7-owner-attribution.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
     page.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
     p=verify(page);assert not page.evaluate("window.__NATIVE_ERROR??null")
     for mode in ("idle","moving","daily"):
      start=page.evaluate("()=>{__ownerAttribution.reset();const p=__nativeWorldProfile();return {frame:p.sourceCounters.frames,steps:p.scheduler.simulated};}")
      if mode=="moving":
       for xyz in [(510,470),(540,480),(570,510),(600,535),(630,555),(660,565),(620,550),(580,520)]:
        x,y=project(xyz,p["viewport"]);page.mouse.move(x,y)
      elif mode=="daily":
       box=page.locator("#daily-deep-dive .trigger").bounding_box();assert box
       page.mouse.move(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
       page.wait_for_function("()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",timeout=30000)
      page.wait_for_function("(f)=>__nativeWorldProfile().sourceCounters.frames>=f+20",arg=start["frame"],timeout=90000,polling=250)
      a=page.evaluate("""()=>{const p=__nativeWorldProfile();return {frame:p.sourceCounters.frames,steps:p.scheduler.simulated,viewport:p.viewport,profile:p.profiler,attribution:__ownerAttribution.snapshot(),error:window.__NATIVE_ERROR??null}}""")
      assert not a["error"] and not errs
      frames=a["frame"]-start["frame"];steps=a["steps"]-start["steps"]
      assert frames>=20 and steps>=frames
      row={"label":label,"mode":mode,"frames":frames,"steps":steps,"viewport":a["viewport"],"attribution":a["attribution"]}
      row["ranked"]=[{"phase":k,"msPerSubmit":round(v["totalMs"]/frames,3),"count":v["count"],"p50":v["p50"],"p95":v["p95"]} for k,v in sorted(a["attribution"].items(),key=lambda kv:-kv[1]["totalMs"])]
      report["arms"].append(row);(out/"report.json").write_text(json.dumps(report,indent=2));print(json.dumps({"label":label,"mode":mode,"frames":frames,"steps":steps,"ranked":row["ranked"][:22]},indent=2),flush=True)
      if mode=="daily":page.keyboard.press("Escape")
    finally:ctx.close()
   b.close()
 finally:srv.shutdown();srv.server_close()
 assert len(report["arms"])==6
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
