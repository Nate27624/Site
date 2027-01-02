"""Actual browser keyboard focus and shared seat owner; source seals; no fabricated pointer events."""
import functools,http.server,json,pathlib,sys,threading,traceback,math
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]);out=P(sys.argv[2]);out.mkdir()
BUILD="9ae2b17bd72836667eaaa46df336bc378e1ebcc7";TREE="32e664da16cfb66e696e1eb12b7d9462c14424c1"
PRIOR="956f64a593b1077ba7449f505e822646fce84e16"
report={"build":BUILD,"tree":TREE,"scope":"Hosted browser SwiftShader correctness only; original trusted key activation and genuine pointer parity","cases":{}}
def save():(out/"report.json").write_text(json.dumps(report,indent=2,default=str))
def need(q,m):
 if not q:raise AssertionError(m)
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(H,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{srv.server_port}"
def url(arm="patch",visual=False):return f"{origin}/{arm}/test/g7-coalesce.html?softwareCorrectness=1&profile=1"+("&visualWitness=1" if visual else "")
world=json.loads((root/"patch/test/world.json").read_text())
seats=[("Sit on beanbag",[306,449,367,492],[328,466],"beanbag"),("Sit on sofa",[317,328,674,464],[393,402],"sofa"),("Sit in desk chair",[961,381,1023,457],[991,427],"desk"),("Sit in greenhouse",[1107,184,1172,248],[1137,224],"greenhouse")]
for i,x,y in [(0,271,327),(1,304,320),(2,339,312)]:
 s=world["stools"][i]["seat"];seats.append((f"Sit on kitchen stool {i+1}",[x-17,y-11,x+17,y+20],[s["x"],s["y"]],"stool"))
TV="Toggle TV power";WII="Load Wii disc and play bowling"
order=[x[0] for x in seats[:4]]+[TV,WII]+[x[0] for x in seats[4:]]
def profile(p):return p.evaluate("__nativeWorldProfile()")
def state(p):return p.evaluate("window.__KBD_FRAME?.player")
def bootpins(q,req=None):
 reg=q["sourceCounters"]["assetRegistry"];bs=reg["binaryTransport"];pd=reg.get("parallelDecode");g=q["sourceCounters"]["glassSource"]
 need(bs["reads"]==4 and bs["rawBytes"]==1007116 and bs["encodedBytes"]==58843,"Exact packed binary boot pins")
 if q["sourceSeal"]["buildCommit"]==BUILD:
  need(pd is None and reg["decoded"]==68,"Exact serial registry "+str(reg))
  entry=q["entryBoot"];marks=[m["name"] for m in entry["phaseMarks"]];expected=["preflight-attempt","hardware-preflight","preflight-batch-fetch","canonical-map","rack-map","coffee-map","gear-map","manifest","preflight-batch-decode","study-image","projector-image","threshold-images","sakura-images","preflight-complete"]
  need(entry["preflightAttempts"]==1 and entry["rejectedMarks"]==0 and marks[:len(expected)]==expected,"Default selected preflight marks "+str(entry))
 else:need(pd and pd["limit"]==3 and pd["maxInFlight"]==3 and pd["completed"]==pd["orderedAdoptions"]==reg["decoded"] and pd["prepareLivePixels"]==0 and pd["wallMs"]>0,"Exact prior bounded parallel decode pins "+str(pd))
 need(g["resident"] and g["immutableUploads"]==2 and g["uploads"]==0 and g["allocatedPixels"]==426*299+2028*1584,"Exact greenhouse resident boot pins "+str(g))
 seal=q["sourceSeal"];need(seal["greenhouseColorSHA256"]=="6fcfacc03267a491744ae5872a03612fff8065365dbfffda5ef26d8033c9e092" and seal["greenhouseAlphaSHA256"]=="df43c9f20b476c2978da5e82c9f4c0c0eb9326a6490e49cbc3e1886c83699b0c" and seal["greenhouseHitSHA256"]=="8538d54fb7fb22a56ef68250a33426acf346ed928b873d9101a7d909c2fcfd06","Exact greenhouse source asset pins")
 if req is not None:
  packed=["gear-hit.bin.zlib","orrery-hit.bin.zlib","sofa-hit.bin.zlib","world-depth-alpha.bin.zlib"]
  raw=["gear-variant/gear-hit.bin","orrery-hit.bin","sofa-hit.bin","world-depth-alpha.bin"]
  need(all(sum(u.split("?")[0].endswith("/test/packed-binary/"+n) for u in req)==1 for n in packed) and not any(u.split("?")[0].endswith("/test/"+n) for u in req for n in raw),"Packed network route/fallback drift "+str(req))
 return {"binary":bs,"parallel":pd,"glass":g,"entryBoot":q["entryBoot"]}
def ready(p,arm="patch"):
 p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
 need(p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR??null"))
 p.wait_for_function("()=>{const a=__nativeWorldProfile().authority;return a.status==='ready'&&!a.blocked&&!a.inputLocked}",timeout=30000)
 q=profile(p);need(q["sourceSeal"]["buildCommit"]==(BUILD if arm=="patch" else PRIOR),"wrong source seal")
 if arm=="patch":need(q["sourceSeal"]["buildTree"]==TREE and q["actions"]["keyboardFocusPorts"]==9 and q["actions"]["keyboardSeatActions"]>=0,"wrong candidate scope")
 need(q["device"]["gpuWitness"]["correctnessOnly"],"Expected explicit hosted software witness")
 bootpins(q)
 return q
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
def case(browser,reduced,name):
 ctx=browser.new_context(viewport={"width":900,"height":500},device_scale_factor=1,reduced_motion="reduce" if reduced else "no-preference")
 p=ctx.new_page();errors=[];requests=[];p.on("request",lambda e:requests.append(e.url));p.on("pageerror",lambda e:errors.append(str(e)))
 p.add_init_script("""window.__KBD_EVENTS=[];for(const type of ['focusin','keydown','keyup','click'])document.addEventListener(type,e=>{const label=e.target?.getAttribute?.('aria-label');if(label)window.__KBD_EVENTS.push({type,label,trusted:e.isTrusted,detail:e.detail,key:e.key,focused:document.activeElement===e.target})},true)""")
 r=report["cases"][name]={"pass":False,"reduced":reduced,"seats":[]}
 try:
  p.goto(url(),wait_until="domcontentloaded");q=ready(p);r["bootPins"]=bootpins(q,requests);buttons(p)
  # Real Tab traversal; filter non-seat controls, with no DOM focus calls.
  observed=[]
  for _ in range(40):
   p.keyboard.press("Tab");label=p.evaluate("document.activeElement?.getAttribute('aria-label')")
   if label in order:
    if label in observed:break
    observed.append(label)
    if len(observed)==len(order):break
  need(observed==order,"Actual Tab order differs: "+str(observed));r["tabOrder"]=observed
  for i,(label,box,anchor,kind) in enumerate(seats):
   key="Enter" if i%2==0 else "Space"
   pose=action(p,label,key,anchor,kind)
   # Reject an untrusted click on the actually focused seat button.
   before=profile(p)["actions"];p.get_by_role("button",name=label,exact=True).evaluate("e=>e.click()")
   p.wait_for_timeout(100)
   need(profile(p)["actions"]["keyboardSeatActions"]==before["keyboardSeatActions"],"Synthetic keyboard action admitted")
   depart(p,i)
   # Click the same authored anchor with real browser input; preserve old pointer route.
   before=profile(p)["actions"];p.mouse.click(*pos(p,anchor))
   p.wait_for_function("n=>__nativeWorldProfile().actions.hitActions===n",arg=before["hitActions"]+1,timeout=15000)
   pointer_pose=wait_seat(p,kind);expected_pose(kind,anchor,pointer_pose)
   need(profile(p)["actions"]["keyboardSeatActions"]==before["keyboardSeatActions"],"Pointer falsely counted as keyboard")
   a=pose["point"];b=pointer_pose["point"];need(math.dist(a,b)<.07 and abs(pose["heading"]-pointer_pose["heading"])<.001,"Keyboard/pointer pose parity failed")
   r["seats"].append({"label":label,"key":key,"seat":pose,"pointer":pointer_pose,"noPointerMutation":True,"syntheticRejected":True})
   save();depart(p,i+1)
  # A seated resize must preserve the exact owner, and place the buttons on new geometry.
  label,_,anchor,kind=seats[0];action(p,label,"Space",anchor,kind);epoch=profile(p)["authority"]["committedEpoch"]
  p.set_viewport_size({"width":1280,"height":720})
  p.wait_for_function("e=>__nativeWorldProfile().authority.committedEpoch>e&&!__nativeWorldProfile().authority.inputLocked",arg=epoch,timeout=30000)
  q=ready(p);buttons(p);expected_pose(kind,anchor,wait_seat(p,kind))
  r["resize"]={"before":epoch,"after":q["authority"]["committedEpoch"],"seatedPreserved":True}
  if not reduced:
   recovery=q["sourceCounters"]["recoveryCount"];oldActions=q["actions"]["keyboardSeatActions"]
   p.evaluate("()=>{window.__KBD_LOSE=document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context');if(!__KBD_LOSE)throw Error('Missing actual loss extension');__KBD_LOSE.loseContext()}")
   p.wait_for_function("()=>__nativeWorldProfile().authority.status==='context-lost'",timeout=20000)
   need(all(not p.get_by_role("button",name=s[0],exact=True).is_enabled() for s in seats),"Seat ingress enabled during genuine context loss")
   p.keyboard.press("Enter");need(profile(p)["actions"]["keyboardSeatActions"]==oldActions,"Context-lost action admitted")
   p.wait_for_timeout(200);p.evaluate("__KBD_LOSE.restoreContext()")
   p.wait_for_function("n=>__nativeWorldProfile().authority.status==='ready'&&__nativeWorldProfile().sourceCounters.recoveryCount>n&&!__nativeWorldProfile().authority.inputLocked",arg=recovery,timeout=90000)
   q=ready(p);buttons(p);expected_pose(kind,anchor,wait_seat(p,kind))
   r["recovery"]={"before":recovery,"after":q["sourceCounters"]["recoveryCount"],"seatedPreserved":True,"locked":True}
  depart(p,1)
  label,_,anchor,kind=seats[-1];action(p,label,"Enter",anchor,kind);depart(p,0)
  # True original glass hit while the seat/media owner remains integrated.
  serial=p.evaluate("__KBD_FRAME.glass.serial");old=profile(p)["actions"]["hitActions"]
  p.mouse.move(*pos(p,[1087.02,146.8]));p.wait_for_timeout(80);p.mouse.click(*pos(p,[1087.02,146.8]))
  if reduced:
   p.wait_for_timeout(500);need(p.evaluate("window.__KBD_FRAME.glass.serial") == serial and p.evaluate("window.__KBD_FRAME.glassCommands")==0,"Reduced glass source activated")
   r["glass"]={"reducedStill":True,"serial":serial}
  else:
   p.wait_for_function("n=>__KBD_FRAME.glass.serial===n+1&&__KBD_FRAME.glassCommands>0",arg=serial,timeout=30000)
   need(profile(p)["actions"]["hitActions"]==old+1,"True glass action did not accept exactly once")
   p.wait_for_function("!__KBD_FRAME.glass.active&&__KBD_FRAME.glassCommands===0",timeout=30000)
   g=profile(p)["sourceCounters"]["glassSource"];need(g["uploads"]==0 and g["immutableUploads"]==2 and g["resident"] and g["samples"]>0,"Glass immutable source regressed")
   r["glass"]={"trustedTrueHit":True,"serial":serial+1,"source":g}
  events=p.evaluate("window.__KBD_EVENTS");r["events"]=events
  for i,(label,*_) in enumerate(seats):
   need(any(e["label"]==label and e["type"]=="click" and e["trusted"] and e["detail"]==0 and e["focused"] for e in events),"Missing real focused keyboard click "+label)
   expected_key="Enter" if i%2==0 else " "
   need(any(e["label"]==label and e["type"]=="keydown" and e["trusted"] and e["key"]==expected_key for e in events),"Missing actual Enter/Space "+label)
  need(not errors and not p.evaluate("window.__NATIVE_ERROR??null"),"Browser errors: "+str(errors))
  r["pass"]=True
 except Exception as e:
  r["error"]=str(e);r["trace"]=traceback.format_exc()
  try:r["last"]={"profile":profile(p),"player":state(p),"events":p.evaluate("window.__KBD_EVENTS")};p.screenshot(path=str(out/f"{name}-failure.png"))
  except Exception:pass
 finally:save();ctx.close();print(name,json.dumps({k:v for k,v in r.items() if k not in ("last","events","trace")},default=str),flush=True)
def visual(browser):
 r=report["cases"]["exactUnrelatedRender"]={"pass":False,"scope":"first accepted draw, reduced motion, same fixed wall clock; no input or focus; actual raw GPU RGBA digest"}
 try:
  r["cases"]=[]
  for w,h,dpr in ((900,500,1),(1536,791,2.5),(430,932,3)):
   receipt={}
   for arm in ("prior","patch"):
    ctx=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr,reduced_motion="reduce")
    try:
     p=ctx.new_page();p.goto(url(arm,True),wait_until="domcontentloaded");ready(p,arm);p.wait_for_function("!!window.__KBD_PIXEL",timeout=20000);receipt[arm]=p.evaluate("window.__KBD_PIXEL")
    finally:ctx.close()
   need(receipt["prior"]==receipt["patch"],"Exact unrelated render mismatch "+str(receipt))
   r["cases"].append({"viewport":[w,h,dpr],**receipt})
  r["pass"]=True
 except Exception as e:r["error"]=str(e);r["trace"]=traceback.format_exc()
 finally:save();print("visual",json.dumps(r),flush=True)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  visual(b);case(b,False,"normal");case(b,True,"reduced");b.close()
finally:srv.shutdown()
report["pass"]=len(report["cases"])==3 and all(x["pass"] for x in report["cases"].values());save()
if not report["pass"]:raise SystemExit(1)
