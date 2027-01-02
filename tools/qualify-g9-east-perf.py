"""Exact full77 vs full78 east author FBO matched hosted software proxy; no readback or hardware claims."""
import functools,http.server,threading,pathlib,sys,json,time
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]).resolve();out=P(sys.argv[2]);out.mkdir()
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
http.server.ThreadingHTTPServer.request_queue_size=128
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{server.server_port}";report={"scope":"Exact full77 versus original east-only full78, normal production entry except explicit loopback SwiftShader identity; no framebuffer readback, display scanout, or physical FPS claim","viewportCSS":[1536,791],"deviceScaleFactor":2.5,"trials":[]}
def save(): (out/"report.json").write_text(json.dumps(report,indent=2))
def prof(p):return p.evaluate("__nativeWorldProfile()")
def point(p,x,y):
 v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"];return ((ox+sx*x)*v["cssWidth"]/v["backingWidth"],(oy+sy*y)*v["cssHeight"]/v["backingHeight"])
def moved(p,xy):p.mouse.move(*point(p,*xy))
def check(p):assert not p.evaluate("window.__NATIVE_ERROR??null")
def quant(p):
 m=p["profiler"];g=p.get("gpuElapsed") or {};
 return {"renderAttemptCpuMs":m["renderAttemptCpuMs"],"callbackWorkMs":m["callbackWorkMs"],"callbackGapMs":m["callbackGapMs"],"successfulSubmissionGapMs":m["successfulSubmissionGapMs"],"wholeFrameGpuElapsedMs":g.get("wholeFrameGpuElapsedMs"),"gpuElapsed":g}
def metric(a,b,ms):
 ap,bp=a["profiler"],b["profiler"];ca,cb=a["sourceCounters"],b["sourceCounters"]
 return {"wallMs":ms,"frames":cb["frames"]-ca["frames"],"simSteps":bp["phaseCounts"]["simulatedSteps"]-ap["phaseCounts"]["simulatedSteps"],"simulationCallbacks":bp["phaseCounts"]["simulationCallbacks"]-ap["phaseCounts"]["simulationCallbacks"],"renderAttempts":bp["phaseCounts"]["renderAttempts"]-ap["phaseCounts"]["renderAttempts"],"drawCallbacks":bp["phaseCounts"]["successfulDrawCallbacks"]-ap["phaseCounts"]["successfulDrawCallbacks"],"uploads":cb["uploads"]-ca["uploads"],"uploadedPixels":cb["uploadedPixels"]-ca["uploadedPixels"],"calls":cb["calls"]-ca["calls"],"endCumulative":quant(b)}
def time_phase(p,label,fn,tr):
 a=prof(p);start=time.monotonic();fn();elapsed=(time.monotonic()-start)*1000;check(p);b=prof(p);tr["phases"][label]=metric(a,b,elapsed);save()
def daily(p):
 trigger=p.locator("#daily-deep-dive .trigger");box=trigger.bounding_box();assert box
 x=box["x"]+box["width"]/2;y=box["y"]+box["height"]/2
 p.mouse.move(x-3,y);p.mouse.move(x+3,y)
 p.wait_for_function("document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open||window.__NATIVE_ERROR",timeout=45000);check(p)
 p.wait_for_timeout(750);p.keyboard.press("Escape")
 p.wait_for_function("!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open&&!__nativeWorldProfile().authority.inputLocked||window.__NATIVE_ERROR",timeout=45000);check(p)
 moved(p,(650,570));p.wait_for_timeout(500)
def portal(p):
 old=prof(p)["actions"]["portalOpeningActions"];xy=point(p,405.675,278.495);p.mouse.move(*xy);p.mouse.click(*xy)
 p.wait_for_function("n=>__nativeWorldProfile().actions.portalOpeningActions>n||window.__NATIVE_ERROR",arg=old,timeout=45000);check(p)
 for xy in [(420,300),(440,330),(460,360),(500,390),(540,430),(590,460),(650,505),(700,535)]:
  moved(p,xy);p.wait_for_timeout(80)
 p.wait_for_timeout(3200)
