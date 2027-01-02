"""Verify original mailbox keyboard route with exact staged seat candidate, no synthetic event."""
import functools,http.server,json,pathlib,sys,threading
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]);out=P(sys.argv[2]);out.mkdir();report={}
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(H,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{srv.server_port}/patch/test/g7-coalesce.html?softwareCorrectness=1&profile=1"
query="()=>Array.from(document.querySelectorAll('body>div')).some(e=>e.shadowRoot?.querySelector('#write')&&e.shadowRoot.querySelector('dialog')?.open)"
def state(p):return p.evaluate("__nativeWorldProfile()")
def tab(p,label):
 seen=[]
 for _ in range(32):
  active=p.evaluate("document.activeElement?.getAttribute('aria-label')")
  if active==label:return
  seen.append(active);p.keyboard.press("Tab")
 raise AssertionError("Actual Tab did not reach "+label+" "+str(seen))
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  for motion in ("no-preference","reduce"):
   ctx=b.new_context(viewport={"width":900,"height":500},device_scale_factor=1,reduced_motion=motion);p=ctx.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
   r=report[motion]={"pass":False}
   try:
    p.add_init_script("""window.events=[];document.addEventListener('click',e=>{if(e.target?.getAttribute?.('aria-label')==='Open mailbox')window.events.push({trusted:e.isTrusted,detail:e.detail,focused:document.activeElement===e.target})},true)""")
    p.goto(url,wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
    assert p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR??null")
    p.wait_for_function("()=>{const a=__nativeWorldProfile().authority;return a.status==='ready'&&!a.blocked&&!a.inputLocked}",timeout=30000)
    q=state(p);assert q["sourceSeal"]["buildCommit"]=="376200f9e3d7632ed45df8e2efce58de8cea87c5" and q["sourceSeal"]["buildTree"]=="ad8605e87939fb3d8d216d8a1c9aaa54f369e792" and q["actions"]["keyboardFocusPorts"]==14
    old=q["actions"]
    for key in ("Enter","Space"):
     tab(p,"Open mailbox");p.keyboard.press(key);p.wait_for_function(query,timeout=15000)
     p.keyboard.press("Escape");p.wait_for_function("()=>!("+query+")()",timeout=15000)
    assert state(p)["actions"]["keyboardSeatActions"]==old["keyboardSeatActions"] and state(p)["actions"]["keyboardMediaActions"]==old["keyboardMediaActions"]
    events=p.evaluate("window.events");assert len(events)>=2 and all(e["trusted"] and e["detail"]==0 and e["focused"] for e in events),events
    assert not errors and not p.evaluate("window.__NATIVE_ERROR??null"),errors
    r.update({"pass":True,"events":events,"openCloseCycles":2})
   except Exception as e:r["error"]=str(e);p.screenshot(path=str(out/f"{motion}-failure.png"))
   finally:ctx.close();(out/"report.json").write_text(json.dumps(report,indent=2));print(motion,json.dumps(r),flush=True)
  b.close()
finally:srv.shutdown()
if not all(x["pass"] for x in report.values()) or len(report)!=2:raise SystemExit(1)
