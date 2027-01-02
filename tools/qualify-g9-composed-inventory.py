"""Actual exact raw pixels and verified transport; real-clock startup and trusted actions."""
import pathlib,functools,http.server,threading,json,time,sys,statistics,math
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]).resolve();out=P(sys.argv[2]);out.mkdir();
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
http.server.ThreadingHTTPServer.request_queue_size=128
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{server.server_port}";report={"scope":"actual hosted source bytes and startup; no physical FPS","quality":[],"trials":[],"faults":[]}
def save():(out/"report.json").write_text(json.dumps(report,indent=2))
def url(arm,page):return origin+f"/{arm}/test/decode-{page}.html?profile=1&softwareCorrectness=1"+""
def profile(p):return p.evaluate("__nativeWorldProfile()")
def ready(p):p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=120000);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
def seen(requests,path):return any(x.split("?")[0].endswith("/"+path) for x in requests)
def validate(p,arm,req):
 q=profile(p);assert q["sourceSeal"]["buildCommit"]=={"serial":"9ae2b17bd72836667eaaa46df336bc378e1ebcc7","parallel":"7906be3f5bf07f394fe7525b568d51b862a7c9a5"}[arm]
 reg=q["sourceCounters"]["assetRegistry"];binary=reg["binaryTransport"];assert binary["reads"]==4 and binary["rawBytes"]==1007116 and binary["encodedBytes"]==58843;assert q["sourceCounters"]["glassSource"]["resident"] and q["sourceCounters"]["glassSource"]["uploads"]==0;metrics=reg.get("parallelDecode")
 expected=["preflight-attempt","hardware-preflight","preflight-batch-fetch","canonical-map","rack-map","coffee-map","gear-map","manifest","preflight-batch-decode","study-image","projector-image","threshold-images","sakura-images","preflight-complete"]
 entry=q["entryBoot"];marks=[m["name"] for m in entry["phaseMarks"]];assert metrics is None and reg["decoded"]==68 and entry["preflightAttempts"]==1 and entry["rejectedMarks"]==0 and marks[:len(expected)]==expected,entry
 assert q["sourceSeal"]["buildTree"]=={"serial":"32e664da16cfb66e696e1eb12b7d9462c14424c1","parallel":"f4028b878d53c599bdfb0d4b95688f9b26604ef8"}[arm] and q["actions"]["keyboardFocusPorts"]==9
 assert q["sourceCounters"]["glassSource"]["immutableUploads"]==2 and q["sourceCounters"]["glassSource"]["allocatedPixels"]==426*299+2028*1584
 return q
def world(q,x,y):
 v=q["viewport"];sx,sy,ox,oy=v["projection"];return ((ox+sx*x)*v["cssWidth"]/v["backingWidth"],(oy+sy*y)*v["cssHeight"]/v["backingHeight"])
def need(q,m):
 if not q:raise AssertionError(m)
worldMap=json.loads((root/"parallel/test/world.json").read_text())
seats=[("Sit on beanbag",[306,449,367,492],[328,466],"beanbag"),("Sit on sofa",[317,328,674,464],[393,402],"sofa"),("Sit in desk chair",[961,381,1023,457],[991,427],"desk"),("Sit in greenhouse",[1107,184,1172,248],[1137,224],"greenhouse")]
for i,x,y in [(0,271,327),(1,304,320),(2,339,312)]:
 s=worldMap["stools"][i]["seat"];seats.append((f"Sit on kitchen stool {i+1}",[x-17,y-11,x+17,y+20],[s["x"],s["y"]],"stool"))
TV="Toggle TV power";WII="Load Wii disc and play bowling"
order=[x[0] for x in seats[:4]]+[TV,WII]+[x[0] for x in seats[4:]]
def state(p):return p.evaluate("window.__KBD_FRAME?.player")
def pos(p,point):
 v=profile(p)["viewport"];sx,sy,ox,oy=v["projection"]
 return ((ox+point[0]*sx)*v["cssWidth"]/v["backingWidth"],(oy+point[1]*sy)*v["cssHeight"]/v["backingHeight"])
def tab(p,label):
 for _ in range(32):
  if p.evaluate("document.activeElement?.getAttribute('aria-label')")==label:return
  p.keyboard.press("Tab")
 raise AssertionError("Actual Tab did not reach "+label)
def buttons(p):
 q=p.evaluate("Array.from(document.querySelectorAll('button.world-cat-action')).map(b=>b.getAttribute('aria-label'))")
 need([x for x in q if x in order]==order,"Original filtered focus order differs: "+str(q))
 for label,box,*_ in seats:
  b=p.get_by_role("button",name=label,exact=True);need(b.count()==1 and b.is_enabled(),"Missing guarded seat focus "+label)
  need(b.evaluate("e=>getComputedStyle(e).pointerEvents")== "none","Keyboard target intercepts pointer")
  rb=b.bounding_box();l,t,r,d=box;x,y=pos(p,[l,t]);xx,yy=pos(p,[r,d])
  need(rb and max(abs(rb[k]-v) for k,v in [("x",x),("y",y),("width",xx-x),("height",yy-y)])<1.5,"Original projected focus geometry mismatch "+label+" "+str(rb))
