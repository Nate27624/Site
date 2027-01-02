"""Actual hosted software browser original source/RGBA/interaction checks, no hardware FPS claim."""
import functools,http.server,json,pathlib,sys,threading,traceback,base64
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="4bb7bade7af88d3498892bde5a3195b09ff01337"
CAND="4e66142e7acb20ad4325d3a9a982ae9539ff5860"
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
def main(root,out):
 out.mkdir();report={"scope":"hosted software original source and actual interaction, not hardware FPS","proofs":[],"behavior":[],"pass":False}
 def save():
  (out/"report.json").write_text(json.dumps(report,indent=2));print("CHECKPOINT",json.dumps(report),flush=True)
 http.server.ThreadingHTTPServer.request_queue_size=128
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def open_arm(b,arm,viewport,dpr,proof=False,reduced=False):
  c=b.new_context(viewport=viewport,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page()
  urls=[];p.on("request",lambda x:urls.append(x.url.split("?")[0]));errors=[];p.on("requestfailed",lambda x:errors.append({"url":x.url,"failure":x.failure}));p.on("pageerror",lambda e:errors.append({"error":str(e)}))
  if proof:p.add_init_script("""window.__studyProofMode=true;localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));""")
  try:
   p.goto(f"{origin}/{arm}/test/g8-study.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
   p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
   assert p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR??null")
   q=prof(p);assert q["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND) and q["device"]["gpuWitness"]["correctnessOnly"]
   if arm=="patch":
    assert q["sourceSeal"]["beamPlateSHA256"]=="e1afd64cb00001709b7a9ff307a1b4fb0b26aa63bc3197a7d6896dfc9fad4aed" and q["sourceSeal"]["composedTableSHA256"]=="2b8de19c588235db6b7c07c5fb0048938c26fbd21630926723efa9af71736450"
    assert sum(x.endswith("/test/beam-variant/house-3.webp") for x in urls)==1 and not any(x.endswith("/test/house-3.webp") for x in urls),urls
   return c,p
  except BaseException:print("boot errors",errors,flush=True);c.close();raise
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"]
  return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def frames(p,n):
  f=prof(p)["sourceCounters"]["frames"];p.wait_for_function("(n)=>__nativeWorldProfile().sourceCounters.frames>=n",arg=f+n,timeout=90000,polling=250)
 def click(p,point=(754,243)):
  old=p.evaluate("__studyWitness.serial");p.mouse.click(*world(p,point))
  p.wait_for_function("(n)=>window.__studyWitness?.serial>n",arg=old,timeout=25000,polling=100);return p.evaluate("__studyWitness")
 def patch_stats(p):return prof(p)["sourceCounters"]["starBeamRaster"]
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   # Independent actual original registration oracle. Every source pixel is
   # compared at 330 real browser Canvas2D frames, including interrupted ripples.
   c=b.new_context();p=c.new_page()
   try:
    p.goto(f"{origin}/patch/test/study-source-proof.html")
    p.wait_for_function("window.__sourceProof||window.__sourceError",timeout=90000)
    q=p.evaluate("({result:window.__sourceProof??null,error:window.__sourceError??null})")
    report["source"]=q;save();assert not q["error"] and q["result"]["peak"]==0 and q["result"]["count"]==330,q
   finally:c.close()
   for label,v,dpr in [("desktop",{"width":1280,"height":800},1),("physical-viewport",{"width":1536,"height":791},2.5),("compact",{"width":800,"height":500},1),("narrow",{"width":390,"height":844},3)]:
    values={}
    for arm in ("base","patch"):
     c,p=open_arm(b,arm,v,dpr,proof=True)
     try:
      p.wait_for_function("()=>window.__studyReceipt&&!window.__studyReceipt.pending",timeout=90000)
      q=p.evaluate("__studyReceipt");assert q["revision"]==30
      (out/f"{label}-{arm}.rgba").write_bytes(base64.b64decode(q.pop("crop")));values[arm]=q
     finally:c.close()
    a=(out/f"{label}-base.rgba").read_bytes();z=(out/f"{label}-patch.rgba").read_bytes();assert len(a)==len(z)>0
    diffs=[abs(x-y) for i,(x,y) in enumerate(zip(a,z)) if i%4!=3];ds=sorted(diffs)
    same={k:values["base"][k]==values["patch"][k] for k in ("revision","viewport","rect","frameSHA","commandSHA","outsideSHA")}
    same["idleOriginal"]=sum(diffs)/len(diffs)<=3 and ds[int(.95*(len(ds)-1))]<=12
    report["proofs"].append({"label":label,"same":same,"mean":sum(diffs)/len(diffs),"p95":ds[int(.95*(len(ds)-1))],"peak":max(diffs),"arms":values});save()
   # Actual trusted real-clock scene gesture, stable pose cache, repeated toggle
   # and viewport reacquisition. Original paint texture stays 115x65.
   c,p=open_arm(b,"patch",{"width":1536,"height":791},2.5)
   try:
    frames(p,3);initial=p.evaluate("__studyWitness");stats=patch_stats(p);begin=prof(p)["sourceCounters"]["frames"];t0=p.evaluate("performance.now()");frames(p,20);idle=patch_stats(p);end=prof(p)["sourceCounters"]["frames"];elapsed=p.evaluate("performance.now()")-t0
    import math
    cadence={"start":begin,"end":end,"durationMs":elapsed,"uploads":idle["uploads"]-stats["uploads"]};report["cadence"]=cadence;save()
    assert 0<cadence["uploads"]<=end-begin and cadence["uploads"]<=math.ceil(elapsed/(4000/60))+2,cadence
    click(p)
    p.wait_for_function("()=>window.__studyWitness?.age>2.6",timeout=30000)
    active=patch_stats(p);assert active["uploads"]>idle["uploads"] and active["allocatedPixels"]==11508 and active["bytes"]==active["uploads"]*46032
    click(p);click(p);click(p)
    p.wait_for_function("()=>window.__studyWitness?.age>2.6",timeout=30000)
    restored=p.evaluate("__studyWitness");assert restored["serial"]==4
    p.set_viewport_size({"width":800,"height":500});p.wait_for_function("()=>__nativeWorldProfile().viewport.cssWidth===800&&!__nativeWorldProfile().authority.inputLocked",timeout=90000);frames(p,3)
    assert not p.evaluate("window.__NATIVE_ERROR??null") and p.evaluate("__studyWitness.serial")==4
    for owner,pt in [("study",(948,286)),("display",(904.85,582.56)),("scope",(962.95,597.16)),("rack",(761,595))]:
     p.mouse.click(*world(p,pt));p.wait_for_function("name=>window.__beamRelatedWitness?.[name]?.serial>=1",arg=owner,timeout=30000)
    report["retainedInteractions"]=p.evaluate("__beamRelatedWitness");save()
    report["behavior"].append({"initial":initial,"active":active,"restored":restored,"resize":True,"trustedClicks":4});save()
   finally:c.close()
   c,p=open_arm(b,"patch",{"width":1280,"height":800},1,reduced=True)
   try:
    frames(p,2);before=patch_stats(p);p.mouse.click(*world(p,(754,243)));p.wait_for_timeout(1000)
    assert p.evaluate("__studyWitness.serial")==0 and patch_stats(p)["uploads"]==before["uploads"]
    report["behavior"].append({"reducedMotion":True});save()
   finally:c.close()
   for mode in ("404","tamper"):
    c=b.new_context(viewport={"width":1280,"height":800},device_scale_factor=1);p=c.new_page()
    try:
     def intercept(route):
      if mode=="404":route.fulfill(status=404,body="missing");return
      resp=route.fetch();raw=bytearray(resp.body());raw[len(raw)//2]^=1;route.fulfill(response=resp,body=bytes(raw))
     p.route("**/test/beam-variant/house-3.webp",intercept)
     p.goto(f"{origin}/patch/test/g8-study.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
     err=p.evaluate("window.__NATIVE_ERROR??null");assert err and not p.evaluate("window.__NATIVE_READY===true") and ("404" in err if mode=="404" else "Wrong asset hash" in err),err
     report.setdefault("faults",[]).append({"mode":mode,"error":err});save()
    finally:c.close()
   b.close()
  report["pass"]=all(all(x["same"].values()) for x in report["proofs"]) and len(report["proofs"])==4 and len(report["behavior"])==2 and len(report["faults"])==2 and "retainedInteractions" in report and report["source"]["result"]["peak"]==0
  save();print("REPORT",json.dumps(report),flush=True);assert report["pass"],"Exact source, contextual pixels or trusted behavior failed"
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
