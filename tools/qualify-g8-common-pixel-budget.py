"""Same presented CSS/device pixels at fixed state; actual asynchronous hosted GPU timers, no hardware FPS claim."""
import functools,http.server,json,pathlib,sys,threading,traceback,statistics,math
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops,ImageFilter,ImageStat
P=pathlib.Path
BASE="84336e8d06983dce2da38550f44fa1951ebb53d1";CAND="ff5918cb8e66692cb63b837b4976959d82bd6e95"
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def metrics(a,b):
 a=Image.open(a).convert("RGB");b=Image.open(b).convert("RGB");assert a.size==b.size
 d=ImageChops.difference(a,b);h=d.histogram();hist=[h[i]+h[i+256]+h[i+512] for i in range(256)];count=sum(hist);acc=0;p95=0
 for i,n in enumerate(hist):
  acc+=n
  if acc>=count*.95:p95=i;break
 # Edge strength after excluding the screenshot border; compare displayed
 # sharpness using same pixel grid, not differently sized backing buffers.
 def edge(im):
  v=im.convert("L").filter(ImageFilter.FIND_EDGES);v=v.crop((3,3,v.width-3,v.height-3));return ImageStat.Stat(v).mean[0]
 aa=edge(a);bb=edge(b);return {"mean":sum(i*n for i,n in enumerate(hist))/count,"p95":p95,"max":max(i for i,n in enumerate(hist) if n),"edgeRatio":bb/aa if aa else 1,"size":list(a.size),"exact":hist[0]==count}
