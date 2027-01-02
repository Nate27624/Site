"""Genuine native macOS desktop browser lifecycle with no connected CDP/Playwright page.
Only actual native keyboard/mouse input and test-only visible receipt logging.
No synthetic visibility, no production change, no physical FPS claim."""
import functools,hashlib,http.server,json,pathlib,sys,threading,time,traceback,tempfile,subprocess,urllib.parse,os
from playwright.sync_api import sync_playwright

P=pathlib.Path
ARM=sys.argv[3]
assert ARM in ("base","patch")
BASE="e7deab44d722533bad249d4a350fc97aecaf9cd1"
TREE="7b386ec5229585352edbc7558cdfce4b81c32c8b"
POLICY="balanced" if ARM=="base" else "css-native"
BRIDGE="<script>\n(()=>{const ordinal=Number(new URLSearchParams(location.search).get(\"nativeTab\"));if(!Number.isInteger(ordinal)||ordinal<0||ordinal>9)return;\n let epoch=0,timer=null,offsetSent=false;\n const send=(kind,body)=>fetch(\"/__native_bridge\",{method:\"POST\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({ordinal,epoch,kind,...body}),keepalive:true}).catch(()=>{});\n function snapshot(){\n  const q=window.__nativeWorldProfile?.();if(!q)return null;\n  const button=document.querySelector('button[aria-label=\"Download native world performance profile JSON\"]'),b=button?.getBoundingClientRect();\n  return {registry:q.sourceCounters.assetRegistry,preflightMarks:q.entryBoot?.phaseMarks?.map(m=>m.name),preflightRejected:q.entryBoot?.rejectedMarks,glass:q.sourceCounters.glassSource,west:q.sourceCounters.westIsleRaster,roof:q.sourceCounters.observatoryRoofMotion,ivy:q.sourceCounters.ivyCels,dial:q.sourceCounters.starDialRaster,sakura:q.sourceCounters.sakuraRaster,gear:q.sourceCounters.gearCels,cabinet:q.sourceCounters.cabinetCels,projector:q.sourceCounters.starProjectorRaster,portal:q.sourceCounters.privatePortalOpening,threshold:q.sourceCounters.privatePortalThreshold,source:q.sourceSeal,device:{visibility:q.device.visibility,correctness:q.device.gpuWitness?.correctnessOnly,dpr:window.devicePixelRatio},authority:q.authority,cohortKey:q.tabCohort?.buildKey,cohortError:q.tabCohortError,cohort:q.tabCohort?.local,viewport:q.viewport,frames:q.sourceCounters.frames,boot:q.sourceCounters.bootCount,recovery:q.sourceCounters.recoveryCount,actions:q.actions,button:b?{x:b.x+b.width/2,y:b.y+b.height/2}:null};\n }\n function poll(n,attempt=0){\n  if(document.hidden||epoch!==n)return;\n  const q=snapshot();\n  if(window.__NATIVE_ERROR){send(\"error\",{error:String(window.__NATIVE_ERROR)});return;}\n  if(window.__NATIVE_READY&&q?.authority.status===\"ready\"&&!q.authority.inputLocked&&!q.authority.blocked&&q.cohort?.phase===\"draw\"&&q.button&&q.viewport.cssWidth===innerWidth&&q.viewport.cssHeight===innerHeight){send(\"ready\",{profile:q});return;}\n  if(attempt<600)timer=setTimeout(()=>poll(n,attempt+1),150);\n }\n function visibility(){epoch++;offsetSent=false;clearTimeout(timer);if(!document.hidden)timer=setTimeout(()=>poll(epoch),100);}\n document.addEventListener(\"visibilitychange\",visibility);window.addEventListener(\"resize\",visibility);send(\"boot\",{});visibility();\n window.addEventListener(\"pointermove\",e=>{if(!e.isTrusted||document.hidden)return;const q=snapshot();if(!q?.button)return;offsetSent=true;send(\"pointer\",{offset:[e.screenX-e.clientX,e.screenY-e.clientY],point:[e.clientX,e.clientY],screen:[e.screenX,e.screenY],target:e.target.tagName,profile:q});},true);\n document.addEventListener(\"click\",e=>{if(!e.isTrusted||document.hidden||!e.target.closest?.(\"canvas\"))return;const start=snapshot();if(!start)return;const n=epoch;\n   const tick=(i=0)=>{if(document.hidden||epoch!==n)return;const q=snapshot();if(q&&q.actions.hitActions>start.actions.hitActions){send(\"action\",{profile:q});return;}if(i<100)setTimeout(()=>tick(i+1),150);};setTimeout(tick,0);},true);\n})();\n</script>"
# The bridge only observes real trusted ingress. Capture before native app click
# and retain all pointer edges, so a fast completed action cannot evade the receipt.
BRIDGE=BRIDGE.replace("device:{visibility:q.device.visibility,correctness:q.device.gpuWitness?.correctnessOnly,dpr:window.devicePixelRatio}","device:{visibility:q.device.visibility,correctness:q.device.gpuWitness?.correctnessOnly,dpr:window.devicePixelRatio,reduced:matchMedia(\'(prefers-reduced-motion: reduce)\').matches}")
start=BRIDGE.index(' document.addEventListener("click"')
end=BRIDGE.index("})();",start)
BRIDGE=BRIDGE[:start]+"""
 let clickBefore=null;
 for(const type of ["pointerdown","pointerup","click"])document.addEventListener(type,e=>{
  if(!e.isTrusted||document.hidden)return;const q=snapshot();if(!q)return;
  send("ingress",{type,target:e.target.tagName,point:[e.clientX,e.clientY],screen:[e.screenX,e.screenY],profile:q});
  if(type==="pointerdown")clickBefore=q.actions.hitActions;
  if(type!=="click"||!e.target.closest?.("canvas")||clickBefore===null)return;
  const initial=clickBefore,n=epoch;clickBefore=null;
  const tick=(i=0)=>{if(document.hidden||epoch!==n)return;const q=snapshot();if(q&&q.actions.hitActions>initial){send("action",{profile:q});return;}if(i<100)setTimeout(()=>tick(i+1),150);};setTimeout(tick,0);
 },true);
"""+BRIDGE[end:]
def need(ok,msg):
 if not ok:raise AssertionError(msg)
