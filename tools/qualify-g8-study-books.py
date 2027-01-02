"""Actual hosted software browser original source/RGBA/interaction checks, no hardware FPS claim."""
import functools,http.server,json,pathlib,sys,threading,traceback,base64
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="e948d16eb96b1e65dc2a00a2a2e248c1eb6e2569"
CAND="b1b2a0000532cba6e8a7434e7dbf2255800b25ab"
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def main(root,out):
 out.mkdir();report={"scope":"hosted software original source and actual interaction, not hardware FPS","proofs":[],"behavior":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def open_arm(b,arm,viewport,dpr,proof=False,reduced=False):
  c=b.new_context(viewport=viewport,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page()
  errors=[];p.on("requestfailed",lambda x:errors.append({"url":x.url,"failure":x.failure}));p.on("pageerror",lambda e:errors.append({"error":str(e)}))
  if proof:p.add_init_script("""window.__studyProofMode=true;localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));""")
  try:
   p.goto(f"{origin}/{arm}/test/g8-study.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
   p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
   assert p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR??null")
   q=prof(p);assert q["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND) and q["device"]["gpuWitness"]["correctnessOnly"]
   return c,p
  except BaseException:print("boot errors",errors,flush=True);c.close();raise
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"]
  return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def frames(p,n):
  f=prof(p)["sourceCounters"]["frames"];p.wait_for_function("(n)=>__nativeWorldProfile().sourceCounters.frames>=n",arg=f+n,timeout=90000,polling=250)
 def click(p,point=(948,286)):
  old=p.evaluate("__studyWitness.serial");p.mouse.click(*world(p,point))
  p.wait_for_function("(n)=>window.__studyWitness?.serial>n",arg=old,timeout=25000,polling=100);return p.evaluate("__studyWitness")
 def patch_stats(p):return prof(p)["sourceCounters"]["studyBooksRaster"]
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
   for label,v,dpr in [("desktop",{"width":1280,"height":800},1),("physical-viewport",{"width":1536,"height":791},2.5)]:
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
    frames(p,3);initial=p.evaluate("__studyWitness");stats=patch_stats(p);frames(p,3);assert patch_stats(p)["uploads"]==stats["uploads"]
    down=click(p);assert down["pose"]["down"] and down["serial"]==1
    p.wait_for_function("()=>window.__studyWitness?.age>1.35",timeout=30000);done=p.evaluate("__studyWitness");assert done["pose"]["down"] and len(done["pose"]["angles"])==8 and done["pose"]["angles"][-1]<-.42
    active=patch_stats(p);assert active["uploads"]>stats["uploads"] and active["allocatedPixels"]==7475 and active["bytes"]==active["uploads"]*29900
    frames(p,3);assert patch_stats(p)["uploads"]==active["uploads"]
    x,y=world(p,(893,251));rx,by=world(p,(1008,316));p.screenshot(path=str(out/"down.png"),clip={"x":x,"y":y,"width":rx-x,"height":by-y})
    up=click(p);assert not up["pose"]["down"] and up["serial"]==2
    # Repeat before settled; current poses—not a reset—become the next source.
    reverse=click(p);assert reverse["pose"]["down"] and reverse["serial"]==3
    final=click(p);assert not final["pose"]["down"] and final["serial"]==4
    p.wait_for_function("()=>window.__studyWitness?.age>1.35&&window.__studyWitness.pose.fixed",timeout=30000)
    restored=p.evaluate("__studyWitness");assert restored["signature"]==initial["signature"] and restored["pose"]["angles"]==[0]*8
    p.set_viewport_size({"width":800,"height":500});p.wait_for_function("()=>__nativeWorldProfile().viewport.cssWidth===800&&!__nativeWorldProfile().authority.inputLocked",timeout=90000);frames(p,3)
    assert not p.evaluate("window.__NATIVE_ERROR??null") and p.evaluate("__studyWitness.serial")==4
    report["behavior"].append({"initial":initial,"active":active,"restored":restored,"resize":True,"trustedClicks":4});save()
   finally:c.close()
   c,p=open_arm(b,"patch",{"width":1280,"height":800},1,reduced=True)
   try:
    frames(p,2);before=patch_stats(p);p.mouse.click(*world(p,(948,286)));p.wait_for_timeout(1000)
    assert p.evaluate("__studyWitness.serial")==0 and patch_stats(p)["uploads"]==before["uploads"]
    report["behavior"].append({"reducedMotion":True});save()
   finally:c.close()
   b.close()
  report["pass"]=all(all(x["same"].values()) for x in report["proofs"]) and len(report["proofs"])==2 and len(report["behavior"])==2 and report["source"]["result"]["peak"]==0
  save();print("REPORT",json.dumps(report),flush=True);assert report["pass"],"Exact source, contextual pixels or trusted behavior failed"
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
