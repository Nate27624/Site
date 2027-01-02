import functools,http.server,json,pathlib,sys,threading,traceback
from playwright.sync_api import sync_playwright
P=pathlib.Path
root,out=map(P,sys.argv[1:]);out.mkdir()
report=[]
s=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(root)));threading.Thread(target=s.serve_forever,daemon=True).start()
def save():
 (out/"report.json").write_text(json.dumps(report,indent=2));print(json.dumps(report[-1]),flush=True)
def prof(p):return p.evaluate("window.__nativeWorldProfile()")
def state(p):return p.evaluate("""()=>{const h=document.querySelector('#daily-deep-dive'),r=h.shadowRoot,d=r.querySelector('dialog'),t=r.querySelector('.trigger');return {error:window.__NATIVE_ERROR??null,host:window.__hostDiagnostic(),open:d.open,focus:r.activeElement?.outerHTML.slice(0,100),hover:t.matches(':hover'),animations:[d,t].flatMap(e=>e.getAnimations({subtree:true}).map(a=>({type:a.constructor.name,name:a.animationName??a.transitionProperty,play:a.playState,pending:a.pending}))),holds:window.__hostHolds??[],authority:__nativeWorldProfile().authority,recovery:__nativeWorldProfile().sourceCounters?.recoveryCount,events:window.__recoverEvents??[]}}""")
def wait(p,expr,timeout=60000):p.wait_for_function("()=>("+expr+")||window.__NATIVE_ERROR",timeout=timeout)
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
 for arm in ("base","diagnostic"):
  c=b.new_context(viewport={"width":1280,"height":800},device_scale_factor=2.5);p=c.new_page()
  row={"arm":arm}
  try:
   p.goto(f"http://127.0.0.1:{s.server_port}/{arm}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
   wait(p,"window.__NATIVE_READY===true");assert p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR")
   assert prof(p)["sourceSeal"]["buildCommit"]=="cfcb112286ee8435ff3f0f6d91c8cd9a873601cb"
   p.evaluate("""()=>{window.__recoverEvents=[];const c=document.querySelector('canvas');for(const t of ['webglcontextlost','webglcontextrestored'])c.addEventListener(t,e=>__recoverEvents.push({type:e.type,trusted:e.isTrusted}));}""")
   box=p.locator("#daily-deep-dive .trigger").bounding_box();assert box
   x=box["x"]+box["width"]/2;y=box["y"]+box["height"]/2
   p.mouse.move(700,350);p.mouse.move(x-3,y);p.mouse.move(x+3,y)
   wait(p,"document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",30000)
   p.keyboard.press("Escape");wait(p,"!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open&&!__nativeWorldProfile().authority.inputLocked",30000)
   # Real CSS must settle before this forced loss. Persistent hovered trigger and native keyboard focus are retained.
   p.wait_for_function("""()=>{const r=document.querySelector('#daily-deep-dive').shadowRoot;return [r.querySelector('.trigger'),r.querySelector('dialog'),r.querySelector('.tail')].every(e=>e.getAnimations({subtree:true}).every(a=>!a.pending&&['idle','finished'].includes(a.playState)))}""",timeout=30000)
   row["before"]=state(p)
   p.evaluate("()=>{const g=document.querySelector('canvas').getContext('webgl2');window.__lossTest=g.getExtension('WEBGL_lose_context');if(!__lossTest)throw Error('unavailable');__lossTest.loseContext()}")
   p.wait_for_function("()=>__recoverEvents.some(e=>e.type==='webglcontextlost'&&e.trusted)",timeout=30000);row["lost"]=state(p)
   p.evaluate("()=>__lossTest.restoreContext()")
   wait(p,"__nativeWorldProfile().authority.status==='ready'&&__nativeWorldProfile().sourceCounters.recoveryCount===1",90000)
   row["after"]=state(p);row["recovered"]=row["after"]["authority"]["status"]=="ready"
  except Exception as e:
   row["failure"]=str(e)
   try:row["after"]=state(p)
   except:pass
  finally:report.append(row);save();c.close()
 b.close()
s.shutdown()
assert len(report)==2 and all(r.get("after",{}).get("events",[]) and r["after"]["events"][-1]["type"]=="webglcontextrestored" for r in report)
