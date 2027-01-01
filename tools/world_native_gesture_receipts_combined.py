"""Actual successful typed mug frames and real cat overrun; software correctness only.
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
import base64
from PIL import Image
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=1930,1100"])
  for label,vp,dpr,throttle in [("desktop-mugs",{"width":960,"height":640},1,1),("large-cat-real-overrun",{"width":1920,"height":989},2,8)]:
   ctx=b.new_context(viewport=vp,device_scale_factor=dpr,reduced_motion="no-preference");p=ctx.new_page();p.bring_to_front()
   row={"passed":False,"steps":[]};report["cases"][label]=row;errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
   p.add_init_script("window.__gestureTrusted=[];document.addEventListener('click',e=>window.__gestureTrusted.push(e.isTrusted),true)")
   def snap():return p.evaluate("__COMBINED.snapshot()")
   def check():
    q=snap();r=q["runtime"];a=q["backend"]
    need(r["status"]=="ready" and r["failure"] is None and q["combinedFailure"] is None,"Actual gesture runtime held")
    need(a["typedGestures"]["failures"]==0 and a["typedGestures"]["residentPixels"]<=20000 and a["uploads"]==55,"Typed gesture capacity or failure")
    return q
   def wait(expr,arg=None,timeout=45000):
    p.wait_for_function("arg=>{const q=__COMBINED.snapshot();const ps=q.rooms['player-room']?.state?.state;return q.runtime.status==='renderer-held'||q.runtime.status==='failed'||!!window.__NATIVE_ERROR||("+expr+");}",arg=arg,timeout=timeout,polling=150);return check()
   def pos(point):
    v=snap()["view"];return v["left"]+point[0]*v["unit"],v["top"]+point[1]*v["unit"]
   def record(name):
    q=check();row["steps"].append({"name":name,"state":q["rooms"]["player-room"]["state"]["state"],"typed":q["backend"]["typedGestures"],"hitActions":q["runtime"]["hitActions"],"receipts":q["mugReceipts"]});save();return q
   try:
    p.goto(origin+"/test/native-provisional-combined-actual.html?softwareCorrectness=1",wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000);need(p.evaluate("window.__NATIVE_READY===true"),"Combined boot")
    q=record("ready")
    if throttle==1:
     for name,point in [("left",[463.5,449.5]),("right",[550.5,449.5])]:
      old=check()["rooms"]["player-room"]["state"]["state"]["revision"];hits=check()["runtime"]["hitActions"]
      p.mouse.move(*pos(point));p.mouse.down();p.mouse.up()
      q=wait("q.runtime.hitActions===arg.hits+1 || q.mugReceipts.some(m=>m.revision>arg.old&&m.name===arg.name)",{"hits":hits,"old":old,"name":name});record(name+" click accepted")
      q=wait("q.mugReceipts.some(m=>m.revision>arg.old&&m.name===arg.name&&m.parts.includes('arm')&&m.parts.includes('glove')&&m.source.holding&&m.source.contact>.7)",{"old":old,"name":name})
      receipts=[r for r in q["mugReceipts"] if r["revision"]>old and r["name"]==name];need(len(receipts)>=2,"Finite mug animation not witnessed")
      image=p.evaluate("name=>__COMBINED.mugCapture(name)",name);need(image and image["revision"]>old and image["source"]["holding"] and image["source"]["contact"]>.7,"Meaningful actual GL sip crop unavailable")
      pixels=base64.b64decode(image.pop("rgba"));need(len(pixels)==image["w"]*image["h"]*4 and len(set(pixels))>16,"Malformed actual framebuffer capture")
      Image.frombytes("RGBA",(image["w"],image["h"]),pixels).transpose(Image.Transpose.FLIP_TOP_BOTTOM).save(out/(name+"-actual-sip.png"));image["pixelSHA256"]=sha(pixels);row.setdefault("captures",[]).append(image);record(name+" submitted original mug arm and glove")
      wait("!ps?.sipPose");p.mouse.move(*pos([660,570]));wait("ps?.ordinary===true && ps.player && Math.hypot(ps.player[0]-660,ps.player[1]-570)<4");record(name+" departed")
    else:
     cdp=ctx.new_cdp_session(p);cdp.send("Emulation.setCPUThrottlingRate",{"rate":throttle})
     for target in ("sofaLeft","catRight","catLeft"):
      p.mouse.click(*pos(snap()["targets"][target]));q=wait("ps?.petPose?.kind==='petting' && q.backend.typedGestures.committedLanes===2",timeout=90000)
      n=q["runtime"]["submitted"];q=wait("q.runtime.submitted>=arg+20 && ps?.petPose?.kind==='petting' && q.backend.typedGestures.committedLanes===2",n,90000);record(target+" stable pet")
      p.mouse.move(*pos(q["targets"]["leave"]));wait("!ps?.petPose",timeout=90000);record(target+" departed")
     q=check();budget=q["backend"]["typedGestures"]["performanceBudget"];row["actualOverruns"]=budget;need(budget["observationalOnly"] and budget["overrunFrames"]>0,"Real 8x throttle produced no observational overrun; stress evidence unavailable");record("genuine soft budget overrun retained original poses")
    need(any(p.evaluate("window.__gestureTrusted")) and not errors,"Trusted action or page error");row["passed"]=True
   except Exception as e:
    row["error"]=str(e);row["last"]=snap() if p.evaluate("!!window.__COMBINED") else {};row["trace"]=traceback.format_exc();raise
   finally:
    row["errors"]=errors;save();ctx.close()
  b.close()
finally:srv.shutdown()