def wait_seat(p,kind):
 p.wait_for_function("""k=>{const f=__KBD_FRAME?.player;return k==="desk"?f?.deskPose?.kind==="settled"&&f.deskPose.seated:f?.petPose?.seatKind===k&&f.petPose.kind==="seated"&&f.petPose.seated}""",arg=kind,timeout=20000)
 f=state(p);a=f["deskPose"] if kind=="desk" else f["petPose"]
 need(f["riders"]==1 and f["avatarPresented"],"Lost or duplicate player during seat")
 return a
def expected_pose(kind,anchor,pose):
 expect=[987,429] if kind=="desk" else anchor
 actual=pose["point"] if kind=="desk" else pose["seatPoint"]
 need(math.dist(actual,expect)<.05,"Wrong authoritative landing target "+str((kind,actual,expect)))
def depart(p,idx):
 # Real pointer motion outside target, alternating so a new event is delivered.
 p.mouse.move(*pos(p,[730,355]));p.mouse.move(*pos(p,([690,357] if idx%2 else [650,350])))
 p.wait_for_function("()=>{const f=__KBD_FRAME?.player;return f&&!f.petPose&&!f.deskPose&&f.ordinary}",timeout=20000)
def action(p,label,key,expect,kind):
 q=profile(p);old=q["actions"];before=state(p)["player"];tab(p,label);p.keyboard.press(key)
 p.wait_for_function("n=>__nativeWorldProfile().actions.keyboardSeatActions===n",arg=old["keyboardSeatActions"]+1,timeout=15000)
 pose=wait_seat(p,kind);expected_pose(kind,expect,pose)
 f=state(p);need(f["player"]==before,"Keyboard seat falsely changed pointer location")
 count=profile(p)["actions"];need(count["hitActions"]==old["hitActions"]+1 and count["keyboardMediaActions"]==old["keyboardMediaActions"],"Wrong seat action authority counters")
 return pose