def east_active(p,arm):
 old=prof(p)["actions"]["hitActions"];xy=point(p,1303,206);p.mouse.move(*xy);p.mouse.click(*xy)
 if arm=="patch":p.wait_for_function("n=>__nativeWorldProfile().actions.hitActions>n||window.__NATIVE_ERROR",arg=old,timeout=45000);check(p)
 p.wait_for_timeout(2200);moved(p,(650,570));p.wait_for_timeout(400)
def warm_return(p,ctx):
 other=ctx.new_page();other.goto("about:blank");other.bring_to_front()
 try:
  p.wait_for_function("document.hidden",timeout=8000)
  p.wait_for_timeout(800);a=prof(p);p.wait_for_timeout(400);b=prof(p);assert a["sourceCounters"]["frames"]==b["sourceCounters"]["frames"],(a["sourceCounters"]["frames"],b["sourceCounters"]["frames"])
  start=time.monotonic();p.bring_to_front();p.wait_for_function("n=>!document.hidden&&__nativeWorldProfile().authority.status==='ready'&&__nativeWorldProfile().sourceCounters.frames>n||window.__NATIVE_ERROR",arg=b["sourceCounters"]["frames"],timeout=45000);check(p);elapsed=(time.monotonic()-start)*1000
  after=prof(p);return {"observed":True,"hiddenZeroFrameWork":True,"returnWallMs":elapsed,"east":after["sourceCounters"].get("eastIsleRaster"),"recoveryCount":after["sourceCounters"]["recoveryCount"]}
 finally:other.close()
