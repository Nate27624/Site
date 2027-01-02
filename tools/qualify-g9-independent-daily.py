import functools,http.server,json,pathlib,sys,threading,traceback
from playwright.sync_api import sync_playwright
P=pathlib.Path
root,out=map(P,sys.argv[1:]);out.mkdir()
report=[]
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*args):pass
http.server.ThreadingHTTPServer.request_queue_size=128
s=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=s.serve_forever,daemon=True).start()
def save():
 (out/"report.json").write_text(json.dumps(report,indent=2));print(json.dumps(report[-1]),flush=True)
def prof(p):return p.evaluate("window.__nativeWorldProfile()")
def state(p):return p.evaluate("""()=>{const h=document.querySelector('#daily-deep-dive'),r=h.shadowRoot,d=r.querySelector('dialog'),t=r.querySelector('.trigger');return {error:window.__NATIVE_ERROR??null,host:window.__hostDiagnostic(),open:d.open,focus:r.activeElement?.outerHTML.slice(0,100),hover:t.matches(':hover'),animations:[d,t].flatMap(e=>e.getAnimations({subtree:true}).map(a=>({type:a.constructor.name,name:a.animationName??a.transitionProperty,play:a.playState,pending:a.pending}))),holds:window.__hostHolds??[],authority:__nativeWorldProfile().authority,recovery:__nativeWorldProfile().sourceCounters?.recoveryCount,events:window.__recoverEvents??[]}}""")
def wait(p,expr,timeout=60000):p.wait_for_function("()=>("+expr+")||window.__NATIVE_ERROR",timeout=timeout)
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
 for case in ("held-hover","held-click","pointer-recede"):
  arm="patch"
  c=b.new_context(viewport={"width":1280,"height":800},device_scale_factor=2.5);p=c.new_page()
  row={"arm":arm,"case":case}
  try:
   p.goto(f"http://127.0.0.1:{s.server_port}/{arm}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
   wait(p,"window.__NATIVE_READY===true");assert p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR")
   assert prof(p)["sourceSeal"]["buildCommit"]=="7906be3f5bf07f394fe7525b568d51b862a7c9a5" and prof(p)["sourceSeal"]["buildTree"]=="f4028b878d53c599bdfb0d4b95688f9b26604ef8"
   p.evaluate("""()=>{window.__recoverEvents=[];const c=document.querySelector('canvas');for(const t of ['webglcontextlost','webglcontextrestored'])c.addEventListener(t,e=>__recoverEvents.push({type:e.type,trusted:e.isTrusted}));}""")
   box=p.locator("#daily-deep-dive .trigger").bounding_box();assert box
   x=box["x"]+box["width"]/2;y=box["y"]+box["height"]/2
   p.mouse.move(700,350)
   if case=="held-click":p.mouse.click(x,y)
   else:p.mouse.move(x-3,y);p.mouse.move(x+3,y)
   wait(p,"document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",30000)
   if case=="pointer-recede":
    p.wait_for_function("()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').classList.contains('settled')",timeout=30000)
    p.evaluate("""()=>{const r=document.querySelector('#daily-deep-dive').shadowRoot,d=r.querySelector('dialog'),t=r.querySelector('.trigger'),pane=d.querySelector('.dive-panel'),label=t.querySelector('span');window.__recede=[];const obs=new MutationObserver(records=>{__recede.push({when:performance.now(),open:d.open,receding:d.classList.contains('receding'),labelReceding:t.hasAttribute('data-receding'),changes:records.map(x=>x.attributeName),panelDuration:getComputedStyle(pane).transitionDuration,labelDuration:getComputedStyle(label).transitionDuration})});obs.observe(d,{attributes:true,attributeFilter:['class','open']});obs.observe(t,{attributes:true,attributeFilter:['data-receding','aria-expanded']});window.__recedeObserver=obs;}""")
    outside=p.evaluate("""()=>{const r=document.querySelector('#daily-deep-dive').shadowRoot,boxes=[r.querySelector('dialog'),r.querySelector('.trigger')].map(e=>e.getBoundingClientRect());return [[20,20],[innerWidth-20,20],[20,innerHeight-20],[innerWidth-20,innerHeight-20]].find(([x,y])=>boxes.every(b=>x<b.left-20||x>b.right+20||y<b.top-20||y>b.bottom+20));}""");assert outside;p.mouse.move(*outside);wait(p,"!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open&&!__nativeWorldProfile().authority.inputLocked",30000)
    row["recede"]=p.evaluate("__recede");shared=[x for x in row["recede"] if x["open"] and x["receding"] and x["labelReceding"]]
    assert shared and all("0.22s" in x["panelDuration"] and "0.22s" in x["labelDuration"] for x in shared),row["recede"]
    assert not any(x["open"] and x["receding"]!=x["labelReceding"] for x in row["recede"]),row["recede"]
    row["pointerRecedePass"]=True;row["interactionPass"]=True;continue
   p.keyboard.press("Escape");wait(p,"!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open&&!__nativeWorldProfile().authority.inputLocked",30000)
   # Real CSS must settle before this forced loss. Persistent hovered trigger and native keyboard focus are retained.
   p.wait_for_function("""()=>{const r=document.querySelector('#daily-deep-dive').shadowRoot;return [r.querySelector('.trigger'),r.querySelector('dialog'),r.querySelector('.tail')].every(e=>e.getAnimations({subtree:true}).every(a=>!a.pending&&['idle','finished'].includes(a.playState)))}""",timeout=30000)
   row["before"]=state(p);row["gpuBefore"]=prof(p)["gpuElapsed"]
   p.evaluate("()=>{const g=document.querySelector('canvas').getContext('webgl2');window.__lossTest=g.getExtension('WEBGL_lose_context');if(!__lossTest)throw Error('unavailable');__lossTest.loseContext()}")
   p.wait_for_function("()=>__recoverEvents.some(e=>e.type==='webglcontextlost'&&e.trusted)",timeout=30000);row["lost"]=state(p);row["gpuLost"]=prof(p)["gpuElapsed"]
   if row["gpuBefore"]["supported"]:assert row["gpuLost"]["status"]=="context-lost" and row["gpuLost"]["pending"]==0 and not row["gpuLost"]["active"],row["gpuLost"]
   p.evaluate("()=>__lossTest.restoreContext()")
   wait(p,"__nativeWorldProfile().authority.status==='ready'&&__nativeWorldProfile().sourceCounters.recoveryCount===1",90000)
   row["after"]=state(p);row["gpuAfter"]=prof(p)["gpuElapsed"];row["recovered"]=row["after"]["authority"]["status"]=="ready"
   assert row["recovered"] and row["after"]["authority"]["hostPhase"]=="open" and not row["after"]["authority"]["inputLocked"] and not row["after"]["authority"]["blocked"],row["after"]
   assert row["after"]["focus"]==row["before"]["focus"] and not row["after"]["open"]
   p.wait_for_timeout(500)
   # Original hovering must not automatically reopen on stationary return.
   assert not state(p)["open"]
   # Real movement outside then real reentry; no scripted DOM click/focus.
   p.mouse.move(700,350);p.mouse.move(x-3,y);p.mouse.move(x+3,y)
   wait(p,"document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",30000)
   p.keyboard.press("Escape");wait(p,"!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open&&!__nativeWorldProfile().authority.inputLocked",30000)
   p.mouse.move(700,350)
   # Real post-recovery world ingress, no modal lock left behind.
   q=prof(p);v=q["viewport"];sx,sy,ox,oy=v["projection"]
   px=(ox+sx*405.675)*v["cssWidth"]/v["backingWidth"];py=(oy+sy*278.495)*v["cssHeight"]/v["backingHeight"]
   p.mouse.click(px,py)
   p.wait_for_function("n=>__nativeWorldProfile().actions.portalOpeningActions>n",arg=q["actions"]["portalOpeningActions"],timeout=30000)
   p.wait_for_function("()=>window.__passageWitness?.portal?.passageStarts===1",timeout=90000)
   p.wait_for_function("()=>__passageWitness.portal.passageStarts===1&&!__passageWitness.portal.flight&&!__passageWitness.portal.passage",timeout=90000)
   assert p.evaluate("__passageWitness.player.avatarPresented")
   if row["gpuAfter"]["supported"]:
    wait(p,"__nativeWorldProfile().gpuElapsed.status==='ready'&&__nativeWorldProfile().gpuElapsed.accepted.frame>=2&&__nativeWorldProfile().gpuElapsed.accepted.portal>=2",180000)
   row["gpuRecovered"]=prof(p)["gpuElapsed"];row["passage"]=p.evaluate("__passageWitness");row["interactionPass"]=True
   row["final"]=state(p)
  except Exception as e:
   row["failure"]=str(e)
   try:row["after"]=state(p)
   except:pass
  finally:report.append(row);save();c.close()
 b.close()
s.shutdown()
assert len(report)==3 and all(r.get("pointerRecedePass") if r["case"]=="pointer-recede" else r.get("recovered") and r.get("interactionPass") and r["after"]["events"][-1]=={"type":"webglcontextrestored","trusted":True} for r in report),report
