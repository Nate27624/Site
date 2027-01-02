"""Actual world compact report and full export association; ordinary route stays untouched."""
import pathlib,functools,http.server,threading,json,sys
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]).resolve();out=P(sys.argv[2]);out.mkdir()
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
http.server.ThreadingHTTPServer.request_queue_size=128
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{server.server_port}/test/g8-profile.html?softwareCorrectness=1";result={}
def ready(page,url):
 page.goto(url,wait_until="domcontentloaded");page.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=120000);assert not page.evaluate("window.__NATIVE_ERROR??null")
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  ctx=b.new_context(viewport={"width":1280,"height":800},permissions=["clipboard-read","clipboard-write"]);p=ctx.new_page();ready(p,origin)
  assert p.get_by_role("button",name="Copy compact native world performance profile JSON").count()==0 and p.evaluate("typeof window.__nativeWorldProfile")=="undefined"
  ctx.close()
  ctx=b.new_context(viewport={"width":1280,"height":800},permissions=["clipboard-read","clipboard-write"]);p=ctx.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)));ready(p,origin+"&profile=1")
  snapshot=p.evaluate("__nativeWorldProfile()");v=snapshot["viewport"];sx,sy,ox,oy=v["projection"]
  def world(x,y):return ((ox+sx*x)*v["cssWidth"]/v["backingWidth"],(oy+sy*y)*v["cssHeight"]/v["backingHeight"])
  for xy in [(550,475),(650,530),(740,590),(620,505)]:p.mouse.move(*world(*xy));p.wait_for_timeout(80)
  box=p.locator("#daily-deep-dive .trigger").bounding_box();assert box;x=box["x"]+box["width"]/2;y=box["y"]+box["height"]/2
  p.mouse.move(x-3,y);p.mouse.move(x+3,y);p.wait_for_function("document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",timeout=45000)
  p.keyboard.press("Escape");p.wait_for_function("!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open&&!__nativeWorldProfile().authority.inputLocked",timeout=45000)
  p.mouse.move(*world(650,570))
  short=p.get_by_role("button",name="Copy compact native world performance profile JSON");full=p.get_by_role("button",name="Download native world performance profile JSON")
  short.click();p.wait_for_function("document.querySelector('[aria-label^=Copy]').textContent==='Copied short report'",timeout=45000)
  raw=p.evaluate("navigator.clipboard.readText()");j=json.loads(raw);n=len(raw.encode("utf-8"))
  assert n<=12000 and j["schema"]=="realm-native-profile-compact-v1" and j["sourceSeal"]["buildCommit"]=="5eda7dd334aa944b7b85ebdfe856831c44191956" and j["sourceSeal"]["buildTree"]=="976e5909da504f21edea0cb7939c2c0e8144ed26"
  assert j["entryBoot"]["preflightAttempts"]==1 and j["entryBoot"]["discardedMarks"]==0 and j["entryBoot"]["rejectedMarks"]==0
  marks=j["entryBoot"]["phaseIntervalsMs"];assert all(k in marks and marks[k]>=0 for k in ("hardware-preflight","canonical-map","rack-map","coffee-map","gear-map","manifest","study-image","projector-image","threshold-images","sakura-images","preflight-complete","assembly-complete","runtime-start","registry-start","backend-start","backend-ready","lastStageToFirstSubmitMs")),marks
  assert abs(sum(marks.values())-(j["entryBoot"]["firstSubmissionAtMs"]-j["entryBoot"]["entryModuleObservedAtMs"]))<1,marks
  assert j["registryBoot"]["metrics"]["strategy"]=="eager" and j["registryBoot"]["metrics"]["decodeAwaitMs"]>=0 and j["registryBoot"]["metrics"]["uploadCallMs"]>=0 and j["registryBoot"]["fetchBatch"]["verified"]>0
  assert j["tabCohortError"] is None and j["tabCohort"]["channelAvailable"] and j["tabCohort"]["lastCensus"]["responsiveTabs"]==1
  assert j["profiler"]["callbackGapMs"]["count"]>0 and j["profiler"]["phaseCounts"]["simulatedSteps"]>0
  assert "dailyDive/open" in j["events"]["groups"] and j["events"]["groups"]["dailyDive/open"]["submitted"]>=1
  assert j["gpuElapsed"]["supported"] is not None and "wholeFrameGpuElapsedMs" in j["gpuElapsed"]
  assert "knownPeers" not in raw and "recentLocalTransitions" not in raw
  assert j["sourceCounters"]["byOwner"]["persistentScreens"]["monitorBytes"]>=0 and j["sourceCounters"]["byOwner"]["privatePortalOpening"]["uploadedBytes"]>=0
  (out/"compact.json").write_text(raw)
  with p.expect_download(timeout=45000) as dl:full.click()
  downloaded=dl.value;downloaded.save_as(str(out/"full.json"));full_raw=json.loads((out/"full.json").read_text())
  assert full_raw["schema"]=="realm-native-profile-v3" and full_raw["sourceSeal"]["buildCommit"]=="5eda7dd334aa944b7b85ebdfe856831c44191956" and full_raw["tabCohortError"] is None
  assert j["profiler"]["callbackGapMs"]["count"]<=full_raw["profiler"]["callbackGapMs"]["count"]
  assert not errors and p.evaluate("window.__NATIVE_READY===true")
  result={"passed":True,"compactBytes":n,"fullBytes":(out/"full.json").stat().st_size,"normalRouteControlsAbsent":True,"startupPhases":j["entryBoot"]["phaseIntervalsMs"],"registryBoot":j["registryBoot"],"actualDailyEvent":j["events"]["groups"]["dailyDive/open"],"actualCohort":j["tabCohort"]["lastCensus"]}
  (out/"result.json").write_text(json.dumps(result,indent=2));print(result);ctx.close();b.close()
finally:server.shutdown();server.server_close()
