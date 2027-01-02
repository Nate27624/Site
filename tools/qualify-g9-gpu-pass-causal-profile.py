"""Matched G7/G8 hosted software proxy, no changes to production source or hardware claims."""
import functools,http.server,threading,pathlib,sys,json,time
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]).resolve();out=P(sys.argv[2]);out.mkdir()
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
http.server.ThreadingHTTPServer.request_queue_size=128
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{server.server_port}";report={"scope":"Optional actual GPU pass sampling; hosted SwiftShader only, not active utilization, physical FPS or display scanout","viewportCSS":[1536,791],"deviceScaleFactor":2.5,"expectedBackingByArm":{"serial":[1762,907],"parallel":[1536,791]},"note":"same physical CSS viewport/DPR, different built-in product backing scales; compare complete user experience not equal raster pixel count","trials":[]}
def save(): (out/"report.json").write_text(json.dumps(report,indent=2))
def prof(p):return p.evaluate("__nativeWorldProfile()")
views={}
def point(p,x,y):
 v=views[id(p)];sx,sy,ox,oy=v["projection"];return ((ox+sx*x)*v["cssWidth"]/v["backingWidth"],(oy+sy*y)*v["cssHeight"]/v["backingHeight"])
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
  for i,arm in enumerate(["serial","parallel"]):
   tr={"arm":arm,"trial":i+1,"phases":{},"ready":False};report["trials"].append(tr);save()
   ctx=browser.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5,reduced_motion="no-preference");p=ctx.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
   try:
    start=time.monotonic();p.goto(origin+"/parallel/test/decode-normal.html?profile=1&gpuPasses=1&softwareCorrectness=1"+("&raster=css-native" if arm=="parallel" else ""),wait_until="domcontentloaded")
    p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=120000);check(p);tr["ready"]=True;tr["navigationToReadyWallMs"]=(time.monotonic()-start)*1000
    a=prof(p);assert a["sourceSeal"]["buildCommit"]=="e7deab44d722533bad249d4a350fc97aecaf9cd1" and a["sourceSeal"]["buildTree"]=="7b386ec5229585352edbc7558cdfce4b81c32c8b";assert [a["viewport"]["backingWidth"],a["viewport"]["backingHeight"]]==([1762,907] if arm=="serial" else [1536,791]);assert "swiftshader" in a["device"]["gpuWitness"]["renderer"].lower()
    assert a["gpuElapsed"]["supported"] and a["gpuElapsed"]["passTiming"],a["gpuElapsed"]
    tr["sourceSeal"]=a["sourceSeal"];tr["viewport"]=a["viewport"];views[id(p)]=a["viewport"]
    for cycle in range(2):
     time_phase(p,"idle-"+str(cycle),lambda:p.wait_for_timeout(5000),tr)
     time_phase(p,"movement-"+str(cycle),lambda:movement(p),tr)
     time_phase(p,"dailyDive-"+str(cycle),lambda:daily(p),tr)
     time_phase(p,"portal-"+str(cycle),lambda:portal(p),tr)
    # Complete a bounded long-lived visible sample. The ordinary renderer,
    # real requestAnimationFrame and existing guarded rotating timer query
    # remain unchanged; no synthetic time or query nesting.
    until=time.monotonic()+480
    while True:
     q=prof(p);check(p)
     if q["gpuElapsed"]["attemptedVisibleDraws"]>=420:break
     assert time.monotonic()<until,"Insufficient actual samples before deadline"
     p.wait_for_timeout(1000)
    tr["end"]=prof(p);g=tr["end"]["gpuElapsed"];assert not errors and g["status"]=="ready" and g["pending"]<=g["maxPending"] and g["peakPending"]<=g["maxPending"]
    assert g["wholeFrameGpuElapsedMs"]["count"]>=3 and g["portalPreparationGpuElapsedMs"]["count"]>=3
    required=("actor","printer","catDream","projector","sakura","beam","dial","shore","study","workshop","shadows","world","sky")
    assert all(g["passGpuElapsedMs"][k]["count"]>=3 for k in required),g["accepted"]
    assert g["discarded"]["failed"]==0 and g["discarded"]["error"]==0
    row={"arm":arm,"viewport":tr["viewport"],"bootMs":tr["navigationToReadyWallMs"],"status":g["status"],"attempts":g["attemptedVisibleDraws"],"accepted":g["accepted"],"discarded":g["discarded"],"whole":g["wholeFrameGpuElapsedMs"],"portal":g["portalPreparationGpuElapsedMs"],"passes":g["passGpuElapsedMs"],"callback":tr["end"]["profiler"]["callbackGapMs"],"submission":tr["end"]["profiler"]["successfulSubmissionGapMs"],"render":tr["end"]["profiler"]["renderAttemptCpuMs"]}
    print("GPU_PASS_DIAGNOSTIC",json.dumps(row,separators=(",",":")),flush=True)
    tr["pass"]=True
   except Exception as e:
    tr["error"]=str(e);tr["errors"]=errors;tr["pass"]=False
    try:tr["last"]=prof(p);print("GPU_PASS_PARTIAL",json.dumps(tr["last"].get("gpuElapsed"),separators=(",",":")),flush=True)
    except:pass
   finally:views.pop(id(p),None);ctx.close();save()
  browser.close()
 assert all(a.get("pass") for a in report["trials"]),[(a["arm"],a.get("error")) for a in report["trials"]]
 report["passed"]=True;save()
finally:server.shutdown();server.server_close()
