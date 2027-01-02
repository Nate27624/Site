"""Controlled exact final visual frame and real trusted G7 interactions.
CPU performance measurements run with real clocks and no proof readbacks."""
import functools,http.server,json,pathlib,sys,threading,traceback,statistics,time
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="6f5968c123f095d966e4ee59cf1f399d2de8c715"
CAND="a3cdb9384f4ffb64cfc41f79df2a42efedfcb2b7"
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
def main(root,out):
 out.mkdir();report={"scope":"hosted exact verified preflight batch and throttled cold/warm boot; no actual hardware FPS claim","proofs":[],"ab":[],"behavior":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 http.server.ThreadingHTTPServer.request_queue_size=128
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def open_arm(b,arm,viewport,dpr,proof=False):
  c=b.new_context(viewport=viewport,device_scale_factor=dpr);p=c.new_page();errors=[]
  p.on("requestfailed",lambda req:errors.append({"url":req.url,"failure":req.failure}));p.on("pageerror",lambda e:errors.append({"pageError":str(e)}))
  if proof:p.add_init_script("""window.__coalesceProofMode=true;localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));""")
  p.goto(f"{origin}/{arm}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
  p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
  assert p.evaluate("window.__NATIVE_READY===true"),(arm,p.evaluate("window.__NATIVE_ERROR??null"),errors)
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
    c=b.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5);p=c.new_page();urls=[];errors=[]
    p.on("request",lambda req:urls.append(req.url.split("?")[0]));p.on("requestfailed",lambda req:errors.append({"url":req.url,"failure":req.failure}));p.on("pageerror",lambda e:errors.append({"pageError":str(e)}))
    try:
     cdp=c.new_cdp_session(p);cdp.send("Network.enable")
     cdp.send("Network.emulateNetworkConditions",{"offline":False,"latency":30,"downloadThroughput":8*1024*1024,"uploadThroughput":2*1024*1024,"connectionType":"wifi"})
     for phase in ("cold","warm"):
      urls.clear();start=time.perf_counter();p.goto(f"{origin}/{arm}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
      p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
      assert p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR??null")
      q=prof(p);assert q["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND)
      reg=q["sourceCounters"]["assetRegistry"];row={"arm":arm,"phase":phase,"readyWallMs":(time.perf_counter()-start)*1000,"entryBoot":q["entryBoot"],"assetRegistry":reg}
      row["requestedCanonicalPlate"]=sum(u.endswith("/test/table-consolidated-2.webp") for u in urls)
      row["requestedSelectedPlate"]=sum(u.endswith("/test/rack-variant/table-consolidated-2.webp") for u in urls)
      row["requestedVariantMap"]=sum(u.endswith("/test/rack-variant/world.json") for u in urls)
      assert reg["startupFetchBatch"]["maxInFlight"]==4 and reg["startupFetchBatch"]["orderedDecode"]
      if arm in ("base","patch"):
       selected=reg["startupFetchBatch"]["selectedRackSource"]
       assert selected["selectedSHA256"]=="2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c" and selected["selectedBytes"]==594260 and selected["skippedPredecessorBytes"]>0
       assert row["requestedCanonicalPlate"]==0,row
       if phase=="cold":assert row["requestedSelectedPlate"]>=1 and row["requestedVariantMap"]>=1,row
      report["ab"].append(row);save()
    finally:c.close()
   for mode,target in [("404","table-consolidated-2.webp"),("tampered","table-consolidated-2.webp"),("tampered","world.json")]:
    c=b.new_context(viewport={"width":1280,"height":800},device_scale_factor=1);p=c.new_page()
    try:
     def intercept(route):
      if mode=="404":route.fulfill(status=404,body="missing");return
      resp=route.fetch();raw=bytearray(resp.body());raw[len(raw)//2]^=1;route.fulfill(response=resp,body=bytes(raw))
     p.route("**/test/rack-variant/"+target,intercept)
     p.goto(f"{origin}/patch/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
     p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
     err=p.evaluate("window.__NATIVE_ERROR??null");assert err and not p.evaluate("window.__NATIVE_READY===true");assert ("HTTP 404" in err if mode=="404" else ("Unpinned" in err and target=="world.json" or "Wrong asset hash" in err)),err
     report["behavior"].append({"mode":mode,"target":target,"error":err,"pass":True});save()
    finally:c.close()
   # Corrupt or unavailable preflight inputs cannot reach the decode or GPU owner.
   for mode,target in [("404","test/world.json"),("tampered","test/world.json"),("404","frozen-art-manifest.json"),("tampered","frozen-art-manifest.json")]:
    c=b.new_context(viewport={"width":1280,"height":800},device_scale_factor=1);p=c.new_page();requests=[]
    p.on("request",lambda req:requests.append(req.url))
    try:
     def intercept(route):
      if mode=="404":route.fulfill(status=404,body="missing");return
      resp=route.fetch();raw=bytearray(resp.body());raw[len(raw)//2]^=1;route.fulfill(response=resp,body=bytes(raw))
     p.route("**/patch/"+target,intercept)
     p.goto(f"{origin}/patch/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
     p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
     err=p.evaluate("window.__NATIVE_ERROR??null");assert err and not p.evaluate("window.__NATIVE_READY===true"),err
     assert ("Asset 404" if mode=="404" else "Unpinned") in err,err
     assert not any(x.endswith("/test/rack-variant/table-consolidated-2.webp") for x in requests),requests
     report["behavior"].append({"mode":mode,"target":target,"error":err,"pass":True});save()
    finally:c.close()
   # Unused predecessor must not be contacted even when its URL fails.
   c=b.new_context(viewport={"width":1280,"height":800},device_scale_factor=1);p=c.new_page();unused=[]
   try:
    def missing_predecessor(route):
     unused.append(route.request.url);route.fulfill(status=404,body="unused predecessor")
    p.route("**/test/table-consolidated-2.webp",missing_predecessor)
    p.goto(f"{origin}/patch/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
    p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
    assert p.evaluate("window.__NATIVE_READY===true") and not unused,(p.evaluate("window.__NATIVE_ERROR??null"),unused)
    report["behavior"].append({"mode":"unused-predecessor-404","requests":len(unused),"pass":True});save()
   finally:c.close()
   b.close()
  report["pass"]=all(all(x["same"].values()) for x in report["proofs"]) and len(report["proofs"])==2 and len(report["ab"])==8 and len(report["behavior"])==8
  save();print(json.dumps(report,indent=2));assert report["pass"],"Exact final-state/command/GPU proof or actual behavior failed"
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
