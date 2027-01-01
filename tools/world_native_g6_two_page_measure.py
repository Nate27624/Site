"""Actual immutable-frame dual-resident sprite A/B. Genuine browser actions;
temporary private scheduler pause replays the SAME source frame, without
advancing any joint actor. Exact raw and compositor byte gates, no FPS."""
import sys,pathlib,functools,http.server,threading,json,traceback,hashlib,io
from PIL import Image,ImageChops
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
origin=f"http://127.0.0.1:{server.server_port}";report={"base":"7828befd3f7a7a09ef71d52bc876b0c5a534ff2b","cohort":cohort,"physicalDeviceVerified":False,"performanceMeasured":False,"releaseQualified":False,"cases":[]}
def save():(out/"report.json").write_text(json.dumps(report,indent=2))
def diff(a,b):
 x=Image.open(io.BytesIO(a)).convert("RGBA");y=Image.open(io.BytesIO(b)).convert("RGBA");need(x.size==y.size,"Compositor size mismatch")
 for sample in (x,y):
  lower=sample.crop((0,sample.height//3,sample.width,sample.height)).convert("RGB");need(len(set(lower.getdata()))>100,"Blank compositor cannot qualify")
 d=ImageChops.difference(x,y);return {"size":x.size,"nonblank":True,"peak":max(v for e in d.getextrema() for v in e),"changed":sum(1 for p in d.getdata() if max(p)>0)}
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  ctx=b.new_context(viewport={"width":1280,"height":800} if cohort=="desktop" else {"width":420,"height":720},device_scale_factor=1)
  ctx.route("**/*",lambda r:r.continue_() if urlsplit(r.request.url).hostname in ("127.0.0.1","localhost") else r.abort())
  p=ctx.new_page();err=[];p.on("pageerror",lambda e:err.append(str(e)));p.add_init_script("window.__batchTrusted=[];for(const t of ['pointermove','pointerdown','pointerup','click','webglcontextlost','webglcontextrestored'])document.addEventListener(t,e=>window.__batchTrusted.push({type:t,trusted:e.isTrusted}),true);")
  def snap():
   q=p.evaluate("__BATCH.snapshot()");r=q["runtime"];a=q["backend"];need(r["status"]=="ready" and not r["failure"] and q["witness"]["correctnessOnly"] and a["uploads"]==55 and a["allocatedPixels"]==17777160 and a["pages"]==2 and a["privateDualAtlasPages"],"Exact dual stage failure "+str(r["failure"]))
   return q
  def wait(expr,arg=None,timeout=90000):
   p.wait_for_function("arg=>{const q=__BATCH.snapshot(),ps=q.player;return q.runtime.status==='failed'||!!window.__NATIVE_ERROR||("+expr+");}",arg=arg,timeout=timeout,polling=100);return snap()
  def pos(x):
   v=snap()["view"];return v["left"]+x[0]*v["unit"],v["top"]+x[1]*v["unit"]
  def move(x):
   p.mouse.move(*pos(x));return wait("ps?.player&&Math.hypot(ps.player[0]-arg[0],ps.player[1]-arg[1])<4",x)
  def click(x):move(x);p.mouse.down();p.mouse.up()
  def resident():
   s=p.evaluate("__BATCH.residentWitness()");need(s["bindings"]==[True,True] and s["active"]==0 and s["tracked"]==0 and s["violations"]==0 and s["maxUnits"]>=4,"Actual texture unit ownership drift "+str(s));return s
  def compare(name):
   q=snap();rev=p.evaluate("__BATCH.freeze()");frozen=snap();need(frozen["paused"] and frozen["runtime"]["revision"]==rev,"Actual shared revision pause")
   row={"name":name,"revision":rev,"state":frozen["player"],"passed":False,"residentBefore":resident()};report["cases"].append(row);save()
   try:
    a=p.evaluate("__BATCH.replay(false)");raw_a=p.locator("canvas").screenshot(path=str(out/(name+"-reference.png")))
    c=p.evaluate("__BATCH.replay(true)");raw_c=p.locator("canvas").screenshot(path=str(out/(name+"-dual.png")))
    row.update({"reference":a,"dual":c,"compositor":diff(raw_a,raw_c),"residentAfter":resident()});save()
    need(a["revision"]==c["revision"]==rev==snap()["runtime"]["revision"],"Replay advanced shared simulation")
    need(c["parity"]["peak"]==0 and c["parity"]["changed"]==0 and c["parity"]["alpha"]==0 and a["hash"]==c["hash"],"Raw framebuffer differs")
    need(row["compositor"]["peak"]==0 and row["compositor"]["changed"]==0,"Actual browser canvas compositor differs")
    need(a["sourceUploads"][0]==a["sourceUploads"][1]==c["sourceUploads"][0]==c["sourceUploads"][1]==55 and a["portalUploads"][0]==a["portalUploads"][1]==c["portalUploads"][0]==c["portalUploads"][1] and a["actorTransfers"][0]==a["actorTransfers"][1]==c["actorTransfers"][0]==c["actorTransfers"][1],"Immutable/source owner replay changed upload inventory")
    need(a["delta"]["arrays"]==c["delta"]["arrays"] and a["delta"]["instanced"]-c["delta"]["instanced"]==a["expectedMerge"]==c["expectedMerge"] and a["expectedMerge"]>0,"Actual draw delta differs from exact adjacent page merge")
    need(a["delta"]["bindTexture"]-c["delta"]["bindTexture"]==a["oldSpriteRuns"] and a["delta"]["attribPointer"]-c["delta"]["attribPointer"]==10*a["expectedMerge"] and a["delta"]["reservedBinds"]==c["delta"]["reservedBinds"]==0 and a["geometryBytes"]==c["geometryBytes"],"Actual state/attribute/buffer overhead mismatch")
    need(a["backendDraws"]==a["delta"]["arrays"]+a["delta"]["instanced"] and c["backendDraws"]==c["delta"]["arrays"]+c["delta"]["instanced"],"Native/actual draw counts disagree")
    row["passed"]=True
   finally:
    p.evaluate("__BATCH.resume()");save()
  try:
   p.goto(origin+"/test/native-g6-page-batch-actual.html?softwareCorrectness=1",wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000);need(p.evaluate("window.__NATIVE_READY===true"),"Dual startup")
   compare("idle")
   move([335,394]);compare("couch-pointer")
   click([327.5,465.5]);wait("ps?.petPose?.seatKind==='beanbag'&&ps.petPose.kind==='seated'");compare("beanbag")
   move([560,340]);wait("!ps?.petPose")
   click([470,382]);wait("ps?.petPose?.kind==='petting'");compare("typed-cat")
   move([355,304]);wait("!ps?.petPose") # exact c75 outside sofa direct-cat retain area
   click([986.5,428.5]);wait("ps?.deskPose?.kind==='swivel'");compare("desk-swivel")
   move([560,340]);wait("!ps?.deskPose")
   click([239.5,583.5]);compare("pond")
   move([895,632]);wait("ps?.depthIds?.includes('lab-bench')");click([896,631]);compare("puppy-dynamic-depth")
   move([560,340]);click([405.675,278.495]);wait("q.runtime.portalOpeningActions>=1&&q.runtime.portalOpening.pose.acting");compare("portal-opening")
   target={"width":960,"height":640} if cohort=="desktop" else {"width":440,"height":740};p.set_viewport_size(target);wait("q.view.w===arg.width&&q.view.h===arg.height&&!q.runtime.viewAuthority.inputLocked",target);compare("actual-resize")
   n=snap()["runtime"]["recoveryCount"];p.evaluate("__BATCH.lose()");p.wait_for_function("__BATCH.snapshot().runtime.status==='context-lost'",timeout=30000);p.evaluate("__BATCH.restore()");wait("q.runtime.recoveryCount>arg&&!q.runtime.viewAuthority.inputLocked",n,120000);compare("actual-context-recovery")
   report["trustedEvents"]=p.evaluate("window.__batchTrusted");need(any(e["type"]=="click" and e["trusted"] for e in report["trustedEvents"]) and any(e["type"]=="webglcontextlost" and e["trusted"] for e in report["trustedEvents"]) and any(e["type"]=="webglcontextrestored" and e["trusted"] for e in report["trustedEvents"]) and not err,"Missing actual events or page errors")
  except Exception as e:report["error"]=str(e);report["trace"]=traceback.format_exc()
  finally:
   report["errors"]=err;save();ctx.close();b.close()
finally:server.shutdown();server.server_close()
report["strict"]=not report.get("error") and len(report["cases"])==10 and all(x["passed"] for x in report["cases"]);save()
print(json.dumps({"cases":[{k:v for k,v in x.items() if k!="state"} for x in report["cases"]],"error":report.get("error"),"strict":report["strict"]},indent=2))
if not report["strict"]:raise SystemExit(1)