class Handler(http.server.SimpleHTTPRequestHandler):
 events=[];requests=[];lock=threading.Lock()
 def log_message(self,*args):pass
 def do_GET(self):
  q=urllib.parse.urlsplit(self.path);params=urllib.parse.parse_qs(q.query)
  if q.path.endswith("/test/normal.html") and params.get("nativeTab"):
   with self.lock:self.requests.append({"ordinal":int(params["nativeTab"][0]),"path":q.path,"at":time.monotonic()})
  super().do_GET()
 def do_POST(self):
  if self.path!="/__native_bridge":self.send_error(404);return
  try:
   q=json.loads(self.rfile.read(int(self.headers["Content-Length"])))
   assert (0<=q["ordinal"]<=9 and q["kind"] in ("ready","pointer","action","error","ingress","boot")) or (q["ordinal"] in (100,101) and q["kind"]=="bare")
   with self.lock:self.events.append(q)
   self.send_response(204);self.end_headers()
  except Exception:self.send_error(400)
def main(root,out):
 out.mkdir();report={"bare":[],"scope":"native macOS UI, no CDP; software browser lifecycle only","build":BASE,"tree":TREE,"loaded":[],"visits":[],"exports":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 html=root/ARM/"test/normal.html";s=html.read_text();html.write_text(s+BRIDGE)
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 url=f"http://127.0.0.1:{srv.server_port}/{ARM}/test/normal.html?softwareCorrectness=1&profile=1"+("&raster=css-native" if POLICY=="css-native" else "")+"&nativeTab="
 bare=f"http://127.0.0.1:{srv.server_port}/bare-native.html?ordinal="
 (root/"bare-native.html").write_text("""<!DOCTYPE html><title>Native visibility witness</title><h1>Native visibility witness</h1><script>const ordinal=Number(new URLSearchParams(location.search).get("ordinal"));let sequence=0;const send=(event)=>fetch("/__native_bridge",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({ordinal,kind:"bare",epoch:0,sequence:++sequence,event:event?.type||"load",state:document.visibilityState,hidden:document.hidden,focus:document.hasFocus(),viewport:[innerWidth,innerHeight]}),keepalive:true});document.addEventListener("visibilitychange",send);window.addEventListener("focus",send);window.addEventListener("blur",send);window.addEventListener("resize",send);send();</script>""")
 proc=None;fd=None;tmp=tempfile.TemporaryDirectory(prefix="realm-native-macos-")
 try:
  profile=P(tmp.name)/"profile";downloads=P(tmp.name)/"downloads";downloads.mkdir();(profile/"Default").mkdir(parents=True)
  (profile/"Default/Preferences").write_text(json.dumps({"download":{"default_directory":str(downloads),"prompt_for_download":False,"directory_upgrade":True},"safebrowsing":{"enabled":True}}))
  with sync_playwright() as pw:exe=pw.chromium.executable_path
  import Quartz, AppKit
  session=Quartz.CGSessionCopyCurrentDictionary()
  report["session"]={str(k):str(v) for k,v in dict(session or {}).items() if "Console" in str(k) or "Login" in str(k)};save()
  need(session and (session.get("kCGSSessionOnConsoleKey") or session.get("kCGSessionOnConsoleKey")) and session.get("kCGSessionLoginDoneKey"),"NO_INTERACTIVE_DESKTOP: no logged-in console session")
  access=getattr(Quartz,"CGPreflightPostEventAccess",None)
  need(access and access(),"NO_NATIVE_INPUT_PERMISSION: Quartz accessibility post-event access unavailable; no TCC changes")
  import pyautogui as gui, pyperclip
  gui.PAUSE=.12
  report["desktop"]={"size":list(gui.size()),"inputAccess":True};save()
  need(gui.size().width>=800 and gui.size().height>=600,"NO_INTERACTIVE_DESKTOP: insufficient active display")
  # Ordinary accessibility animation preference of this disposable CI account,
  # not permission changes, app media spoofing, or visibility emulation.
  ws=AppKit.NSWorkspace.sharedWorkspace()
  report["osReducedBefore"]=bool(ws.accessibilityDisplayShouldReduceMotion())
  if report["osReducedBefore"]:
   pref=subprocess.run(["defaults","write","com.apple.universalaccess","reduceMotion","-bool","false"],capture_output=True,text=True)
   report["osPreferenceWrite"]={"returncode":pref.returncode,"stderr":pref.stderr}
   time.sleep(1)
  report["osReducedAfter"]=bool(ws.accessibilityDisplayShouldReduceMotion());save()
  fd=(out/"chrome.log").open("wb")
  proc=subprocess.Popen([exe,"--no-sandbox",f"--user-data-dir={profile}","--no-first-run","--no-default-browser-check","--use-angle=swiftshader","--enable-unsafe-swiftshader","--force-device-scale-factor=1","--window-position=0,0",f"--window-size={gui.size().width},{max(600,gui.size().height-60)}","about:blank"],stdout=fd,stderr=subprocess.STDOUT)
  ws=AppKit.NSWorkspace.sharedWorkspace()
  def focused():
   active=ws.frontmostApplication();return active and active.processIdentifier()==proc.pid
  def windows():
   return [w for w in Quartz.CGWindowListCopyWindowInfo(Quartz.kCGWindowListOptionOnScreenOnly|Quartz.kCGWindowListExcludeDesktopElements,Quartz.kCGNullWindowID) if w.get("kCGWindowOwnerPID")==proc.pid and w.get("kCGWindowLayer")==0 and w.get("kCGWindowBounds",{}).get("Width",0)>500]
  for i in range(150):
   wins=windows()
   if len(wins)==1:break
   time.sleep(.2)
  else:raise RuntimeError("NO_INTERACTIVE_DESKTOP: no unique visible Chromium window")
  win=wins[0]["kCGWindowNumber"];app=AppKit.NSRunningApplication.runningApplicationWithProcessIdentifier_(proc.pid)
  if not focused():app.activateWithOptions_(AppKit.NSApplicationActivateIgnoringOtherApps);time.sleep(.5)
  need(focused(),"NO_INTERACTIVE_DESKTOP: native Chromium not foreground")
  report["window"]=int(win);report["windowBounds"]=dict(wins[0]["kCGWindowBounds"]);save()
  def key(*keys):
   need(focused(),"Native window lost foreground before input")
   for k in keys:gui.hotkey(*k.split("+"))
  def navigate(address):
   pyperclip.copy(address);need(pyperclip.paste()==address,"Exact native clipboard address");key("command+l");time.sleep(.20);key("command+v");time.sleep(.20);key("enter")
  def nav(n):
   with Handler.lock:reqStart=len(Handler.requests)
   for attempt in range(2):
    navigate(url+str(n));until=time.monotonic()+10
    while time.monotonic()<until:
     with Handler.lock:rows=[r for r in Handler.requests[reqStart:] if r["ordinal"]==n and r["path"]=="/"+ARM+"/test/normal.html"]
     if rows:
      report.setdefault("navigationReceipts",[]).append({"ordinal":n,"attempt":attempt+1,"request":rows[0]});save();return
     time.sleep(.1)
    # Retry ONLY an unobserved native navigation, never an actual renderer
    # request, load error, readiness failure, or measured warm return.
   raise RuntimeError("Native navigation did not reach local server ordinal "+str(n))
  def select(n):
   if n<8:key("command+"+str(n+1))
   elif n==8:key("command+8","ctrl+tab")
   else:key("command+9")
  def latest_bare(n):
   with Handler.lock:
    rows=[q for q in Handler.events if q["ordinal"]==n and q["kind"]=="bare" and q["state"]=="visible"]
   return max(rows,key=lambda q:q["sequence"]) if rows else None
  def wait_size(n,timeout=5):
   until=time.monotonic()+timeout
   while time.monotonic()<until:
    row=latest_bare(n)
    if row and row.get("viewport")==[900,500]:return True
    time.sleep(.1)
   return False
  def bare_wait(conditions,start,timeout=20):
   until=time.monotonic()+timeout
   while time.monotonic()<until:
    with Handler.lock:rows=Handler.events[start:].copy()
    state={}
    for row in rows:
     if row["kind"]=="bare" and row["sequence"]>state.get(row["ordinal"],{}).get("sequence",-1):state[row["ordinal"]]=row
    if all(state.get(n,{}).get("state")==st and state[n]["hidden"]==(st=="hidden") for n,st in conditions.items()):
     need(focused(),"Native window lost foreground in bare preflight")
     report["bare"].append({"expected":conditions,"actual":state});save();return
    time.sleep(.1)
   raise RuntimeError("NO_NATIVE_VISIBILITY: bare tab OS switches did not reveal one visible/one hidden: "+str(state))
  start=len(Handler.events);navigate(bare+"100");bare_wait({100:"visible"},start)
  start=len(Handler.events);key("command+t");navigate(bare+"101");bare_wait({100:"hidden",101:"visible"},start)
  start=len(Handler.events);key("command+1");bare_wait({100:"visible",101:"hidden"},start)
  start=len(Handler.events);key("command+2");bare_wait({100:"hidden",101:"visible"},start)
  # Real OS-native resize with existing accessibility authority. Do not
  # use CDP viewport emulation or manipulate document visibility.
  for _ in range(4):
   row=latest_bare(101);need(row and row.get("viewport"),"Missing actual bare resize receipt")
   cw,ch=row["viewport"]
   if (cw,ch)==(900,500):break
   bounds=windows()[0]["kCGWindowBounds"];w,h=int(bounds["Width"]),int(bounds["Height"])
   neww,newh=w+900-cw,h+500-ch
   resized=False
   try:
    el=Quartz.AXUIElementCreateApplication(proc.pid)
    err,axwin=Quartz.AXUIElementCopyAttributeValue(el,Quartz.kAXFocusedWindowAttribute,None)
    if err==0 and axwin:
     val=Quartz.AXValueCreate(Quartz.kAXValueCGSizeType,Quartz.CGSizeMake(neww,newh))
     resized=Quartz.AXUIElementSetAttributeValue(axwin,Quartz.kAXSizeAttribute,val)==0
   except Exception as e:report.setdefault("resizeDiagnostics",[]).append(str(e));save()
   if not resized:
    x=int(bounds["X"]+w-2);y=int(bounds["Y"]+h-2)
    gui.moveTo(x,y);gui.dragTo(x+900-cw,y+500-ch,duration=.4,button="left")
   if wait_size(101):break
  report["matchedBare"]=wait_size(101)
  report["matchedViewport"]=latest_bare(101);save()
  # The archived Quartz witness proved a UserNotificationCenter overlay
  # at x382..642,y104..352. Relocate only our own browser window via its
  # empty tab-strip/title area, preserving the exact native CSS viewport.
  before=dict(windows()[0]["kCGWindowBounds"]);x=int(before["X"])+int(before["Width"])-150;y=int(before["Y"])+14
  need(x>650 and y<104,"Safe browser title drag does not touch notification")
  gui.moveTo(x,y);gui.dragTo(x,y+60,duration=.6,button="left");time.sleep(.5)
  after=dict(windows()[0]["kCGWindowBounds"]);report["nativeRelocation"]={"before":before,"after":after};save()
  need(after["Width"]==before["Width"] and after["Height"]==before["Height"] and after["Y"]>=before["Y"]+45,"Same-size actual browser relocation not achieved")
  need(wait_size(101),"Bare native viewport changed during relocation")
  key("command+w");time.sleep(.3);need(focused(),"Native window lost foreground closing bare tab")
  def wait_event(n,kind,after=0,timeout=90,epoch=None):
   until=time.monotonic()+timeout
   while time.monotonic()<until:
    with Handler.lock:
     rows=[q for q in Handler.events[after:] if q["ordinal"]==n and (epoch is None or q["epoch"]==epoch)]
     if any(q["kind"]=="error" for q in rows):raise RuntimeError(str(rows))
     for q in rows:
      if q["kind"]==kind:return q
    time.sleep(.1)
   raise RuntimeError(f"Timeout actual native receipt tab {n} {kind}, events {len(Handler.events)}")
  def verify(q):
   p=q["profile"];need(p["source"]["buildCommit"]==BASE and p["source"]["buildTree"]==TREE and p["device"]["correctness"] is True,"Exact build")
   reduced=p["device"]["reduced"]
   if "nativeReduced" not in report:report["nativeReduced"]=reduced;save()
   need(reduced==report["nativeReduced"],"Actual OS motion preference changed during qualification")
   v=p["viewport"];size=[v["cssWidth"],v["cssHeight"],v["backingWidth"],v["backingHeight"]]
   need(v["rasterPolicy"]==POLICY,"Exact common raster policy")
   dpr=p["device"]["dpr"];need(dpr>0,"Actual native device-pixel ratio")
   w,h=v["cssWidth"],v["cssHeight"];area=w*h;u=max(0,min(1,(min(w,h)-600)/180));preferred=2100000-(900000 if POLICY=="css-native" else 500000)*u*u*(3-2*u)
   density=min(dpr,max(1,(preferred/area)**.5),(2100000/area)**.5)
   need(abs(v["backingWidth"]-max(1,int(w*density)))<=1 and abs(v["backingHeight"]-max(1,int(h*density)))<=1,"Exact raster policy for current genuine zoom")
   if "observedRealmViewport" not in report:report["observedRealmViewport"]=size;save()
   need(size[0]>0 and size[1]>0,"Valid actual native zoom viewport")
   need(p["projector"]["star-projector"]["allocatedPixels"]==64*62 and p["projector"]["star-projector-glass"]["allocatedPixels"]==104*58 and p["projector"]["star-projector"]["samples"]>0 and p["projector"]["star-projector-glass"]["samples"]>0,"Both exact projector textures and samples resident")
   need(p["dial"]["uploads"]==1 and p["dial"]["atlasPixels"]==512*256 and p["dial"]["targetPixels"]==238*112 and p["dial"]["waveTilePixels"]==112*34 and p["dial"]["samples"]>0,"Exact resident dial atlas and bounded visible target")
   need(p["gear"]["uploads"]==1 and p["gear"]["allocatedPixels"]==828*1116 and p["cabinet"]["uploads"]==1 and p["cabinet"]["allocatedPixels"]==660*704,"Exact resident gear/cabinet atlas inventory")
   need(p["roof"]["uploads"]==1 and p["roof"]["allocatedPixels"]==853*858 and p["roof"]["samples"]>0 and p["roof"]["marks"]==p["roof"]["samples"],"Original roof mark/sample per visible draw; immutable across return")
   need(p["west"]["west-isle-body"]["allocatedPixels"]==92748 and p["west"]["west-isle-body"]["samples"]>0 and p["west"]["west-isle-body"]["uploads"]>=1 and p["west"]["west-isle-flow"]["allocatedPixels"]==17*125,"Original west body/flow bounded and restored across return")
   need(p["ivy"]["uploads"]==1 and p["ivy"]["allocatedPixels"]==564*1032 and p["ivy"]["samples"]>0,"Exact immutable original ivy atlas resident across return")
   need(p["glass"]["resident"] is True and p["glass"]["immutableUploads"]==2 and p["glass"]["allocatedPixels"]==3339726 and p["glass"]["alphaAllocatedBytes"]==3212352 and p["glass"]["immutableRgbaBytes"]==509496 and p["glass"]["uploads"]==0 and p["glass"]["bytes"]==0,"Exact resident glass memory/zero dynamic transfers across warm tab leases")
   need(p["sakura"]["sakura-body"]["allocatedPixels"]==73499 and p["sakura"]["sakura-body"]["mipPixels"]==18323 and p["sakura"]["sakura-body"]["uploads"]==1 and p["sakura"]["sakura-body"]["samples"]>0 and p["sakura"]["sakura-flow"]["allocatedPixels"]==20*87,"Immutable original island body mip retained across warm visible leases and bounded flow")
   need(p.get("cohortKey")==BASE+"-"+TREE+"-2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"+("-css-native" if POLICY=="css-native" else "") and p.get("cohortError") is None,"Exact bounded non-null cohort and no diagnostic error")
   need(p["device"]["visibility"]=="visible" and p["cohort"]["hidden"] is False and p["authority"]["status"]=="ready","Actual visible ready")
   need(focused(),"Actual window lost focus")
   return p
  def pointer_at(n,q,x,y,after):
   until=time.monotonic()+25;d=float(q["profile"]["device"]["dpr"]);wanted=(x,y)
   while time.monotonic()<until:
    with Handler.lock:
     rows=[r for r in Handler.events[after:] if r["ordinal"]==n and r["epoch"]==q["epoch"]]
    if any(r["kind"]=="error" for r in rows):raise RuntimeError(str(rows))
    for r in rows:
     if r["kind"]!="pointer" or not r.get("screen"):continue
     a,b=r["screen"]
     if min(max(abs(a-x),abs(b-y)),max(abs(a*d-x),abs(b*d-y)))<=2:
      print("NATIVE_POINTER_MATCH",wanted,r["screen"],r["point"],d,flush=True);return r
    time.sleep(.1)
   # Native OS window z-order and accessibility hit-test, read only.
   import Quartz
   def os_hit(px,py):
    result={"point":[px,py],"windows":[]}
    try:
     for w in Quartz.CGWindowListCopyWindowInfo(Quartz.kCGWindowListOptionOnScreenOnly,Quartz.kCGNullWindowID):
      b=w.get("kCGWindowBounds",{});l,t,ww,hh=[b.get(k,0) for k in ("X","Y","Width","Height")]
      if l<=px<l+ww and t<=py<t+hh:
       result["windows"].append({k:w.get(k) for k in ("kCGWindowOwnerName","kCGWindowLayer","kCGWindowNumber","kCGWindowAlpha","kCGWindowBounds")})
    except Exception as exc:result["windowError"]=str(exc)
    try:
     ax=Quartz.AXUIElementCreateSystemWide();err,hit=Quartz.AXUIElementCopyElementAtPosition(ax,float(px),float(py),None);result["axError"]=int(err)
     if err==0:
      for key in ("AXRole","AXSubrole"):
       e,value=Quartz.AXUIElementCopyAttributeValue(hit,key,None);result[key]=str(value)[:100] if e==0 else int(e)
    except Exception as exc:result["axUnavailable"]=str(exc)
    return result
   hit=[os_hit(x,y),os_hit(x,y+10),os_hit(x,y+20)];report["nativeHitTest"]=hit;print("NATIVE_OS_HIT",json.dumps(hit,default=str),flush=True);save()
   raise RuntimeError("No actual target pointer at "+str(wanted)+" DPR "+str(d)+" observed "+str([(r.get("screen"),r.get("point")) for r in rows if r["kind"]=="pointer"]))
  def sample_native(n,q,x,y):
   # Force a distinct native move; a same-coordinate move emits no pointermove.
   if tuple(gui.position())==(x,y):
    start=len(Handler.events);gui.moveTo(x+13,y+11);r=pointer_at(n,q,x+13,y+11,start);verify(r)
   start=len(Handler.events);gui.moveTo(x,y);r=pointer_at(n,q,x,y,start);verify(r)
   need(tuple(gui.position())==(x,y),"Actual native pointer did not reach requested position")
   need(r.get("target")=="CANVAS","Native pointer calibration intercepted by non-canvas")
   need(r["profile"]["viewport"]==q["profile"]["viewport"],"Stale native zoom pointer receipt")
   return r
  def move_click(n,q,point):
   p=verify(q)
   a=sample_native(n,q,350,380);b=sample_native(n,q,470,460)
   sx=120/(b["point"][0]-a["point"][0]);sy=80/(b["point"][1]-a["point"][1]);need(.25<sx<4 and .25<sy<4,"Actual calibrated CSS-to-screen scale")
   offset=[350-sx*a["point"][0],380-sy*a["point"][1]]
   v=p["viewport"];px,py,ox,oy=v["projection"];cx=(ox+px*point[0])*v["cssWidth"]/v["backingWidth"];cy=(oy+py*point[1])*v["cssHeight"]/v["backingHeight"]
   x=round(offset[0]+sx*cx);y=round(offset[1]+sy*cy)
   # A genuine trusted target pointer receipt must arrive before native click,
   # proving the browser chrome/zoom popup cannot silently intercept it.
   print("NATIVE_CALIBRATED_TARGET",point,[cx,cy],[x,y],offset,[sx,sy],flush=True)
   need(focused(),"Browser lost foreground before native target approach")
   # Approach exact target from a previously proven canvas row, rather than one warp.
   sample_native(n,q,x,460);start=len(Handler.events);gui.moveTo(x,y,duration=.55);w=pointer_at(n,q,x,y,start);verify(w);need(w.get("target")=="CANVAS","Native target pointer did not reach scene")
   need(abs(w["point"][0]-cx)<=2 and abs(w["point"][1]-cy)<=2,"Calibrated native target mismatch: "+str((w["point"],[cx,cy],x,y)))
   start=len(Handler.events);gui.mouseDown();time.sleep(.10);gui.mouseUp()
   receipt=wait_event(n,"ingress",start,25,epoch=q["epoch"]);verify(receipt)
   need(receipt["target"]=="CANVAS" and abs(receipt["point"][0]-cx)<=2 and abs(receipt["point"][1]-cy)<=2,"Actual native click not at intended scene target")
   action=wait_event(n,"action",start,40,epoch=q["epoch"]);verify(action)
   return offset,action
  def export(q,offset,label):
   p=q["profile"];b=p["button"];prior={f.name for f in downloads.glob("*.json")}
   gui.moveTo(round(offset[0]+b["x"]),round(offset[1]+b["y"]));gui.click()
   until=time.monotonic()+30
   while time.monotonic()<until:
    fs=[f for f in downloads.glob("*.json") if f.name not in prior]
    if fs:break
    time.sleep(.15)
   else:raise RuntimeError("Native trusted profile button produced no download")
   raw=fs[0].read_bytes();(out/(label+".json")).write_bytes(raw);r=json.loads(raw);c=r["tabCohort"]["lastCensus"]
   report["exports"].append({"label":label,"census":c});save();print("ACTUAL CENSUS",json.dumps(c,indent=2))
   need(c and c["responsiveTabs"]==10 and c["observedVisibleTabs"]==1 and c["observedHiddenTabs"]==9 and c["observedParkedReadyZeroWorkTabs"]==9 and not c["unknownPeerIds"] and c["tenTabParkEvidence"] is True,"Genuine parked cohort gate")
   need({x["tabId"] for x in c["rows"]}=={x["profile"]["cohort"]["tabId"] for x in report["loaded"]},"Exact peer cohort")
   return c
  start=len(Handler.events);nav(0);q=wait_event(0,"ready",start);p=verify(q)
  need(p["viewport"]["cssWidth"]==900 and p["viewport"]["cssHeight"]==500 and abs(p["device"]["dpr"]-1)<.05,"Exact initial 100-percent native zoom")
  offset,action=move_click(0,q,[761,595]);report["loaded"]=[{"ordinal":0,"profile":p,"action":action["profile"]["actions"]}];save()
  prior=p["device"]["dpr"];steps=[("out","command+-"),("out","command+-"),("reset","command+0"),("in","command+shift+="),("in","command+shift+="),("reset","command+0")]
  for direction,shortcut in steps:
   start=len(Handler.events);key(shortcut);q=wait_event(0,"ready",start,60);p=verify(q);d=p["device"]["dpr"]
   need((d<prior-.015 if direction=="out" else d>prior+.015 if direction=="in" else abs(d-1)<.05),"Actual browser zoom direction: "+str((direction,prior,d)))
   # Real browser zoom popup can remain above the page for several seconds.
   # Wait for chrome to recede, then make distinct native movement.
   time.sleep(3.0)
   witness=sample_native(0,q,350+(len(report["visits"])%2)*20,380+(len(report["visits"])%2)*10)
   row={"direction":direction,"shortcut":shortcut,"dpr":d,"viewport":p["viewport"],"profile":p,"trustedPointer":witness["point"]}
   # One genuine distinct world interaction at intermediate scale and
   # another after reset; avoid retriggering a transient source each step.
   if len(report["visits"]) in (1,5):
    offset,action=move_click(0,q,[739,263] if len(report["visits"])==1 else [761,595]);row["trustedAction"]=action["profile"]["actions"]
   report["visits"].append(row);save();prior=d;print("NATIVE_ZOOM",direction,d,p["viewport"],flush=True)
  report["pass"]=len(report["visits"])==6
 except Exception as e:
  report["failure"]=str(e);report["trace"]=traceback.format_exc()
 finally:
  save();(out/"bridge-events.json").write_text(json.dumps(Handler.events,indent=2));(out/"navigation-requests.json").write_text(json.dumps(Handler.requests,indent=2))
  if proc is not None:
   import psutil
   try:
    owned=psutil.Process(proc.pid).children(recursive=True)
    for child in owned:
     try:child.terminate()
     except (psutil.NoSuchProcess,psutil.AccessDenied):pass
    _,alive=psutil.wait_procs(owned,timeout=5)
    for child in alive:
     try:child.kill()
     except (psutil.NoSuchProcess,psutil.AccessDenied):pass
    psutil.wait_procs(alive,timeout=5)
   except psutil.NoSuchProcess:pass
  if proc is not None and proc.poll() is None:proc.terminate()
  if proc is not None:
   try:proc.wait(timeout=15)
   except subprocess.TimeoutExpired:proc.kill();proc.wait()
  if fd:fd.close()
  try:tmp.cleanup()
  except OSError:pass
  srv.shutdown();srv.server_close()
 print(json.dumps({k:report.get(k) for k in ("pass","failure","trace","window")}|{"loaded":len(report["loaded"]),"visits":len(report["visits"]),"exports":[x["label"] for x in report["exports"]]},indent=2))
 if not report["pass"]:raise SystemExit(1)
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
