"""Trusted actual cursor target receipts; software correctness only.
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
  ctx=b.new_context(viewport={"width":960,"height":640},device_scale_factor=1);p=ctx.new_page();p.bring_to_front()
  row={"passed":False,"steps":[]};report["cases"]["desktop"]=row;errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
  p.add_init_script("window.__cursorTrusted=[];document.addEventListener('pointermove',e=>window.__cursorTrusted.push({trust:e.isTrusted,x:e.clientX,y:e.clientY}),true)")
  def snap():return p.evaluate("__COMBINED.snapshot()")
  def check():
   q=snap();r=q["runtime"];need(r["status"]=="ready" and not r["failure"] and not q["combinedFailure"],"Combined actual runtime held");return q
  def move(point):
   q=check();old=q["rooms"]["player-room"]["state"]["state"]["revision"];n=q["runtime"]["submitted"];v=q["view"];x,y=v["left"]+point[0]*v["unit"],v["top"]+point[1]*v["unit"];p.mouse.move(x,y)
   p.wait_for_function("""a=>{const q=__COMBINED.snapshot(),s=q.rooms['player-room']?.state?.state;return q.runtime.status==='renderer-held'||q.runtime.status==='failed'||!!window.__NATIVE_ERROR||(q.runtime.submitted>a.n&&s?.revision>a.old&&s?.ordinary===true&&s.riders===1&&q.rooms['player-room'].state.avatarPresented===true&&s.player&&Math.hypot(s.player[0]-a.p[0],s.player[1]-a.p[1])<4&&s.visiblePlayer&&Math.hypot(s.visiblePlayer[0]-a.p[0],s.visiblePlayer[1]-a.p[1])<4);}""",arg={"n":n,"old":old,"p":point},timeout=30000,polling=150)
   q=check();s=q["rooms"]["player-room"]["state"]["state"];cursor=p.evaluate("p=>getComputedStyle(document.elementFromPoint(p[0],p[1])).cursor",[x,y]);need(cursor=="none","Native cursor visible at exact accepted scene point "+str(point))
   row["steps"].append({"point":point,"player":s["player"],"visiblePlayer":s["visiblePlayer"],"cursor":cursor,"riders":s["riders"],"ordinary":s["ordinary"],"revision":s["revision"],"beforeRevision":old,"submitted":q["runtime"]["submitted"],"beforeSubmitted":n,"depth":s["depthIds"]});save()
  def owner(value):
   p.wait_for_function("arg=>{const q=__COMBINED.snapshot();return q.runtime.status==='renderer-held'||q.runtime.status==='failed'||(q.host.arbiter.owner===arg&&(arg!==null||!q.host.arbiter.blocksScene));}",arg=value,timeout=30000);return check()
  try:
   p.goto(origin+"/test/native-provisional-combined-actual.html?softwareCorrectness=1",wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000);need(p.evaluate("window.__NATIVE_READY===true"),"Combined boot")
   for point in [[335,394],[335,419],[375,419],[615,419],[896,631]]:move(point)
   p.locator("#daily-deep-dive .trigger").click(timeout=20000);owner("dailyDive");p.keyboard.press("Escape");owner(None)
   move([660,570]);row["steps"][-1]["afterDaily"]=True;save()
   for point in [[335,394],[335,419],[375,419],[615,419]]:move(point)
   need(all(p.evaluate("window.__cursorTrusted.map(x=>x.trust)")) and len(p.evaluate("window.__cursorTrusted"))>=10 and not errors,"Trusted input required")
   row["passed"]=True;p.screenshot(path=str(out/"cursor-exact.png"))
  except Exception as e:
   row["error"]=str(e);row["last"]=snap() if p.evaluate("!!window.__COMBINED") else {};row["trace"]=traceback.format_exc();raise
  finally:
   row["errors"]=errors;save();ctx.close();b.close()
finally:srv.shutdown()
