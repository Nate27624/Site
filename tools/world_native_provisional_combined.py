"""Provisional real trusted combined interaction suite; software correctness only.
Features not yet integrated are observed, not silently marked verified.
"""
import sys,pathlib,json,hashlib,functools,http.server,threading,traceback,time
from playwright.sync_api import sync_playwright,TimeoutError as PWTimeout
stage=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(exist_ok=True)
def sha(x):return hashlib.sha256(x).hexdigest()
def need(ok,msg):
 if not ok:raise AssertionError(msg)
man=json.loads((stage/"combined-inventory.json").read_text())
need(man["normalHardwareEntryUnchanged"] and man["privateOnly"],"Private exact stage")
actual={p.relative_to(stage).as_posix():sha(p.read_bytes()) for p in stage.rglob("*") if p.is_file() and p.name!="combined-inventory.json"}
need(actual==man["rows"],"Exact combined staged byte inventory")
report={"source":{k:v for k,v in man.items() if k not in ("rows","graphs")},"releaseQualified":False,"physicalDeviceVerified":False,"performanceMeasured":False,"pending":man["excludedPending"],"cases":{}}
def save():(out/"report.json").write_text(json.dumps(report,indent=2,sort_keys=True))
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(stage)));threading.Thread(target=srv.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{srv.server_port}";save()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=1930,1100"],ignore_default_args=["--disable-background-timer-throttling","--disable-backgrounding-occluded-windows","--disable-renderer-backgrounding"])
  # The original normal route remains disjoint and refuses software before assets.
  ctx=b.new_context(viewport={"width":960,"height":640});p=ctx.new_page();requests=[]
  p.on("request",lambda r:requests.append(r.url))
  p.goto(origin+"/test/native-packed-sky-normal.html?softwareCorrectness=1&profile=1",wait_until="domcontentloaded")
  p.wait_for_function("typeof window.__NATIVE_ERROR==='string'",timeout=30000)
  error=p.evaluate("window.__NATIVE_ERROR")
  report["normalGuard"]={"error":error,"requests":requests}
  need("HOLD" in error and not p.evaluate("window.__NATIVE_READY===true") and not any("/assets/" in x or x.endswith("/test/world.json") or "frozen-art-manifest" in x for x in requests),"Normal hardware gate weakened")
  ctx.close();save()
  for label,vp,dpr,rate in [("desktop",{"width":960,"height":640},1,1),("large-cat-throttled",{"width":1920,"height":989},2,4)]:
   ctx=b.new_context(viewport=vp,device_scale_factor=dpr,reduced_motion="no-preference");p=ctx.new_page();p.bring_to_front()
   row={"actions":[],"throttle":rate,"passed":False};report["cases"][label]=row
   errors=[];foreign=[];p.on("pageerror",lambda e:errors.append(str(e)));p.on("request",lambda r:foreign.append(r.url) if r.url.startswith(("http:","https:")) and not r.url.startswith(origin+"/") else None)
   p.add_init_script("""window.__trustedCombined=[];for(const type of ['pointerdown','pointerup','click','keydown','visibilitychange','webglcontextlost','webglcontextrestored'])document.addEventListener(type,e=>{if(window.__trustedCombined.length<4000)window.__trustedCombined.push({type,trust:e.isTrusted,hidden:document.hidden})},{capture:true,passive:true});""")
   def snap():return p.evaluate("__COMBINED.snapshot()")
   def summarize(q):
    r=q["runtime"];a=q["backend"];ps=q["rooms"].get("player-room",{}).get("state",{}).get("state",{})
    return {"status":r["status"],"failure":r["failure"],"submitted":r["submitted"],"revision":r["revision"],"hits":r["hitActions"],"recoveries":r["recoveryCount"],"pet":ps.get("petPose"),"sip":ps.get("sipPose"),"wii":ps.get("wii"),"ordinary":ps.get("ordinary"),"cursor":p.evaluate("getComputedStyle(document.querySelector('canvas')).cursor"),"texturePages":a["pages"],"immutableUploads":a["uploads"],"allocatedPixels":a["allocatedPixels"],"typed":a.get("typedGestures"),"dog":a.get("nativePuppy"),"dogState":q["sourceState"],"host":q["host"],"commands":q["commands"],"backendFailure":q["combinedFailure"],"hidden":q["hidden"]}
   def check():
    q=snap();r=q["runtime"];need(r["status"]=="ready" and r["failure"] is None and q["combinedFailure"] is None and not p.evaluate("window.__NATIVE_ERROR??null"),"Combined runtime error "+json.dumps({"runtime":r,"failure":q["combinedFailure"],"entryError":p.evaluate("window.__NATIVE_ERROR??null")})[:5000]);need(q["backend"]["allocatedPixels"]==17777160 and q["backend"]["uploads"]==55 and q["backend"]["pages"]==2,"Atlas inventory drift");return q
   def record(name):
    q=check();row["actions"].append({"name":name,"state":summarize(q)});save();return q
   def wait(expr,arg=None,timeout=60000):
    p.wait_for_function("arg=>{const q=__COMBINED.snapshot();return q.runtime.status==='failed'||q.runtime.status==='renderer-held'||!!window.__NATIVE_ERROR||("+expr+");}",arg=arg,timeout=timeout,polling=150)
    return check()
   def move(point,click=False):
    q=snap()["view"];x,y=point;p.mouse.move(q["left"]+x*q["unit"],q["top"]+y*q["unit"]); 
    if click:p.mouse.down();p.mouse.up()
   def hit(point):
    n=check()["runtime"]["hitActions"];move(point,True);return wait("q.runtime.hitActions===arg+1",n)
   def pet(name):
    move(snap()["targets"][name],True)
    q=wait("q.rooms['player-room']?.state?.state?.petPose?.kind==='petting' && q.backend.typedGestures?.committedLanes===2")
    n=q["runtime"]["submitted"];q=wait("q.runtime.submitted>=arg+12 && q.rooms['player-room']?.state?.state?.petPose?.kind==='petting'",n,90000)
    budget=q["backend"]["typedGestures"]["performanceBudget"];need(budget["observationalOnly"] and q["backend"]["typedGestures"]["residentPixels"]<=20000 and q["backend"]["typedGestures"]["failures"]==0,"Cat projected cap or budget regression")
    if rate>1 and budget["overrunFrames"]>0:row["throttledOverrun"]=True
    record(name+" stable pet")
    move(q["targets"]["leave"]);q=wait("!q.rooms['player-room']?.state?.state?.petPose",timeout=60000);record(name+" departure")
   try:
    p.goto(origin+"/test/native-provisional-combined-actual.html?softwareCorrectness=1",wait_until="domcontentloaded")
    p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
    need(p.evaluate("window.__NATIVE_READY===true"),"Combined boot failed "+str(p.evaluate("window.__NATIVE_ERROR??null")))
    q=record("guarded ready");need(q["witness"]["correctnessOnly"] and "swiftshader" in q["witness"]["renderer"].lower() and q["host"]["phase"]=="open" and not q["runtime"]["viewAuthority"]["inputLocked"],"Exact combined guarded owner")
    ctx.new_cdp_session(p).send("Emulation.setCPUThrottlingRate",{"rate":rate})
    pet("sofaLeft");pet("catRight")
    if label=="desktop":
     pet("catLeft")
     p.screenshot(path=str(out/"cat-return.png"))
     # Both mugs need original typed arm/cup, not merely hit counter.
     for name,point in [("left",[463.5,449.5]),("right",[550.5,449.5])]:
      hit(point);wait("q.rooms['player-room']?.state?.state?.sipPose?.name===arg",name)
      record("mug "+name);wait("!q.rooms['player-room']?.state?.state?.sipPose")
     hit([896,631]);wait("q.sourceState.source.serial>=1 && q.sourceState.source.pose.hop>.04")
     record("puppy hop");p.screenshot(path=str(out/"puppy-hop.png"))
     wait("q.sourceState.source.pose.age>=.92")
     # Existing original TV toggle plus typed Wii path.
     hit([266.5,410.5]);record("TV toggle")
     hit([272.5,457.5]);wait("!!q.rooms['player-room']?.state?.state?.wii")
     record("Wii typed sequence");p.screenshot(path=str(out/"wii.png"))
     move(snap()["targets"]["far"]);wait("!q.rooms['player-room']?.state?.state?.petPose")
     hit([590.5,292.5]);wait("q.rooms.library?.state?.state?.events>=1")
     record("journal flip")
     # Real trusted keyboard activation of the original protected scene button.
     move([736.5,681.5],True)
     wait("q.host.arbiter.owner==='mailbox'");record("mailbox scene open")
     p.keyboard.press("Escape");wait("q.host.arbiter.owner===null && !q.host.arbiter.blocksScene");record("mailbox close")
     p.locator(".world-cat-action").press("Enter");wait("q.host.arbiter.owner==='mailbox'");record("mailbox keyboard open");p.keyboard.press("Escape");wait("q.host.arbiter.owner===null && !q.host.arbiter.blocksScene");record("mailbox keyboard close")
     trigger=p.locator("#daily-deep-dive .trigger");trigger.click(timeout=15000)
     wait("q.host.arbiter.owner==='dailyDive'");record("Daily Dive open")
     p.keyboard.press("Escape");wait("q.host.arbiter.owner===null && !q.host.arbiter.blocksScene");record("Daily Dive close");move([660,570]);wait("q.rooms['player-room']?.state?.avatarPresented===true");record("Daily fresh pointer return")
     # Exact user-reported cursor regressions must pass on this combined candidate.
     row["cursorChecks"]=[]
     for point in [[335,394],[335,419],[375,419],[615,419],[896,631]]:
      n=check()["runtime"]["submitted"];move(point);wait("q.runtime.submitted>arg && q.rooms['player-room']?.state?.avatarPresented===true",n);s=check();v=s["view"];csscur=p.evaluate("p=>getComputedStyle(document.elementFromPoint(p[0],p[1])).cursor",[v["left"]+point[0]*v["unit"],v["top"]+point[1]*v["unit"]]);state=s["rooms"]["player-room"]["state"];need(csscur=="none" and state["state"]["riders"]==1 and state["avatarPresented"],"custom cursor visible and exactly one rider "+str(point));row["cursorChecks"].append({"point":point,"cursor":csscur,"riders":state["state"]["riders"],"depth":state["state"]["depthIds"]})
     save();record("custom pointer over couch and active puppy")
     row["pendingExhaust"]=[]
     for point in [[230,300],[290,300],[360,300],[440,300],[520,300],[600,300]]:
      move(point);row["pendingExhaust"].append({"point":point,"commands":snap()["commands"]})
     save()
     # Genuine browser tab switch. If host does not issue native hidden, hold.
     before=record("before tab switch");other=ctx.new_page();other.goto("about:blank");other.bring_to_front()
     try:
      p.wait_for_function("document.hidden===true",timeout=5000);n=snap()["runtime"]["submitted"];p.wait_for_timeout(500);need(snap()["runtime"]["submitted"]==n,"Hidden WebGL submits");row["visibility"]={"actual":True,"hiddenSubmissions":0}
     except PWTimeout:row["visibility"]={"actual":False,"reason":"Hosted visible Windows page did not become hidden"}
     p.bring_to_front();other.close()
     if row["visibility"]["actual"]:wait("!document.hidden && q.host.phase==='open' && !q.runtime.viewAuthority.inputLocked");record("real tab return")
     pet("sofaRight")
    else:need(row.get("throttledOverrun"),"Real CPU-throttled pet did not witness observational overrun")
    record("final")
    row["trusted"]=p.evaluate("window.__trustedCombined");need(any(x["type"]=="click" and x["trust"] for x in row["trusted"]),"No actual trusted click")
    row["passed"]=True
   except BaseException as e:row["error"]=str(e);row["traceback"]=traceback.format_exc()
   finally:
    row["pageErrors"]=errors;row["foreign"]=foreign
    if errors or foreign:row["passed"]=False
    save();ctx.close()
  b.close()
finally:
 srv.shutdown();srv.server_close()
 report["provisionalCombinedPass"]=len(report["cases"])==2 and all(x.get("passed") for x in report["cases"].values());save()
 print(json.dumps({k:{j:v for j,v in c.items() if j in ("passed","error","throttledOverrun","visibility")} for k,c in report["cases"].items()}))
if not report["provisionalCombinedPass"]:raise SystemExit(1)
