"""Matched G7/G8 hosted software proxy, no changes to production source or hardware claims."""
import functools,http.server,threading,pathlib,sys,json,time
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]).resolve();out=P(sys.argv[2]);out.mkdir()
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
http.server.ThreadingHTTPServer.request_queue_size=128
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{server.server_port}";report={"scope":"exact same full73 product support mesh opt-in A/B under hosted SwiftShader, no display scanout or physical FPS claim","viewportCSS":[1536,791],"deviceScaleFactor":2.5,"trials":[]}
def save(): (out/"report.json").write_text(json.dumps(report,indent=2))
def prof(p):return p.evaluate("__nativeWorldProfile()")
def point(p,x,y):
 v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"];return ((ox+sx*x)*v["cssWidth"]/v["backingWidth"],(oy+sy*y)*v["cssHeight"]/v["backingHeight"])
def moved(p,xy):p.mouse.move(*point(p,*xy))
def check(p):assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
def metric(a,b,ms):
 ap,bp=a["profiler"],b["profiler"];ca,cb=a["sourceCounters"],b["sourceCounters"]
 return {"wallMs":ms,"frames":cb["frames"]-ca["frames"],"simSteps":bp["phaseCounts"]["simulatedSteps"]-ap["phaseCounts"]["simulatedSteps"],"simulationCallbacks":bp["phaseCounts"]["simulationCallbacks"]-ap["phaseCounts"]["simulationCallbacks"],"renderAttempts":bp["phaseCounts"]["renderAttempts"]-ap["phaseCounts"]["renderAttempts"],"drawCallbacks":bp["phaseCounts"]["successfulDrawCallbacks"]-ap["phaseCounts"]["successfulDrawCallbacks"],"uploads":cb["uploads"]-ca["uploads"],"uploadedPixels":cb["uploadedPixels"]-ca["uploadedPixels"]}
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
def movement(p):
 for xy in [(550,475),(650,530),(740,590),(620,505),(800,500),(920,580),(880,620),(760,610),(650,540),(540,510),(430,470),(500,450),(600,520),(740,540),(820,600),(650,570)]:
  moved(p,xy);p.wait_for_timeout(80)
 p.wait_for_timeout(1000)
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  # Alternating orders reduce host warmup/order bias. Never substitute synthetic clock, RAF or input.
  for i,arm in enumerate(["off","1","1","off"]):
   tr={"arm":arm,"trial":i+1,"phases":{},"ready":False};report["trials"].append(tr);save()
   ctx=browser.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5,reduced_motion="no-preference");p=ctx.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
   try:
    start=time.monotonic();p.goto(origin+"/test/g8-support.html?profile=1&softwareCorrectness=1"+("" if arm=="off" else "&supportScissor="+arm),wait_until="domcontentloaded")
    p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=120000);check(p);tr["ready"]=True;tr["navigationToReadyWallMs"]=(time.monotonic()-start)*1000
    a=prof(p);assert "swiftshader" in a["device"]["gpuWitness"]["renderer"].lower();tr["sourceSeal"]=a["sourceSeal"];tr["viewport"]=a["viewport"];tr["entryBoot"]=a["entryBoot"];assert a["sourceSeal"]["buildCommit"]=="e83a61634adeb4ede47cfd32ed144e2ea3667193";assert a["sourceCounters"]["privateResponsiveAtlas"]["activeMode"]=="linear";tr["start"]=a
    time_phase(p,"idle",lambda:p.wait_for_timeout(4000),tr)
    time_phase(p,"movement",lambda:movement(p),tr)
    time_phase(p,"dailyDive",lambda:daily(p),tr)
    time_phase(p,"portal",lambda:portal(p),tr)
    time_phase(p,"postPortalIdle",lambda:p.wait_for_timeout(2000),tr)
    tr["end"]=prof(p);tr["errors"]=errors;mesh=tr["end"]["sourceCounters"]["staticScissorSupport"];assert (mesh is None if arm=="off" else mesh["matchedPlates"]>0 and mesh["clippedDestinationPixels"]<mesh["fullDestinationPixels"]);assert not errors;tr["pass"]=True
   except Exception as e:
    tr["error"]=str(e);tr["errors"]=errors;tr["pass"]=False
    try:tr["last"]=prof(p)
    except:pass
   finally:ctx.close();save()
  browser.close()
 assert all(r.get("pass") for r in report["trials"]),[(r["arm"],r.get("error")) for r in report["trials"]]
 import statistics
 def med(arm,key,field):return statistics.median(t["end"]["gpuElapsed"]["wholeFrameGpuElapsedMs"][field] if key=="gpu" else t["end"]["profiler"][key][field] for t in report["trials"] if t["arm"]==arm)
 base=med("off","gpu","p50");assert base>0
 report["gates"]={}
 for arm in ("1",):
  gpu=med(arm,"gpu","p50");cp=med(arm,"renderAttemptCpuMs","p95");base_cp=med("off","renderAttemptCpuMs","p95");gap=med(arm,"callbackGapMs","p95");base_gap=med("off","callbackGapMs","p95")
  report["gates"][arm]={"gpuP50":[base,gpu],"renderP95":[base_cp,cp],"callbackGapP95":[base_gap,gap],"pass":gpu<=.90*base and cp<=1.1*base_cp and gap<=1.1*base_gap}
 report["passed"]=True;save();print("PERF_GATE",json.dumps(report["gates"]))
finally:server.shutdown();server.server_close()
