"""Actual Tab/Enter and pointer equivalence. No synthetic activation accepted."""
import functools,http.server,json,pathlib,sys,threading,traceback
from playwright.sync_api import sync_playwright
P=pathlib.Path
root=P(sys.argv[1]);out=P(sys.argv[2]);out.mkdir()
report={"build":"376200f9e3d7632ed45df8e2efce58de8cea87c5","tree":"ad8605e87939fb3d8d216d8a1c9aaa54f369e792","scope":"Actual browser trusted media keyboard focus, original mounted owner admission and pointer; software correctness only","cases":{}}
def save():(out/"report.json").write_text(json.dumps(report,indent=2,default=str))
def need(q,m):
 if not q:raise AssertionError(m)
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(H,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{srv.server_port}/patch/test/g7-coalesce.html?softwareCorrectness=1&profile=1"
TV="Toggle TV power";WII="Load Wii disc and play bowling"
def profile(p):return p.evaluate("__nativeWorldProfile()")
def state(p):
 return p.evaluate("""()=>({player:__KBD_FRAME.player?.player,wii:__KBD_FRAME.player?.wii,media:__KBD_FRAME.media,revision:__KBD_FRAME.revision,submitted:__KBD_FRAME.submitted})""")
def ready(p):
 p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000);need(p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR??null"))
 p.wait_for_function("()=>{const a=__nativeWorldProfile().authority;return a.status==='ready'&&!a.blocked&&!a.inputLocked}",timeout=30000)
 q=profile(p);need(q["sourceSeal"]["buildCommit"]==report["build"] and q["sourceSeal"]["buildTree"]==report["tree"],"wrong source build")
 need(q["actions"]["keyboardFocusPorts"]==14 and q["device"]["gpuWitness"]["correctnessOnly"],"Missing exact software keyboard ports")
 marks={m["name"] for m in q["entryBoot"]["phaseMarks"]};need({"preflight-attempt","hardware-preflight","canonical-map","rack-map","coffee-map","gear-map","manifest","study-image","projector-image","threshold-images","sakura-images","preflight-complete","assembly-complete","runtime-constructed","runtime-start","registry-start","backend-start","backend-ready","ui-ready"}<=marks,"Full76 startup phase witness missing "+str(marks))
 need(q["tabCohort"] and q["tabCohortError"] is None,"Full76 bounded cohort profile retained")
 gpu=q.get("gpuElapsed");opt=p.evaluate("new URLSearchParams(location.search).get(\"gpuPasses\")===\"1\"");need(gpu and gpu.get("schema")==("realm-native-gpu-elapsed-v2" if opt else "realm-native-gpu-elapsed-v1"),"Exact GPU timing opt-in schema mismatch: "+str(gpu))
 return q
def tab(p,label):
 observed=[]
 for _ in range(32):
  active=p.evaluate("document.activeElement?.getAttribute('aria-label')")
  if active==label:return
  observed.append(active);p.keyboard.press("Tab")
 raise AssertionError("Actual Tab did not reach "+label+": "+str(observed))
def key(p,label):
 tab(p,label);p.keyboard.press("Enter")
def act(p,n):
 p.wait_for_function("n=>__nativeWorldProfile().actions.keyboardMediaActions===n",arg=n,timeout=15000)
def pos(p,point):
 v=profile(p)["viewport"];sx,sy,ox,oy=v["projection"]
 return ((ox+point[0]*sx)*v["cssWidth"]/v["backingWidth"],(oy+point[1]*sy)*v["cssHeight"]/v["backingHeight"])
def case(browser,reduced,name):
 c=browser.new_context(viewport={"width":900,"height":500},device_scale_factor=1,reduced_motion="reduce" if reduced else "no-preference")
 p=c.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
 p.add_init_script("""window.__KBD_EVENTS=[];for(const type of ["focusin","keydown","click"])document.addEventListener(type,e=>{const label=e.target?.getAttribute?.("aria-label");if(label)window.__KBD_EVENTS.push({type,label,trusted:e.isTrusted,detail:e.detail,key:e.key,focused:document.activeElement===e.target})},true)""")
 r=report["cases"][name]={"pass":False,"reduced":reduced}
 try:
  p.goto(url+("" if reduced else "&gpuPasses=1"),wait_until="domcontentloaded");q=ready(p);r["gpuTiming"]={key:q["gpuElapsed"].get(key) for key in ("schema","supported","status","reason","started","accepted","pending")};r["startupMarks"]=[m["name"] for m in q["entryBoot"]["phaseMarks"]];tv=p.get_by_role("button",name=TV);wii=p.get_by_role("button",name=WII)
  need(tv.count()==1 and wii.count()==1 and tv.is_enabled() and wii.is_enabled(),"Original exact focus labels and guard release")
  need(tv.evaluate("e=>getComputedStyle(e).pointerEvents")==wii.evaluate("e=>getComputedStyle(e).pointerEvents")=="none","Focus buttons intercept pointer visuals")
  before=state(p);pressed=tv.get_attribute("aria-pressed");need(pressed in ("true","false"),"Original source aria-pressed")
  n=q["actions"]["keyboardMediaActions"];key(p,TV);act(p,n+1);need(tv.get_attribute("aria-pressed")!=pressed and state(p)["media"]["power"]!=before["media"]["power"],"Trusted TV keyboard did not toggle source")
  need(state(p)["player"]==before["player"],"Keyboard TV falsely moved player pointer")
  # A script click on the *actually focused* button must not mint ingress.
  tv.evaluate("e=>e.click()");p.wait_for_timeout(100);need(profile(p)["actions"]["keyboardMediaActions"]==n+1,"Synthetic button click accepted")
  # Same exact original pointer action, no keyboard action, retains source and pointer visuals.
  old=profile(p)["actions"]["hitActions"];p.mouse.click(*pos(p,[266,411]))
  p.wait_for_function("old=>__nativeWorldProfile().actions.hitActions===old+1",arg=old,timeout=15000)
  need(tv.get_attribute("aria-pressed")==pressed and profile(p)["actions"]["keyboardMediaActions"]==n+1,"TV pointer route parity/aria-pressed")
  p.mouse.move(*pos(p,[650,350]));p.wait_for_function("document.documentElement.classList.contains('realm-mouse')",timeout=10000)
  r["tv"]={"before":pressed,"keyboard":True,"pointer":True,"syntheticRejected":True,"keyboardNoPointerMove":True,"pointerVisualResumed":True}
  # Actual viewport resize and exact guarded publication before new Tab activation.
  epoch=profile(p)["authority"]["committedEpoch"];p.set_viewport_size({"width":1280,"height":720});p.wait_for_function("e=>__nativeWorldProfile().authority.committedEpoch>e&&!__nativeWorldProfile().authority.inputLocked",arg=epoch,timeout=30000);q=ready(p)
  b=tv.bounding_box();need(b and b["width"]>0 and b["height"]>0 and tv.is_enabled() and wii.is_enabled(),"Focus controls not committed to resized layout")
  m=q["actions"]["keyboardMediaActions"];key(p,TV);act(p,m+1);r["resize"]={"epochBefore":epoch,"epochAfter":q["authority"]["committedEpoch"],"tvBounds":b,"accepted":True}
  # True context loss: buttons disabled under old epoch; recovery re-registers
  # or resumes exact same original focus controls under new accepted draw.
  if not reduced:
   q=profile(p);oldRecovery=q["sourceCounters"]["recoveryCount"];oldAct=q["actions"]["keyboardMediaActions"]
   p.evaluate("()=>{window.__KBD_LOSE=document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context');if(!__KBD_LOSE)throw Error('Missing real WebGL loss extension');__KBD_LOSE.loseContext()}")
   p.wait_for_function("()=>__nativeWorldProfile().authority.status==='context-lost'",timeout=20000)
   need(not tv.is_enabled() and not wii.is_enabled(),"Focus controls not locked during actual GL loss")
   tv.evaluate("e=>e.click()");need(profile(p)["actions"]["keyboardMediaActions"]==oldAct,"Lost-context synthetic action")
   p.wait_for_timeout(200);p.evaluate("__KBD_LOSE.restoreContext()")
   p.wait_for_function("n=>__nativeWorldProfile().authority.status==='ready'&&__nativeWorldProfile().sourceCounters.recoveryCount>n&&!__nativeWorldProfile().authority.inputLocked",arg=oldRecovery,timeout=90000)
   q=ready(p);need(tv.is_enabled() and wii.is_enabled(),"Focus controls not recovered");key(p,TV);act(p,q["actions"]["keyboardMediaActions"]+1)
   r["recovery"]={"before":oldRecovery,"after":profile(p)["sourceCounters"]["recoveryCount"],"guardedLock":True,"keyboardAccepted":True}
  if tv.get_attribute("aria-pressed")=="true":
   m=profile(p)["actions"]["keyboardMediaActions"];key(p,TV);act(p,m+1)
  need(tv.get_attribute("aria-pressed")=="false" and state(p)["media"]["power"]=="off","Original Wii off-TV predecessor")
  m=profile(p)["actions"]["keyboardMediaActions"];key(p,WII);act(p,m+1)
  p.wait_for_function("window.__KBD_FRAME.player?.wii?.playing===true&&window.__KBD_FRAME.player?.wii?.phase==='bowling'",timeout=60000)
  need(tv.get_attribute("aria-pressed")=="true" and state(p)["media"]["power"]=="on","Original keyboard Wii failed to power on TV")
  r["wii"]={"state":state(p)["wii"],"sourceTV":state(p)["media"],"keyboardAccepted":True,"fromPoweredOffTV":True,"playing":True}
  p.screenshot(path=str(out/f"{name}-wii.png"))
  events=p.evaluate("window.__KBD_EVENTS");r["events"]=events
  for label in (TV,WII):
   need(any(e["label"]==label and e["type"]=="click" and e["trusted"] and e["detail"]==0 and e["focused"] for e in events),"No actual focused trusted keyboard click "+label)
   need(any(e["label"]==label and e["type"]=="keydown" and e["trusted"] and e["key"]=="Enter" for e in events),"No actual trusted Enter "+label)
  final=profile(p);r["finalKeyboardCounters"]={k:final["actions"].get(k) for k in ("keyboardMediaActions","keyboardFocusPorts","hitActions")};r["finalGpuTiming"]={k:final["gpuElapsed"].get(k) for k in ("schema","supported","status","reason","started","accepted","pending")};need(not errors and not p.evaluate("window.__NATIVE_ERROR??null"),"Actual browser errors: "+str(errors));r["pass"]=True
 except Exception as e:
  r["error"]=str(e);r["trace"]=traceback.format_exc()
  try:r["last"]={"profile":profile(p),"state":state(p),"events":p.evaluate("window.__KBD_EVENTS")};p.screenshot(path=str(out/f"{name}-failure.png"))
  except Exception:pass
 finally:save();c.close();print(name,json.dumps({k:v for k,v in r.items() if k not in ("last","events","trace")},default=str),flush=True)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  case(b,False,"normal");case(b,True,"reduced");b.close()
finally:srv.shutdown()
report["pass"]=all(x["pass"] for x in report["cases"].values()) and len(report["cases"])==2;save()
if not report["pass"]:raise SystemExit(1)
