"""Actual full G8 software-host render stage CPU/driver attribution.
No simulated site, no hidden motion, no gl.finish/readback in measurements.
GL call CPU time may include previous queued work; not GPU elapsed or FPS."""
import functools,http.server,json,pathlib,sys,threading,statistics,traceback
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="e948d16eb96b1e65dc2a00a2a2e248c1eb6e2569"
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def stats(xs):
 a=sorted(xs);return {"n":len(a),"p50":statistics.median(a),"p95":a[int(.95*(len(a)-1))],"max":a[-1],"sum":sum(a)} if a else None
def main(root,out):
 out.mkdir();report={"scope":"hosted software actual G8 CPU phase / GL call latency; asynchronous queue stalls may be attributed to following guard, not GPU elapsed/presentation","sections":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def frames(p,n):
  f=prof(p)["sourceCounters"]["frames"]
  p.wait_for_function("(n)=>__nativeWorldProfile().sourceCounters.frames>=n",arg=f+n,timeout=100000,polling=200)
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"]
  return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def summarize(label,p,work):
  frames(p,3);p.evaluate("window.__g8RenderTrace.length=0")
  before=prof(p);work();after=prof(p)
  raw=p.evaluate("window.__g8RenderTrace.slice()");rows=[x for x in raw if x.get("accepted")]
  assert len(rows)>=12 and not p.evaluate("window.__NATIVE_ERROR??null"),(label,len(rows))
  phaseNames=sorted({k for r in rows for k in r["phases"] if k!="end"})
  phaseStats={k:stats([r["phases"].get(k,0) for r in rows]) for k in phaseNames}
  calls={}
  for phase in phaseNames:
   names=sorted({k for r in rows for k in r["calls"].get(phase,{})})
   calls[phase]={k:{"n":stats([r["calls"].get(phase,{}).get(k,{}).get("n",0) for r in rows]),"cpuMs":stats([r["calls"].get(phase,{}).get(k,{}).get("ms",0) for r in rows])} for k in names}
  counters={}
  for name,keys in [("nativePuppy",("uploads","bytes","depthUploads","frames")),("privatePortalOpening",("residentDraws","uploads","samples")),("nativeSpriteShadows",("builds","bodyDraws","blurDraws","gpuCalls")),("sharedActorTransaction",("dirtyBatches","acceptedBytes","combinedBatches","puppyOnlyBatches"))]:
   a,b=before["sourceCounters"].get(name,{}),after["sourceCounters"].get(name,{})
   counters[name]={k:b[k]-a[k] for k in keys if k in a and k in b}
  report["sections"].append({"label":label,"accepted":len(rows),"phaseMs":phaseStats,"callStats":calls,"renderTotalMs":stats([x["total"] for x in rows]),"counters":counters,"unseparatedProfile":{k:after["profiler"][k] for k in ("callbackWorkMs","simulationPhaseCpuMs","renderAttemptCpuMs","callbackGapMs")}})
  (out/f"{label}-raw.json").write_text(json.dumps(raw,indent=2));save()
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   c=b.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5);p=c.new_page();errors=[]
   p.on("requestfailed",lambda req:errors.append({"url":req.url,"failure":req.failure}));p.on("pageerror",lambda e:errors.append({"pageError":str(e)}))
   p.goto(f"{origin}/base/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
   p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=120000)
   assert p.evaluate("window.__NATIVE_READY===true"),(p.evaluate("window.__NATIVE_ERROR??null"),errors)
   q=prof(p);assert q["sourceSeal"]["buildCommit"]==BASE and q["device"]["gpuWitness"]["correctnessOnly"]
   report["renderer"]=q["device"]["gpuWitness"];report["viewport"]=q["viewport"]
   summarize("idle",p,lambda:frames(p,24))
   def moving():
    for xy in [(550,475),(650,530),(740,590),(620,505),(458,380),(650,570)]:p.mouse.move(*world(p,xy));frames(p,4)
   summarize("moving",p,moving)
   # User reported Daily Dive lag. Hover to open and exercise its active state.
   box=p.locator("#daily-deep-dive .trigger").bounding_box();assert box
   p.mouse.move(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
   p.wait_for_function("()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",timeout=40000)
   summarize("daily-dive-open",p,lambda:frames(p,16))
   p.keyboard.press("Escape")
   p.wait_for_function("()=>!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open&&!__nativeWorldProfile().authority.inputLocked",timeout=40000)
   old=prof(p)["actions"]["portalOpeningActions"];p.mouse.click(*world(p,(405.675,278.495)))
   p.wait_for_function("n=>__nativeWorldProfile().actions.portalOpeningActions>n",arg=old,timeout=30000)
   summarize("portal-after-click",p,lambda:frames(p,16))
   report["pass"]=len(report["sections"])==4 and all(x["accepted"]>=12 for x in report["sections"]);save();print(json.dumps(report,indent=2));assert report["pass"]
   c.close();b.close()
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
