"""Actual independent seated-cat GL-loss/recovery gate on private combined candidate."""
import sys,pathlib,json,hashlib,functools,http.server,threading,traceback
from playwright.sync_api import sync_playwright
stage=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(exist_ok=True)
m=json.loads((stage/"combined-inventory.json").read_text())
def need(x,why):
 if not x:raise AssertionError(why)
need(m["rows"]=={p.relative_to(stage).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in stage.rglob("*") if p.is_file() and p.name!="combined-inventory.json"},"exact stage")
report={"source":m["source"],"passed":False,"physicalVerified":False,"stages":[]}
def save():(out/"report.json").write_text(json.dumps(report,indent=2))
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(H,directory=str(stage)));threading.Thread(target=srv.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=1930,1100"]);ctx=b.new_context(viewport={"width":960,"height":640});p=ctx.new_page();p.bring_to_front()
  errors=[];foreign=[]
  p.on("pageerror",lambda e:errors.append(str(e)));p.on("request",lambda r:foreign.append(r.url) if r.url.startswith(("http:","https:")) and not r.url.startswith(f"http://127.0.0.1:{srv.server_port}/") else None)
  p.add_init_script("""window.__combinedTrusted=[];for(const type of ['pointerdown','pointerup','click','webglcontextlost','webglcontextrestored'])document.addEventListener(type,e=>{window.__combinedTrusted.push({type,trust:e.isTrusted,t:performance.now(),target:e.target?.tagName??null})},{capture:true,passive:true});""")
  p.goto(f"http://127.0.0.1:{srv.server_port}/test/native-provisional-combined-actual.html?softwareCorrectness=1",wait_until="domcontentloaded")
  p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
  need(p.evaluate("window.__NATIVE_READY===true"),"boot")
  def snapshot():return p.evaluate("__COMBINED.snapshot()")
  def log(name):
   q=snapshot();r=q["runtime"];row={"stage":name,"runtime":r,"host":q["host"],"pet":q["rooms"].get("player-room",{}).get("state",{}).get("state",{}).get("petPose"),"typed":q["backend"].get("typedGestures"),"dogState":q["sourceState"],"failure":q["combinedFailure"],"trusted":p.evaluate("window.__combinedTrusted"),"entryError":p.evaluate("window.__NATIVE_ERROR??null")};report["stages"].append(row);save();return q
  def act(name,click=True):
   q=snapshot();v=q["view"];x,y=q["targets"][name];p.mouse.move(v["left"]+x*v["unit"],v["top"]+y*v["unit"]);
   if click:p.mouse.down();p.mouse.up()
  def stable_pet(target):
   act(target)
   p.wait_for_function("()=>{const q=__COMBINED.snapshot();return q.runtime.status==='failed'||q.runtime.status==='renderer-held'||q.rooms['player-room']?.state?.state?.petPose?.kind==='petting'&&q.backend.typedGestures?.committedLanes===2;}",timeout=60000)
   q=log("stable pet "+target);need(q["runtime"]["status"]=="ready" and q["rooms"]["player-room"]["state"]["state"]["petPose"]["kind"]=="petting" and q["backend"]["typedGestures"]["committedLanes"]==2,"real seated cat")
  q=log("guarded normal candidate");stable_pet("catRight");q=log("before genuine loss");count=q["runtime"]["recoveryCount"];epoch=q["runtime"]["viewAuthority"]["ingressEpoch"];dogserial=q["sourceState"]["source"]["serial"]
  p.screenshot(path=str(out/"before-cat-loss.png"))
  p.evaluate("__COMBINED.lose()");log("loss requested")
  p.wait_for_function("window.__combinedTrusted.some(e=>e.type==='webglcontextlost'&&e.trust)||__COMBINED.snapshot().runtime.status==='renderer-held'",timeout=20000)
  q=log("real loss event");need(q["runtime"]["status"]=="context-lost" and q["host"]["phase"]=="locked" and q["runtime"]["viewAuthority"]["inputLocked"],"actual loss must lock host")
  p.evaluate("__COMBINED.restore()");log("restore requested")
  p.wait_for_function("window.__combinedTrusted.some(e=>e.type==='webglcontextrestored'&&e.trust)||__COMBINED.snapshot().runtime.status==='renderer-held'",timeout=30000)
  log("real restore event")
  p.wait_for_function("n=>{const q=__COMBINED.snapshot();return q.runtime.status==='ready'&&q.runtime.recoveryCount>n&&q.host.phase==='open'&&!q.runtime.viewAuthority.inputLocked;}",arg=count,timeout=90000)
  q=log("actual guarded first draw after restore");a=q["runtime"]["viewAuthority"];need(a["ingressBoundary"] is not None and a["ingressEpoch"]>epoch and a["ingressBoundary"]==q["host"]["finalFloor"] and a["ingressEpoch"]==q["host"]["publications"],"post-recovery owner floor")
  need(q["sourceState"]["source"]["serial"]==dogserial,"original room preserved")
  act("leave",False);p.wait_for_function("!__COMBINED.snapshot().rooms['player-room']?.state?.state?.petPose",timeout=60000);log("fresh leave")
  stable_pet("catLeft");q=log("fresh trusted reseat");p.screenshot(path=str(out/"after-recovery-cat.png"))
  need(any(e["type"]=="click" and e["trust"] for e in p.evaluate("window.__combinedTrusted")) and not errors and not foreign,"trusted events/no foreign work")
  report["passed"]=True;save();ctx.close();b.close()
except BaseException as e:
 report["error"]=str(e);report["traceback"]=traceback.format_exc()
 try:log("last available state")
 except Exception:pass
 save();raise
finally:srv.shutdown();srv.server_close()
