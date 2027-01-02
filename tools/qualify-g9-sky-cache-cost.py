"""Matched G7/G8 hosted software proxy, no changes to production source or hardware claims."""
import functools,http.server,threading,pathlib,sys,json,time
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]).resolve();out=P(sys.argv[2]);out.mkdir()
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
http.server.ThreadingHTTPServer.request_queue_size=128
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{server.server_port}";report={"scope":"matched original user-like visible scene actions under hosted SwiftShader, no display scanout or physical FPS claim","viewportCSS":[1536,791],"deviceScaleFactor":2.5,"expectedBackingByArm":{"serial":[1762,907],"parallel":[1762,907]},"note":"same viewport/backing and exact source; isolated same GPU shader output cache","trials":[]}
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
  # Alternating orders reduce host warmup/order bias. Never substitute synthetic clock, RAF or input.
  for i,arm in enumerate(["serial","parallel","parallel","serial","serial","parallel"]):
   tr={"arm":arm,"trial":i+1,"phases":{},"ready":False};report["trials"].append(tr);save()
   ctx=browser.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5,reduced_motion="no-preference");p=ctx.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
   try:
    start=time.monotonic();p.goto(origin+f"/parallel/test/decode-normal.html?profile=1&softwareCorrectness=1"+("&skyCache=1" if arm=="parallel" else ""),wait_until="domcontentloaded")
    p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=120000);check(p);tr["ready"]=True;tr["navigationToReadyWallMs"]=(time.monotonic()-start)*1000
    a=prof(p);assert a["sourceSeal"]["buildCommit"]=="9b9bfb08720418b75069f19cb6accba8a7cb0ad3";assert [a["viewport"]["backingWidth"],a["viewport"]["backingHeight"]]==[1762,907];assert "swiftshader" in a["device"]["gpuWitness"]["renderer"].lower();tr["sourceSeal"]=a["sourceSeal"];tr["viewport"]=a["viewport"];views[id(p)]=a["viewport"];tr["entryBoot"]=a["entryBoot"];tr["start"]=a
    time_phase(p,"idle",lambda:p.wait_for_timeout(4000),tr)
    time_phase(p,"movement",lambda:movement(p),tr)
    time_phase(p,"dailyDive",lambda:daily(p),tr)
    time_phase(p,"portal",lambda:portal(p),tr)
    time_phase(p,"postPortalIdle",lambda:p.wait_for_timeout(2000),tr)
    tr["end"]=prof(p);sky=tr["end"]["sourceCounters"]["packedSky"];r=sky.get("opaqueCache");assert bool(r)==(arm=="parallel")
    if r:assert r["builds"]==r["shaderDraws"]==1 and r["blits"]==sky["draws"] and r["resident"] and r["releases"]==0 and r["blits"]>1
    tr["errors"]=errors;assert not errors;tr["pass"]=True
    print("SKY_CACHE_COST",json.dumps({"arm":arm,"bootMs":tr["navigationToReadyWallMs"],"sky":sky,"callback":tr["end"]["profiler"]["callbackGapMs"],"submit":tr["end"]["profiler"]["successfulSubmissionGapMs"],"render":tr["end"]["profiler"]["renderAttemptCpuMs"],"gpu":tr["end"]["gpuElapsed"]["wholeFrameGpuElapsedMs"],"phases":tr["phases"]},separators=(",",":")),flush=True)
   except Exception as e:
    tr["error"]=str(e);tr["errors"]=errors;tr["pass"]=False
    try:tr["last"]=prof(p)
    except:pass
   finally:views.pop(id(p),None);ctx.close();save()
  browser.close()
 assert all(r.get("pass") for r in report["trials"]),[(r["arm"],r.get("error")) for r in report["trials"]]
 report["passed"]=True;save()
finally:server.shutdown();server.server_close()
