"""Measured exact native G6 ordered atlas page transitions. No alternative shader or FPS claim."""
import sys,pathlib,functools,http.server,threading,json,traceback,math
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
stage=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();cohort=sys.argv[3];out.mkdir(exist_ok=True)
def need(v,msg):
 if not v:raise AssertionError(msg)
class Handler(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript"}
 def log_message(self,*args):pass
class Server(http.server.ThreadingHTTPServer):daemon_threads=True
server=Server(("127.0.0.1",0),functools.partial(Handler,directory=str(stage)));threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{server.server_port}";report={"source":"7828befd3f7a7a09ef71d52bc876b0c5a534ff2b","cohort":cohort,"physicalDeviceVerified":False,"performanceMeasured":False,"cases":[]}
def save():(out/"report.json").write_text(json.dumps(report,indent=2))
def diff(a,b):return {k:b[k]-a[k] for k in a if k in b and isinstance(a[k],(int,float)) and k!="maxMerged"}
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  ctx=b.new_context(viewport={"width":1280,"height":800} if cohort=="desktop" else {"width":420,"height":720},device_scale_factor=1)
  ctx.route("**/*",lambda r:r.continue_() if urlsplit(r.request.url).hostname in ("127.0.0.1","localhost") else r.abort())
  p=ctx.new_page();err=[];p.on("pageerror",lambda e:err.append(str(e)));p.add_init_script("window.__batchTrusted=[];for(const t of ['pointermove','pointerdown','pointerup','click'])document.addEventListener(t,e=>window.__batchTrusted.push({type:t,trusted:e.isTrusted}),true);")
  def snap():
   q=p.evaluate("__BATCH.snapshot()");r=q["runtime"];a=q["backend"];need(r["status"]=="ready" and not r["failure"] and q["witness"]["correctnessOnly"] and a["uploads"]==55 and a["allocatedPixels"]==17777160 and a["pages"]==2 and a["privatePortalOpening"]["sharedActorParticipant"],"Exact normal-equivalent stage failure")
   return q
  def wait(expr,arg=None,timeout=90000):
   p.wait_for_function("arg=>{const q=__BATCH.snapshot(),ps=q.player;return q.runtime.status==='failed'||!!window.__NATIVE_ERROR||("+expr+");}",arg=arg,timeout=timeout,polling=150);return snap()
  def pos(x):
   v=snap()["view"];return v["left"]+x[0]*v["unit"],v["top"]+x[1]*v["unit"]
  def move(x):
   p.mouse.move(*pos(x));return wait("ps?.player&&Math.hypot(ps.player[0]-arg[0],ps.player[1]-arg[1])<4",x)
  def click(x):move(x);p.mouse.down();p.mouse.up()
  def delta(name,a,b):
   n=b["backend"]["frames"]-a["backend"]["frames"];need(n>=0 and (n>0 or name.startswith("Daily Dive")),"No actual submitted frame interval")
   queries={}
   for k,z in b["glQueries"].items():
    y=a["glQueries"].get(k,{"count":0,"ms":0})
    if z["count"]>y["count"]:queries[k]={"count":z["count"]-y["count"],"ms":z["ms"]-y["ms"]}
   ec=sum(v["count"] for k,v in queries.items() if k.startswith("getError|")); need(ec<=n*5 and not any("readPixels|" in k for k in queries),"Extra synchronous error check or readback in active frame "+name+" "+str((ec,n)))
   row={"name":name,"frames":n,"queries":queries,"errorCalls":ec}
   report["cases"].append(row);save()
  def measure(name):
   a=snap();z=wait("q.runtime.submitted>=arg+16",a["runtime"]["submitted"]);delta(name,a,z)
  try:
   p.goto(origin+"/test/native-g6-portal-fold-actual.html?softwareCorrectness=1&fold=1",wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000);need(p.evaluate("window.__NATIVE_READY===true"),"Exact normal-equivalent startup")
   measure("visible idle")
   move([560,340]);measure("ordinary upper player")
   a=snap();xy=[pos([735,340]),pos([560,340])];cdp=ctx.new_cdp_session(p)
   for i in range(16):
    x,y=xy[i%2];cdp.send("Input.dispatchMouseEvent",{"type":"mouseMoved","x":x,"y":y,"button":"none","buttons":0,"pointerType":"mouse"})
   cdp.detach();z=snap();delta("trusted moving upper world",a,z)
   move([335,394]);measure("couch pointer overlap")
   click([327.5,465.5]);wait("ps?.petPose?.seatKind==='beanbag' && ps.petPose.kind==='seated'");measure("plain beanbag seated")
   move([560,340]);wait("!ps?.petPose")
   click([986.5,428.5]);wait("ps?.deskPose?.kind==='swivel'");measure("desk swivel")
   move([560,340]);wait("!ps?.deskPose")
   click([239.5,583.5]);measure("pond feeding and dynamic source")
   click([896,631]);measure("robot dog interaction")
   move([660,570]);measure("ordinary lower world")
   a=snap();p.locator("#daily-deep-dive .trigger").click(timeout=15000);z=wait("q.host.arbiter.owner===\'dailyDive\'");
   # UI may suspend some frame submissions while opening. Count the open interval separately.
   delta("Daily Dive open",a,z)
   a=snap();p.wait_for_timeout(1500);delta("Daily Dive visible",a,snap());p.keyboard.press("Escape");wait("q.host.arbiter.owner===null && !q.host.arbiter.blocksScene");move([660,570]);
   click([470,382]);wait("ps?.petPose?.kind==='petting'");measure("typed cat and CRT")
   move([355,304]);wait("!ps?.petPose")
   move([560,340]);click([405.675,278.495]);wait("q.runtime.portalOpeningActions>=1&&q.runtime.portalOpening.pose.acting");measure("portal stone action")
   n=snap()["runtime"]["recoveryCount"];p.evaluate("__BATCH.lose()");p.wait_for_function("__BATCH.snapshot().runtime.status==='context-lost'",timeout=30000);p.evaluate("__BATCH.restore()");wait("q.runtime.recoveryCount>arg&&!q.runtime.viewAuthority.inputLocked",n,120000);measure("actual context recovery")
   click([470,382]);wait("ps?.petPose?.kind==='petting'");p.evaluate("__BATCH.armFault()");p.wait_for_function("__BATCH.snapshot().faultProof!==null",timeout=60000)
   p.wait_for_function("__BATCH.snapshot().runtime.status==='failed'||__BATCH.snapshot().runtime.status==='renderer-held'",timeout=60000)
   fault=p.evaluate("__BATCH.snapshot()");proof=fault["faultProof"];before=proof["before"];need(proof.get("after") is not None and "after shared dirty batch" in proof.get("drawError",""),"Missing pre-disposal rejected GPU draw receipt");after=proof["after"];need(after["sharedActorTransaction"]["frames"]==before["sharedActorTransaction"]["frames"] and after["sharedActorTransaction"]["acceptedBytes"]==before["sharedActorTransaction"]["acceptedBytes"] and after["privatePortalOpening"]["uploads"]==before["privatePortalOpening"]["uploads"] and after["privatePortalOpening"]["failures"]>=1 and fault["runtime"]["submitted"]==proof["afterRuntime"]["submitted"]==proof["runtime"]["submitted"],"Partial transaction was published")
   need("after shared dirty batch" in str(fault["runtime"]["failure"]) and not after["nativePuppy"]["current"] and after["typedGestures"]["committedLanes"]==0 and after["privatePortalOpening"]["preparedRevision"] is None,"Actual GL fault failed to park all participants")
   report["fault"]={"before":before,"after":after,"afterRuntime":proof["afterRuntime"],"terminalBackend":fault["backend"],"drawError":proof["drawError"],"transfers":proof["transfers"],"failure":fault["runtime"]["failure"]}
   report["trustedEvents"]=p.evaluate("window.__batchTrusted");need(any(e["type"]=="click" and e["trusted"] for e in report["trustedEvents"]) and not err,"Missing trusted inputs or page errors")
   # Independent literal portal source and actual staged portal: same receipts, actual readback and compositor.
   from PIL import Image
   import io
   q=ctx.new_page();q.goto(origin+"/test/native-g6-portal-fold-pixel-actual.html");q.wait_for_function("!!window.__PORTAL_FOLD")
   report["pixelParity"]=[]
   for i,args in enumerate([[0,False,False],[.01,False,False],[.1,False,True],[.35,False,False],[.9,False,False],[2.3,False,False],[2.4,True,False]]):
    if i==2:q.evaluate("__PORTAL_FOLD.nondefault()")
    if i==6:q.evaluate("__PORTAL_FOLD.resetStoreAndPark()")
    row=q.evaluate("args=>__PORTAL_FOLD.sample(...args)",args)
    a=q.locator("canvas").nth(0).screenshot();b=q.locator("canvas").nth(1).screenshot();need(Image.open(io.BytesIO(a)).tobytes()==Image.open(io.BytesIO(b)).tobytes(),"Actual compositor pixel mismatch")
    row["compositorExact"]=True;report["pixelParity"].append(row);save()
  except Exception as e:report["error"]=str(e);report["trace"]=traceback.format_exc()
  finally:
   report["errors"]=err;save();ctx.close();b.close()
finally:server.shutdown();server.server_close()
total={}
for row in report["cases"]:
 for k,v in row["queries"].items():
  a=total.setdefault(k,{"count":0,"ms":0});a["count"]+=v["count"];a["ms"]+=v["ms"]
report["total"]=total;save()
def summed_by_api(queries):
 out={}
 for k,v in queries.items():
  a=out.setdefault(k.split("|")[0],{"count":0,"ms":0});a["count"]+=v["count"];a["ms"]+=v["ms"]
 return out
print(json.dumps({"cases":[{"name":x["name"],"frames":x["frames"],"api":summed_by_api(x["queries"])} for x in report["cases"]],"total":summed_by_api(total),"fault":report.get("fault"),"pixelParity":report.get("pixelParity"),"error":report.get("error")},indent=2))
if report.get("error") or len(report["cases"])!=14 or len(report.get("pixelParity",[]))!=7:raise SystemExit(1)