def movement(p):
 for xy in [(550,475),(650,530),(740,590),(620,505),(800,500),(920,580),(880,620),(760,610),(650,540),(540,510),(430,470),(500,450),(600,520),(740,540),(820,600),(650,570)]:
  moved(p,xy);p.wait_for_timeout(80)
 p.wait_for_timeout(1000)
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  # Alternating orders reduce host warmup/order bias. Never substitute synthetic clock, RAF or input.
  for i,arm in enumerate(["base","patch","patch","base","base","patch"]):
   tr={"arm":arm,"trial":i+1,"phases":{},"ready":False};report["trials"].append(tr);save()
   ctx=browser.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5,reduced_motion="no-preference");p=ctx.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
   try:
    start=time.monotonic();p.goto(origin+"/"+arm+"/test/east-perf.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
    p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=120000);check(p);tr["ready"]=True;tr["navigationToReadyWallMs"]=(time.monotonic()-start)*1000
    a=prof(p);assert "swiftshader" in a["device"]["gpuWitness"]["renderer"].lower();tr["sourceSeal"]=a["sourceSeal"];tr["viewport"]=a["viewport"];tr["entryBoot"]=a["entryBoot"];assert a["sourceSeal"]["buildCommit"]==("27640ac3cdb54f716be814176faacb468944d128" if arm=="base" else "98a7e9939f5ca49e28f8a6f3765764abd81b6514");assert [a["viewport"]["backingWidth"],a["viewport"]["backingHeight"]]==[1762,907],a["viewport"];assert a["sourceCounters"]["privateResponsiveAtlas"]["activeMode"]=="linear";assert a["sourceSeal"]["packedSkyRawSHA256"]=="f93164eb5ae3aafa61bd492afa0527fb92bf7f4fe57f895de54d64567a203ac2";tr["start"]=a
    time_phase(p,"idle",lambda:p.wait_for_timeout(4000),tr)
    time_phase(p,"eastActive",lambda:east_active(p,arm),tr)
    time_phase(p,"movement",lambda:movement(p),tr)
    time_phase(p,"dailyDive",lambda:daily(p),tr)
    tr["end"]=prof(p);tr["errors"]=errors;w=tr["end"]["sourceCounters"].get("eastIsleRaster");assert (w is None if arm=="base" else w["uploads"]==2 and w["guards"]==1 and w["passes"]>1),w;assert not errors
    try:
     tr["warmReturn"]=warm_return(p,ctx);assert tr["warmReturn"]["east"] is None if arm=="base" else tr["warmReturn"]["east"]["uploads"]==2
    except Exception as e:tr["warmReturn"]={"observed":False,"error":str(e)}
    tr["pass"]=True
   except Exception as e:
    tr["error"]=str(e);tr["errors"]=errors;tr["pass"]=False
    try:tr["last"]=prof(p)
    except:pass
   finally:ctx.close();save()
  browser.close()
 assert all(r.get("pass") for r in report["trials"]),[(r["arm"],r.get("error")) for r in report["trials"]]
 import statistics
 keys=("renderAttemptCpuMs","callbackWorkMs","callbackGapMs","successfulSubmissionGapMs","wholeFrameGpuElapsedMs")
 def med(arm,key,field):
  n=[quant(t["end"])[key][field] for t in report["trials"] if t["arm"]==arm and quant(t["end"])[key] is not None and quant(t["end"])[key][field] is not None];return statistics.median(n) if len(n)==3 else None
 report["gates"]={}
 for key in keys:
  item={}
  for field in ("p50","p95"):
   base,patch=med("base",key,field),med("patch",key,field);item[field]={"base":base,"patch":patch,"ratio":patch/base if base and patch is not None else None}
  report["gates"][key]=item
 report["phaseMedians"]={}
 for label in ("idle","eastActive","movement","dailyDive"):
  r={}
  for arm in ("base","patch"):
   z=[t["phases"][label] for t in report["trials"] if t["arm"]==arm];r[arm]={k:statistics.median(t[k]/t["wallMs"]*1000 for t in z) for k in ("frames","drawCallbacks","renderAttempts","calls","uploads","uploadedPixels")};r[arm]["callsPerDraw"]=statistics.median(t["calls"]/t["frames"] for t in z if t["frames"]>0)
  report["phaseMedians"][label]=r
 tails=[x["p95"]["ratio"] for x in report["gates"].values() if x["p95"]["ratio"] is not None]
 report["allGpuAvailable"]=report["gates"]["wholeFrameGpuElapsedMs"]["p95"]["ratio"] is not None
 returnsAvailable=all(t["warmReturn"].get("observed") for t in report["trials"]);returnBase=statistics.median(t["warmReturn"]["returnWallMs"] for t in report["trials"] if t["arm"]=="base") if returnsAvailable else None;returnPatch=statistics.median(t["warmReturn"]["returnWallMs"] for t in report["trials"] if t["arm"]=="patch") if returnsAvailable else None;report["warmReturn"]={"base":returnBase,"patch":returnPatch,"ratio":returnPatch/returnBase if returnsAvailable else None,"observed":returnsAvailable,"trials":[t["warmReturn"] for t in report["trials"]]};report["hold"]=any(x>1.1 for x in tails) or sum(x>=1.07 for x in tails)>=2 or not returnsAvailable or returnPatch>1.1*returnBase
 report["trialSummaries"]=[{"arm":t["arm"],"trial":t["trial"],"metrics":{k:{f:quant(t["end"])[k][f] for f in ("p50","p95","count")} if quant(t["end"])[k] is not None else None for k in keys},"east":t["end"]["sourceCounters"].get("eastIsleRaster")} for t in report["trials"]]
 report["passed"]=True;save();print("PERF_GATE",json.dumps({"gates":report["gates"],"phaseMedians":report["phaseMedians"],"allGpuAvailable":report["allGpuAvailable"],"hold":report["hold"],"warmReturn":report["warmReturn"],"trialSummaries":report["trialSummaries"]}))
finally:server.shutdown();server.server_close()