def main(root,out):
 out.mkdir();report={"scope":"actual hosted browser screenshots at same CSS/device size, asynchronous whole-frame GPU query, not physical FPS","proofs":[],"ab":[],"behavior":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def open_arm(b,arm,v,dpr,proof=False,measure=False):
  c=b.new_context(viewport=v,device_scale_factor=dpr);p=c.new_page();errs=[]
  p.on("requestfailed",lambda req:errs.append({"url":req.url,"failure":req.failure}));p.on("pageerror",lambda e:errs.append({"pageError":str(e)}))
  if proof:p.add_init_script("""window.__coalesceProofMode=true;localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));""")
  if measure:p.add_init_script("window.__pixelBudgetMeasure=true")
  p.goto(f"{origin}/{arm}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
  assert p.evaluate("window.__NATIVE_READY===true"),(arm,p.evaluate("window.__NATIVE_ERROR??null"),errs)
  q=prof(p);assert q["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND) and q["device"]["gpuWitness"]["correctnessOnly"]
  return c,p
 def frames(p,n):
  f=prof(p)["sourceCounters"]["frames"];p.wait_for_function("n=>__nativeWorldProfile().sourceCounters.frames>=n",arg=f+n,timeout=90000)
 def pt(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"];return ((ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"])
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for label,v,dpr in [("native-css",{"width":1280,"height":800},1),("high-dpr",{"width":1536,"height":791},2.5),("compact",{"width":390,"height":844},3)]:
    rows={}
    for arm in ("base","patch"):
     c,p=open_arm(b,arm,v,dpr,proof=True)
     try:
      try:p.wait_for_function("()=>(window.__pixelReceipt&&!window.__pixelReceipt.pending)||window.__NATIVE_ERROR",timeout=45000)
      except BaseException:
       print("PIXEL_RECEIPT_DIAGNOSTIC",p.evaluate("()=>({ready:window.__NATIVE_READY,error:window.__NATIVE_ERROR??null,receipt:window.__pixelReceipt??null,stop:window.__pixelStop??false,profile:typeof __nativeWorldProfile==='function'?{actions:__nativeWorldProfile().actions,authority:__nativeWorldProfile().authority,viewport:__nativeWorldProfile().viewport}:null})"),flush=True);raise
      assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
      q=p.evaluate("__pixelReceipt");assert q["revision"]>=30;q["profileViewport"]=prof(p)["viewport"]
      (out/f"{label}-{arm}-state.json").write_text(q.pop("stateJSON"));rows[arm]=q
      for scale in ("css","device"):
       p.screenshot(path=str(out/f"{label}-{arm}-{scale}.png"),scale=scale,timeout=90000)
     finally:c.close()
    scales={k:metrics(out/f"{label}-base-{k}.png",out/f"{label}-patch-{k}.png") for k in ("css","device")}
    sameState=rows["base"]["revision"]==rows["patch"]["revision"] and rows["base"]["stateSHA"]==rows["patch"]["stateSHA"]
    backing=[rows[x]["viewport"][0]*rows[x]["viewport"][1] for x in ("base","patch")]
    if label=="native-css":ok=backing[0]==backing[1] and sameState and all(x["exact"] for x in scales.values())
    else:
     ok=backing[1]<backing[0] and sameState and scales["css"]["mean"]<=2 and scales["css"]["p95"]<=8 and scales["css"]["edgeRatio"]>=.9 and scales["device"]["mean"]<=2.5 and scales["device"]["p95"]<=10 and scales["device"]["edgeRatio"]>=.85
    report["proofs"].append({"label":label,"sameLogicalState":sameState,"backingPixels":backing,"scales":scales,"pass":ok});save()
   for arm in ("base","patch","patch","base"):
    c,p=open_arm(b,arm,{"width":1536,"height":791},2.5,measure=True)
    try:
     frames(p,6);p.evaluate("window.__pixelGpuProbe.complete.length=0")
     for xy in [(550,475),(650,530),(740,590),(620,505),(550,475),(650,530)]:p.mouse.move(*pt(p,xy));frames(p,4)
     q=prof(p);times=p.evaluate("window.__pixelGpuProbe.complete.slice()");disjoint=p.evaluate("window.__pixelGpuProbe.disjoint")
     report["ab"].append({"arm":arm,"gpu":{"n":len(times),"p50":statistics.median(times) if times else None,"p95":sorted(times)[int(.95*(len(times)-1))] if times else None,"disjoint":disjoint},"viewport":q["viewport"],"profile":{k:q["profiler"][k] for k in ("callbackWorkMs","simulationPhaseCpuMs","renderAttemptCpuMs","callbackGapMs")}});save()
    finally:c.close()
   c,p=open_arm(b,"patch",{"width":1536,"height":791},2.5)
   try:
    frames(p,3)
    for label,point,key in [("rack",(761,595),"hitActions"),("portal",(405.675,278.495),"portalOpeningActions"),("tv",(266,411),"hitActions"),("wii",(259,458),"hitActions")]:
     n=prof(p)["actions"][key];p.mouse.click(*pt(p,point));p.wait_for_function("x=>__nativeWorldProfile().actions[x.key]>x.n",arg={"key":key,"n":n},timeout=30000);report["behavior"].append({"name":label,"before":n,"after":prof(p)["actions"][key]})
    p.set_viewport_size({"width":1280,"height":800});p.wait_for_function("()=>__nativeWorldProfile().viewport.cssWidth===1280&&!__nativeWorldProfile().authority.inputLocked",timeout=90000);frames(p,3);assert not p.evaluate("window.__NATIVE_ERROR??null");report["behavior"].append({"resize":True});save()
   finally:c.close()
   b.close()
  med={a:statistics.median([r["gpu"]["p50"] for r in report["ab"] if r["arm"]==a and r["gpu"]["n"]>=6]) if sum(r["arm"]==a and r["gpu"]["n"]>=6 for r in report["ab"])==2 else None for a in ("base","patch")}
  report["gpuMedian"]=med;report["gpuGain"]=None if None in med.values() else (med["base"]-med["patch"])/med["base"];report["materialGpuGain"]=report["gpuGain"] is not None and report["gpuGain"]>=.1
  report["pass"]=len(report["proofs"])==3 and all(r["pass"] for r in report["proofs"]) and len(report["behavior"])==5 and report["materialGpuGain"]
  save();print(json.dumps(report,indent=2));assert report["pass"],"Pixel budget quality/performance gate"
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();print(json.dumps(report,indent=2));raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
