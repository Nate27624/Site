"""Five original focus targets, trusted keyboard only, real source state and audio starts."""
import functools,http.server,json,pathlib,sys,threading,math
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]);out=P(sys.argv[2]);out.mkdir()
class H(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
http.server.ThreadingHTTPServer.request_queue_size=128
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(H,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{srv.server_port}/patch/test/g7-coalesce.html?softwareCorrectness=1&profile=1"
labels=["Sit on beanbag","Sit on sofa","Sit in desk chair","Sit in greenhouse","Toggle TV power","Play guitar riff on left speaker","Play guitar riff on right speaker","Load Wii disc and play bowling","Sit on kitchen stool 1","Sit on kitchen stool 2","Sit on kitchen stool 3","Drink from the left coffee mug","Drink from the right coffee mug","Sit beside and pet the cat"]
extras=[(labels[5],[207,409,237,453],"speaker"),(labels[6],[293,394,312,437],"speaker"),(labels[11],[449,435,478,463],"left"),(labels[12],[541,438,560,460],"right"),(labels[13],[403,365,425,410],"cat")]
results=[]
def profile(p):return p.evaluate("__nativeWorldProfile()")
def state(p):return p.evaluate("window.__KBD_FRAME.player")
def waitready(p):
 p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
 assert p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR")
 p.wait_for_function("!__nativeWorldProfile().authority.inputLocked",timeout=30000)
 q=profile(p);assert q["sourceSeal"]["buildCommit"]=="376200f9e3d7632ed45df8e2efce58de8cea87c5" and q["sourceSeal"]["buildTree"]=="ad8605e87939fb3d8d216d8a1c9aaa54f369e792" and q["actions"]["keyboardFocusPorts"]==14
def tab(p,lab):
 for _ in range(40):
  if p.evaluate("document.activeElement?.getAttribute('aria-label')")==lab:return
  p.keyboard.press("Tab")
 raise AssertionError(lab)
def checkboxes(p):
 q=profile(p)["viewport"];sx,sy,ox,oy=q["projection"]
 assert p.evaluate("Array.from(document.querySelectorAll('button.world-cat-action')).map(e=>e.getAttribute('aria-label')).filter(x=>"+json.dumps(labels)+".includes(x))")==labels
 for label,box,_ in extras:
  b=p.get_by_role("button",name=label,exact=True);assert b.count()==1 and b.is_enabled() and b.evaluate("e=>getComputedStyle(e).pointerEvents")=="none"
  l,t,r,d=box;expect=[(l*sx+ox)*q["cssWidth"]/q["backingWidth"],(t*sy+oy)*q["cssHeight"]/q["backingHeight"],(r-l)*sx*q["cssWidth"]/q["backingWidth"],(d-t)*sy*q["cssHeight"]/q["backingHeight"]]
  raw=b.bounding_box();assert max(abs(raw[k]-v) for k,v in zip(["x","y","width","height"],expect))<1.5,(raw,expect)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader","--autoplay-policy=user-gesture-required"])
  for reduced in [False,True]:
   for i,(lab,box,kind) in enumerate(extras):
    c=b.new_context(viewport={"width":900,"height":500},device_scale_factor=1,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
    p.add_init_script("""window.__EX={events:[],starts:0,resumes:[]};for(const ty of ['click','keydown'])document.addEventListener(ty,e=>{if(e.target?.getAttribute?.('aria-label'))__EX.events.push({label:e.target.getAttribute('aria-label'),ty,trusted:e.isTrusted,detail:e.detail,key:e.key})},true);const start=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...args){__EX.starts++;return start.apply(this,args)};const resume=AudioContext.prototype.resume;AudioContext.prototype.resume=function(...args){__EX.resumes.push(navigator.userActivation.isActive);return resume.apply(this,args)};""")
    p.goto(url,wait_until="domcontentloaded");waitready(p);checkboxes(p)
    if i==0:
     actual=[]
     for _ in range(50):
      p.keyboard.press("Tab");v=p.evaluate("document.activeElement?.getAttribute('aria-label')")
      if v in labels:
       if v in actual:break
       actual.append(v)
       if len(actual)==len(labels):break
     assert actual==labels,actual
     epoch=profile(p)["authority"]["committedEpoch"];p.set_viewport_size({"width":1280,"height":720});p.wait_for_function("e=>__nativeWorldProfile().authority.committedEpoch>e&&!__nativeWorldProfile().authority.inputLocked",arg=epoch,timeout=30000);checkboxes(p)
     recovery=profile(p)["sourceCounters"]["recoveryCount"];p.evaluate("window.__loss=document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context');__loss.loseContext()")
     p.wait_for_function("__nativeWorldProfile().authority.status==='context-lost'",timeout=20000);assert all(not p.get_by_role("button",name=x[0],exact=True).is_enabled() for x in extras)
     p.keyboard.press("Enter");assert profile(p)["actions"]["keyboardLoungeActions"]==0;p.wait_for_timeout(200);p.evaluate("__loss.restoreContext()");p.wait_for_function("n=>__nativeWorldProfile().authority.status==='ready'&&__nativeWorldProfile().sourceCounters.recoveryCount>n&&!__nativeWorldProfile().authority.inputLocked",arg=recovery,timeout=90000);checkboxes(p)
    tab(p,lab);before=profile(p)["actions"];pointer=state(p)["player"];el=p.get_by_role("button",name=lab,exact=True);el.evaluate("e=>e.click()");p.wait_for_timeout(100);assert profile(p)["actions"]["keyboardLoungeActions"]==before["keyboardLoungeActions"]
    key="Enter" if (i+int(reduced))%2==0 else "Space";p.keyboard.press(key)
    p.wait_for_function("n=>__nativeWorldProfile().actions.keyboardLoungeActions===n",arg=before["keyboardLoungeActions"]+1,timeout=15000)
    assert profile(p)["actions"]["hitActions"]==before["hitActions"]+1
    if kind=="speaker":
     p.wait_for_function("__EX.starts>0",timeout=15000);assert any(p.evaluate("__EX.resumes"))
    elif kind=="cat":
     p.wait_for_function("__KBD_FRAME.player.petPose?.kind==='petting'&&__KBD_FRAME.player.petPose.side==='left'",timeout=15000)
     assert state(p)["petPose"]["pet"]
    else:
     p.wait_for_function("name=>__KBD_FRAME.player.sipPose?.name===name",arg=kind,timeout=10000)
    assert state(p)["player"]==pointer and not errors and p.evaluate("!window.__NATIVE_ERROR"),(state(p),pointer,errors)
    witness=p.evaluate("__EX");assert any(e["label"]==lab and e["ty"]=="click" and e["trusted"] and e["detail"]==0 for e in witness["events"])
    results.append({"name":lab,"reduced":reduced,"key":key,"state":state(p),"witness":witness});(out/"report.json").write_text(json.dumps(results,indent=2));print("EXTRA",lab,reduced,key,witness["starts"],flush=True);c.close()
  b.close()
 assert len(results)==10
finally:srv.shutdown()
