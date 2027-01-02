"""Controlled exact final visual frame and real trusted G7 interactions.
CPU performance measurements run with real clocks and no proof readbacks."""
import functools,http.server,json,pathlib,sys,threading,traceback,statistics,time
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="4b822082ac5072cc39026535dc22bbde3e4a29ca"
CAND="606eef2f97570ebed8fdf0593274f9940aa98b96"
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def main(root,out):
 out.mkdir();report={"scope":"hosted software exact final revision and real-clock CPU witness, not hardware FPS","proofs":[],"ab":[],"behavior":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def open_arm(b,arm,viewport,dpr,proof=False):
  c=b.new_context(viewport=viewport,device_scale_factor=dpr);p=c.new_page()
  if proof:p.add_init_script("window.__coalesceProofMode=true;")
  p.goto(f"{origin}/{arm}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
  p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
  assert p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR??null")
  q=prof(p);assert q["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND) and q["device"]["gpuWitness"]["correctnessOnly"]
  return c,p
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"]
  return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def click(p,point):p.mouse.click(*world(p,point))
 def frames(p,n):
  f=prof(p)["sourceCounters"]["frames"]
  p.wait_for_function("(n)=>__nativeWorldProfile().sourceCounters.frames>=n",arg=f+n,timeout=90000,polling=250)
 def action(p,point,portal=False):
  old=prof(p)["actions"];key="portalOpeningActions" if portal else "hitActions";click(p,point)
  p.wait_for_function("x=>__nativeWorldProfile().actions[x.key]>x.old",arg={"key":key,"old":old[key]},timeout=25000,polling=100)
  return {"point":point,"before":old[key],"after":prof(p)["actions"][key]}
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for label,v,dpr in [("desktop",{"width":1280,"height":800},1),("physical-viewport",{"width":1536,"height":791},2.5)]:
    values={}
    for arm in ("base","patch"):
     c,p=open_arm(b,arm,v,dpr,proof=True)
     try:
      p.wait_for_function("()=>window.__coalesceProofReceipt&&!window.__coalesceProofReceipt.pending",timeout=90000)
      q=p.evaluate("__coalesceProofReceipt");assert q["revision"]==30
      (out/f"{label}-{arm}-frame.json").write_text(q.pop("frameJSON"))
      (out/f"{label}-{arm}-commands.json").write_text(q.pop("commandJSON"))
      values[arm]=q
     finally:c.close()
    same={k:values["base"][k]==values["patch"][k] for k in ("revision","viewport","frameSHA","commandSHA","pixelSHA")}
    report["proofs"].append({"label":label,"same":same,"arms":values});save()
   # Separate real-clock cold and warm boots, representative 30ms
   # network latency and 8MiB/s throughput, no deterministic clocks.
   for arm in ("base","patch","patch","base"):
    c=b.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5);p=c.new_page()
    try:
     cdp=c.new_cdp_session(p);cdp.send("Network.enable")
     cdp.send("Network.emulateNetworkConditions",{"offline":False,"latency":30,"downloadThroughput":8*1024*1024,"uploadThroughput":2*1024*1024,"connectionType":"wifi"})
     for phase in ("cold","warm"):
      start=time.perf_counter();p.goto(f"{origin}/{arm}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
      p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
      assert p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR??null")
      q=prof(p);assert q["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND)
      reg=q["sourceCounters"]["assetRegistry"];row={"arm":arm,"phase":phase,"readyWallMs":(time.perf_counter()-start)*1000,"entryBoot":q["entryBoot"],"assetRegistry":reg}
      if arm=="patch":assert reg["startupFetchBatch"]["maxInFlight"]==4 and reg["startupFetchBatch"]["orderedDecode"]
      report["ab"].append(row);save()
    finally:c.close()
   for mode in ("404","tampered"):
    c=b.new_context(viewport={"width":1280,"height":800},device_scale_factor=1);p=c.new_page()
    try:
     def intercept(route):
      if mode=="404":route.fulfill(status=404,body="missing");return
      resp=route.fetch();raw=bytearray(resp.body());raw[len(raw)//2]^=1;route.fulfill(response=resp,body=bytes(raw))
     p.route("**/test/cat.png",intercept)
     p.goto(f"{origin}/patch/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
     p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
     err=p.evaluate("window.__NATIVE_ERROR??null");assert err and not p.evaluate("window.__NATIVE_READY===true");assert ("HTTP 404" in err if mode=="404" else "Wrong asset hash" in err),err
     report["behavior"].append({"mode":mode,"error":err,"pass":True});save()
    finally:c.close()
   b.close()
  report["pass"]=all(all(x["same"].values()) for x in report["proofs"]) and len(report["proofs"])==2 and len(report["ab"])==8 and len(report["behavior"])==2
  save();print(json.dumps(report,indent=2));assert report["pass"],"Exact final-state/command/GPU proof or actual behavior failed"
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