def seat_glass_gear(browser):
 cases=[]
 for reduced in (False,True):
  c=browser.new_context(viewport={"width":900,"height":500},device_scale_factor=1,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page();errors=[];requests=[];p.on("pageerror",lambda e:errors.append(str(e)));p.on("request",lambda e:requests.append(e.url))
  p.add_init_script("""window.__KBD_EVENTS=[];for(const type of ['focusin','keydown','keyup','click'])document.addEventListener(type,e=>{const label=e.target?.getAttribute?.('aria-label');if(label)window.__KBD_EVENTS.push({type,label,trusted:e.isTrusted,detail:e.detail,key:e.key,focused:document.activeElement===e.target})},true)""")
  p.goto(url("parallel","normal"),wait_until="domcontentloaded");ready(p);p.wait_for_function("()=>__nativeWorldProfile().authority.status==='ready'&&!__nativeWorldProfile().authority.inputLocked");validate(p,"parallel",requests);buttons(p)
  rows=[]
  for i,(label,box,anchor,kind) in enumerate(seats):
   key="Enter" if i%2==0 else "Space";pose=action(p,label,key,anchor,kind);before=profile(p)["actions"]["keyboardSeatActions"];p.get_by_role("button",name=label,exact=True).evaluate("e=>e.click()");p.wait_for_timeout(100);need(profile(p)["actions"]["keyboardSeatActions"]==before,"Synthetic activation admitted");rows.append({"seat":label,"kind":kind,"key":key,"pose":pose});depart(p,i)
  for i,(label,*_) in enumerate(seats):
   ev=p.evaluate("window.__KBD_EVENTS");need(any(e["label"]==label and e["type"]=="click" and e["trusted"] and e["detail"]==0 and e["focused"] for e in ev),"No trusted seat click")
  serial=p.evaluate("__KBD_FRAME.glass.serial");old=profile(p)["actions"]["hitActions"];p.mouse.move(*pos(p,[1087.02,146.8]));p.wait_for_timeout(80);p.mouse.click(*pos(p,[1087.02,146.8]))
  if reduced:p.wait_for_timeout(500);need(p.evaluate("__KBD_FRAME.glass.serial")==serial and p.evaluate("__KBD_FRAME.glassCommands")==0,"Reduced glass source activated")
  else:p.wait_for_function("n=>__KBD_FRAME.glass.serial===n+1&&__KBD_FRAME.glassCommands>0",arg=serial,timeout=30000);need(profile(p)["actions"]["hitActions"]==old+1,"Wrong glass source authority");p.wait_for_function("!__KBD_FRAME.glass.active&&__KBD_FRAME.glassCommands===0",timeout=30000)
  g=p.evaluate("__KBD_FRAME.gear.serial");old=profile(p)["actions"]["hitActions"];p.mouse.move(*pos(p,[1125.359375,587.4434375]));p.mouse.click(*pos(p,[1125.359375,587.4434375]))
  if reduced:p.wait_for_timeout(500);need(p.evaluate("__KBD_FRAME.gear.serial")==g,"Reduced gear activated")
  else:p.wait_for_function("n=>__KBD_FRAME.gear.serial===n+1&&__KBD_FRAME.gear.active",arg=g,timeout=30000);need(profile(p)["actions"]["hitActions"]==old+1,"Wrong gear source authority")
  need(not errors and not p.evaluate("window.__NATIVE_ERROR??null"),"Browser errors "+str(errors));cases.append({"reduced":reduced,"seats":rows,"glass":True,"gear":True});c.close()
 return cases

try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  for v,dpr in [({"width":1280,"height":800},1),({"width":1536,"height":791},2.5),({"width":800,"height":500},1),({"width":390,"height":844},3)]:
   baseline=None
   for arm in ["serial","parallel"]:
    c=b.new_context(viewport=v,device_scale_factor=dpr);p=c.new_page();req=[];err=[];p.on("request",lambda r:req.append(r.url));p.on("pageerror",lambda e:err.append(str(e)))
    p.goto(url(arm,"quality"));p.wait_for_function("window.__binaryReceipt&&!window.__binaryReceipt.pending||window.__NATIVE_ERROR",timeout=120000);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null");q=validate(p,arm,req);data=p.evaluate("__binaryReceipt");assert not err
    if arm=="serial":baseline=data
    else:assert data==baseline,(data,baseline);report["quality"].append({"viewport":v,"dpr":dpr,"exact":True,"receipt":data})
    c.close();save()
  for arm in ["serial","parallel","parallel","serial","serial","parallel"]:
   c=b.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5);p=c.new_page();req=[];err=[];p.on("request",lambda r:req.append(r.url));p.on("pageerror",lambda e:err.append(str(e)))
   start=time.monotonic();p.goto(url(arm,"normal"),wait_until="domcontentloaded");ready(p);wall=(time.monotonic()-start)*1000;q=validate(p,arm,req)
   # Original trusted gear hit and sofa/geometry path: source hit actions must advance.
   old=q["actions"]["hitActions"];gear_pos=world(q,1125.359375,587.4434375);p.mouse.move(*gear_pos);p.mouse.click(*gear_pos)
   p.wait_for_function("n=>__nativeWorldProfile().actions.hitActions>n",arg=old,timeout=30000)
   if arm=="parallel" and not report.get("contextRecovery"):
    old=q["sourceCounters"]["recoveryCount"];p.evaluate("""()=>{const c=document.querySelector('canvas'),g=c.getContext('webgl2'),e=g.getExtension('WEBGL_lose_context');if(!e)throw Error('missing actual context loss extension');window.__lost=false;window.__restored=false;c.addEventListener('webglcontextlost',()=>{window.__lost=true;setTimeout(()=>e.restoreContext(),350)},{once:true});c.addEventListener('webglcontextrestored',()=>window.__restored=true,{once:true});e.loseContext();}""");p.wait_for_function("window.__lost===true&&window.__restored===true",timeout=60000);p.wait_for_function("n=>{try{const p=__nativeWorldProfile();return p.sourceCounters.recoveryCount>n&&p.authority.status==='ready'&&!p.authority.blocked&&!p.authority.inputLocked}catch{return false}}",arg=old,timeout=120000);report["contextRecovery"]=profile(p)["sourceCounters"]["recoveryCount"]==old+1;assert report["contextRecovery"]
   assert not err;report["trials"].append({"arm":arm,"wallMs":wall,"entryBoot":q["entryBoot"],"registry":q["sourceCounters"]["assetRegistry"],"trustedHit":True});c.close();save()
  report["trustedSeatGlassGear"]=seat_glass_gear(b);save();b.close()
 report["passed"]=len(report["quality"])==4 and len(report["trials"])==6 and report.get("contextRecovery")==True and len(report["trustedSeatGlassGear"])==2 
 report["medianStartup"]={arm:statistics.median(t["wallMs"] for t in report["trials"] if t["arm"]==arm) for arm in ["serial","parallel"]};report["serialRegistryAll"]=all(t["registry"].get("parallelDecode") is None for t in report["trials"]);save();print("PARALLEL_DECODE",json.dumps({"quality":report["quality"],"faults":report["faults"],"medianStartup":report["medianStartup"],"serialRegistryAll":report["serialRegistryAll"]},separators=(",",":")));assert report["passed"]
finally:server.shutdown();server.server_close()
