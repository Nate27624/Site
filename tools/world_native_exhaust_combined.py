"""Original speed-triggered authored floor exhaust; software correctness only.
Features not yet integrated are observed, not silently marked verified.
"""
import sys,pathlib,json,hashlib,functools,http.server,threading,traceback,time,asyncio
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
  b=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=2700,1550"])
  for label,reduced in [("desktop",False),("reduced",True)]:
   ctx=b.new_context(viewport={"width":2560,"height":1440},device_scale_factor=0.375,reduced_motion="reduce" if reduced else "no-preference");p=ctx.new_page();p.bring_to_front()
   row={"passed":False,"steps":[],"cssViewport":[2560,1440],"dpr":0.375,"platform":"Linux hosted SwiftShader, correctness only"};report["cases"][label]=row;errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
   p.add_init_script("window.__fireMoves=[];document.addEventListener('pointermove',e=>window.__fireMoves.push({x:e.clientX,y:e.clientY,t:performance.now(),trusted:e.isTrusted}),true)")
   def snap():return p.evaluate("__COMBINED.snapshot()")
   def check():
    q=snap();r=q["runtime"];a=q["backend"];part=q["rooms"]["player-room"]["state"]["state"]["exhaust"]
    need(r["status"]=="ready" and r["failure"] is None and q["combinedFailure"] is None,"Combined actual exhaust failure")
    need(a["uploads"]==55 and a["pages"]==2 and a["allocatedPixels"]==17777160 and len(part)<=120,"Original exhaust/atlas cap")
    return q
   def record(name):
    q=check();row["steps"].append({"name":name,"evidence":q["exhaustEvidence"],"player":q["rooms"]["player-room"]["state"]["state"],"submitted":q["runtime"]["submitted"]});save();return q
   def wait(expr,arg=None,timeout=60000):
    p.wait_for_function("arg=>{const q=__COMBINED.snapshot();const ps=q.rooms['player-room']?.state?.state;return q.runtime.status==='renderer-held'||q.runtime.status==='failed'||!!window.__NATIVE_ERROR||("+expr+");}",arg=arg,timeout=timeout,polling=150);return check()
   def pos(point):
    v=snap()["view"];return v["left"]+point[0]*v["unit"],v["top"]+point[1]*v["unit"]
   def move(point):
    p.mouse.move(*pos(point));wait("!!ps?.player && Math.hypot(ps.player[0]-arg[0],ps.player[1]-arg[1])<4",point,20000)
   def gone():return wait("ps?.exhaust?.length===0",timeout=20000)
   try:
    p.goto(origin+"/test/native-provisional-combined-actual.html?softwareCorrectness=1",wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
    need(p.evaluate("window.__NATIVE_READY===true"),"Combined exhaust boot")
    q=record("boot");need(q["witness"]["correctnessOnly"],"Diagnostic admission only")
    move([560,340]);gone();p.wait_for_timeout(130);unit=snap()["view"]["unit"];slowBefore=check()["exhaustEvidence"]["submittedFlame"];move([min(670,560+36/unit),340]);p.wait_for_timeout(120);q=record("slow path");need(q["exhaustEvidence"]["lastFlame"]==0 and q["exhaustEvidence"]["submittedFlame"]==slowBefore,"Slow movement ignited flame")
    gone();move([560,340]);gone();before=check()["exhaustEvidence"]["submittedFlame"]
    p.evaluate("window.__fireMoves=[]");endpoints=[pos([735,340]),pos([560,340])];cdp=ctx.new_cdp_session(p)
    # Real Chromium dispatch; queue a small burst without per-event round-trip waits.
    # The browser records its own event times, no supplied timestamps.
    async def fast_batch():
     for start in range(8):
      await asyncio.gather(*(cdp._impl_obj.send("Input.dispatchMouseEvent",{"type":"mouseMoved","x":endpoints[(start+j)%2][0],"y":endpoints[(start+j)%2][1],"button":"none","buttons":0,"pointerType":"mouse"}) for j in range(3)))
    cdp._sync(fast_batch())
    cdp.detach();p.wait_for_timeout(100);q=record("trusted fast sweep")
    ev=p.evaluate("window.__fireMoves");speeds=[((b["x"]-a["x"])**2+(b["y"]-a["y"])**2)**.5/max(8,b["t"]-a["t"]) for a,b in zip(ev,ev[1:]) if a["trusted"] and b["trusted"]]
    row["trustedMoves"]=len(ev);row["maxCssPxMs"]=max(speeds,default=0);need(len(ev)>=2 and all(x["trusted"] for x in ev),"Missing trusted fast input");need(row["maxCssPxMs"]>=1.2,"Hosted real input missed original 1.2 CSS px/ms threshold; correctness unavailable")
    if reduced:
     need(q["exhaustEvidence"]["submittedFlame"]==before and not q["rooms"]["player-room"]["state"]["state"]["exhaust"],"Reduced fast route emitted exhaust")
    else:
     need(q["exhaustEvidence"]["submittedFlame"]>before and q["exhaustEvidence"]["lastFlame"]>0,"Trusted fast input no visible submitted flame; measured speed "+str(row["maxCssPxMs"]))
     p.screenshot(path=str(out/"active-flame.png"));wait("q.exhaustEvidence.celFrames.length>=2",timeout=20000);record("animated distinct cels");gone();record("expired")
     move([560,340]);move([720,340]);p.mouse.click(*pos([276.86834,332.87138]));wait("ps?.petPose?.seatKind==='stool'",timeout=30000);q=record("stool clears trail");need(not q["rooms"]["player-room"]["state"]["state"]["exhaust"],"Stale trail after seating")
    need(not errors,"Page error "+str(errors));row["passed"]=True
   except Exception as e:
    row["error"]=str(e);row["last"]=snap() if p.evaluate("!!window.__COMBINED") else {};row["trace"]=traceback.format_exc();raise
   finally:
    row["errors"]=errors;save();ctx.close()
  b.close()
finally:srv.shutdown()
