"""Scoped opening from original portal painter; software correctness only.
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
  b=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=1930,1100"])
  for label,vp,dpr,reduced in [("desktop",{"width":960,"height":640},1,False),("compact",{"width":420,"height":720},1,False),("reduced",{"width":960,"height":640},1,True)]:
   ctx=b.new_context(viewport=vp,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=ctx.new_page();p.bring_to_front()
   row={"passed":False,"steps":[],"reduced":reduced};report["cases"][label]=row
   errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
   p.add_init_script("window.__portalTrusted=[];document.addEventListener('click',e=>window.__portalTrusted.push(e.isTrusted),true)")
   def snap():return p.evaluate("__COMBINED.snapshot()")
   def check():
    q=snap();r=q["runtime"];a=q["backend"];s=r["portalOpening"];g=a["privatePortalOpening"]
    need(r["status"]=="ready" and r["failure"] is None and q["combinedFailure"] is None,"Portal combined runtime failure "+json.dumps(q)[:2400])
    need(a["pages"]==2 and a["uploads"]==55 and a["allocatedPixels"]==17777160 and g["allocatedBytes"]==106116 and g["scratchPixels"]==55500,"Original portal owner/atlas cap changed")
    need(not any(s[k] or g[k] for k in ("passageQualified","thresholdQualified","flightQualified")),"Opening is not full passage")
    return q
   def record(name):
    q=check();row["steps"].append({"name":name,"source":q["runtime"]["portalOpening"],"actions":q["runtime"]["portalOpeningActions"],"gpu":q["backend"]["privatePortalOpening"],"frames":q["backend"]["frames"]});save();return q
   def wait(expr,arg=None,timeout=60000):
    p.wait_for_function("arg=>{const q=__COMBINED.snapshot();return q.runtime.status==='renderer-held'||q.runtime.status==='failed'||!!window.__NATIVE_ERROR||("+expr+");}",arg=arg,timeout=timeout,polling=150)
    return check()
   try:
    p.goto(origin+"/test/native-provisional-combined-actual.html?softwareCorrectness=1",wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
    need(p.evaluate("window.__NATIVE_READY===true"),"Portal combined page failed "+str(p.evaluate("window.__NATIVE_ERROR??null")))
    q=record("ready");s=q["runtime"]["portalOpening"];g=q["backend"]["privatePortalOpening"];n=q["runtime"]["submitted"]
    need(q["witness"]["correctnessOnly"] and "swiftshader" in q["witness"]["renderer"].lower(),"Software diagnostic only")
    if not reduced:
     wait("q.runtime.portalOpening.paintSerial>=arg+3",s["paintSerial"]);q=record("original ambient paint cadence")
     need(q["backend"]["privatePortalOpening"]["uploads"]>g["uploads"],"Actual portal uploads did not advance");p.screenshot(path=str(out/(label+"-ambient.png")))
    else:
     wait("q.runtime.submitted>=arg+5",n);q=record("reduced still across scene frames");need(q["runtime"]["portalOpening"]["paintSerial"]==s["paintSerial"] and q["backend"]["privatePortalOpening"]["uploads"]==g["uploads"],"Reduced did not stay still")
    v=q["view"];p.mouse.move(v["left"]+405.675*v["unit"],v["top"]+278.495*v["unit"]);p.mouse.down();p.mouse.up()
    if not reduced:
     q=wait("q.runtime.portalOpeningActions===1 && q.runtime.portalOpening.pose.acting && q.runtime.portalOpening.pose.pull>0.1",timeout=45000)
     record("trusted stone activation pull");p.screenshot(path=str(out/(label+"-opening.png")))
     wait("!q.runtime.portalOpening.pose.acting && q.runtime.portalOpening.pose.pull===0",timeout=60000);record("opening expired")
    else:
     wait("q.runtime.submitted>=arg+5",q["runtime"]["submitted"]);q=record("reduced stone no action");need(q["runtime"]["portalOpeningActions"]==0 and q["runtime"]["portalOpening"]["pose"]["pull"]==0,"Reduced click activated")
    need(any(p.evaluate("window.__portalTrusted")) and not errors,"Trusted click or console errors "+str(errors))
    row["passed"]=True
   except Exception as e:
    row["error"]=str(e);row["last"]=snap() if p.evaluate("!!window.__COMBINED") else {};row["trace"]=traceback.format_exc();raise
   finally:
    row["errors"]=errors;save();ctx.close()
  b.close()
finally:srv.shutdown()
