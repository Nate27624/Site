"""Genuine native Windows Win32 desktop browser lifecycle with no connected CDP/Playwright page.
Only actual native keyboard/mouse input and test-only visible receipt logging.
No synthetic visibility, no production change, no physical FPS claim."""
import functools,hashlib,http.server,json,pathlib,sys,threading,time,traceback,tempfile,subprocess,urllib.parse,os
from playwright.sync_api import sync_playwright
import ctypes
from ctypes import wintypes
P=pathlib.Path
ARM=sys.argv[3]
assert ARM in ("base","patch")
BASE="3d9e4fb9f51509af246fbef7d4a802aa0277fd93" if ARM=="base" else "16544ccee619e93b03d5cb3121f5644f8c656244"
TREE="2aefcc1f4c0bf98ea144596e95cddea0a5159071" if ARM=="base" else "9cf60a8d7d33dda6fb490567e9c48b7d8c57635f"
BRIDGE="<script>\n(()=>{const ordinal=Number(new URLSearchParams(location.search).get(\"nativeTab\"));if(!Number.isInteger(ordinal)||ordinal<0||ordinal>9)return;\n let epoch=0,timer=null,offsetSent=false;\n const send=(kind,body)=>fetch(\"/__native_bridge\",{method:\"POST\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({ordinal,epoch,kind,...body}),keepalive:true}).catch(()=>{});\n function snapshot(){\n  const q=window.__nativeWorldProfile?.();if(!q)return null;\n  const button=document.querySelector('button[aria-label=\"Download native world performance profile JSON\"]'),b=button?.getBoundingClientRect();\n  return {warmTrace:q.warmReturnTrace?.latest??null,traceSize:JSON.stringify(q.warmReturnTrace?.latest??null).length,registry:q.sourceCounters.assetRegistry,preflightMarks:q.entryBoot?.phaseMarks?.map(m=>m.name),preflightRejected:q.entryBoot?.rejectedMarks,glass:q.sourceCounters.glassSource,west:q.sourceCounters.westIsleRaster,roof:q.sourceCounters.observatoryRoofMotion,ivy:q.sourceCounters.ivyCels,dial:q.sourceCounters.starDialRaster,sakura:q.sourceCounters.sakuraRaster,gear:q.sourceCounters.gearCels,cabinet:q.sourceCounters.cabinetCels,projector:q.sourceCounters.starProjectorRaster,portal:q.sourceCounters.privatePortalOpening,threshold:q.sourceCounters.privatePortalThreshold,source:q.sourceSeal,device:{visibility:q.device.visibility,correctness:q.device.gpuWitness?.correctnessOnly},authority:q.authority,cohortKey:q.tabCohort?.buildKey,cohortError:q.tabCohortError,cohort:q.tabCohort?.local,viewport:q.viewport,frames:q.sourceCounters.frames,boot:q.sourceCounters.bootCount,recovery:q.sourceCounters.recoveryCount,actions:q.actions,button:b?{x:b.x+b.width/2,y:b.y+b.height/2}:null};\n }\n function poll(n,attempt=0){\n  if(document.hidden||epoch!==n)return;\n  const q=snapshot();\n  if(window.__NATIVE_ERROR){send(\"error\",{error:String(window.__NATIVE_ERROR)});return;}\n  if(window.__NATIVE_READY&&q?.authority.status===\"ready\"&&!q.authority.inputLocked&&!q.authority.blocked&&q.cohort?.phase===\"draw\"&&q.button){send(\"ready\",{profile:q});return;}\n  if(attempt<600)timer=setTimeout(()=>poll(n,attempt+1),150);\n }\n function visibility(){epoch++;offsetSent=false;clearTimeout(timer);if(!document.hidden)timer=setTimeout(()=>poll(epoch),100);}\n document.addEventListener(\"visibilitychange\",visibility);send(\"boot\",{});visibility();\n document.addEventListener(\"pointermove\",e=>{if(!e.isTrusted||document.hidden||offsetSent)return;const q=snapshot();if(!q?.button)return;offsetSent=true;send(\"pointer\",{offset:[e.screenX-e.clientX,e.screenY-e.clientY],point:[e.clientX,e.clientY],profile:q});},true);\n document.addEventListener(\"click\",e=>{if(!e.isTrusted||document.hidden||!e.target.closest?.(\"canvas\"))return;const start=snapshot();if(!start)return;const n=epoch;\n   const tick=(i=0)=>{if(document.hidden||epoch!==n)return;const q=snapshot();if(q&&q.actions.hitActions>start.actions.hitActions){send(\"action\",{profile:q});return;}if(i<100)setTimeout(()=>tick(i+1),150);};setTimeout(tick,0);},true);\n})();\n</script>"
# The bridge only observes real trusted ingress. Capture before native app click
# and retain all pointer edges, so a fast completed action cannot evade the receipt.
BRIDGE=BRIDGE.replace("device:{visibility:q.device.visibility,correctness:q.device.gpuWitness?.correctnessOnly}","device:{visibility:q.device.visibility,correctness:q.device.gpuWitness?.correctnessOnly,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches}")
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
 out.mkdir();report={"bare":[],"scope":"native Windows Win32 UI, no CDP; software browser lifecycle only","build":BASE,"tree":TREE,"loaded":[],"visits":[],"exports":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 html=root/ARM/"test/normal.html";s=html.read_text();html.write_text(s+BRIDGE)
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 url=f"http://127.0.0.1:{srv.server_port}/{ARM}/test/normal.html?softwareCorrectness=1&profile=1&nativeTab="
 bare=f"http://127.0.0.1:{srv.server_port}/bare-native.html?ordinal="
 (root/"bare-native.html").write_text("""<!DOCTYPE html><title>Native visibility witness</title><h1>Native visibility witness</h1><script>const ordinal=Number(new URLSearchParams(location.search).get("ordinal"));let sequence=0;const send=(event)=>fetch("/__native_bridge",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({ordinal,kind:"bare",epoch:0,sequence:++sequence,event:event?.type||"load",state:document.visibilityState,hidden:document.hidden,focus:document.hasFocus(),viewport:[innerWidth,innerHeight]}),keepalive:true});document.addEventListener("visibilitychange",send);window.addEventListener("focus",send);window.addEventListener("blur",send);window.addEventListener("resize",send);send();</script>""")
 proc=None;fd=None;tmp=tempfile.TemporaryDirectory(prefix="realm-native-win32-")
 try:
  profile=P(tmp.name)/"profile";downloads=P(tmp.name)/"downloads";downloads.mkdir();(profile/"Default").mkdir(parents=True)
  (profile/"Default/Preferences").write_text(json.dumps({"download":{"default_directory":str(downloads),"prompt_for_download":False,"directory_upgrade":True},"safebrowsing":{"enabled":True}}))
  with sync_playwright() as pw:exe=pw.chromium.executable_path
  user32=ctypes.windll.user32
  user32.SetProcessDPIAware()
  import pyautogui as gui, pyperclip
  gui.PAUSE=.12
  user32.OpenInputDesktop.argtypes=[wintypes.DWORD,wintypes.BOOL,wintypes.DWORD]
  user32.OpenInputDesktop.restype=wintypes.HANDLE
  user32.GetUserObjectInformationW.argtypes=[wintypes.HANDLE,ctypes.c_int,wintypes.LPVOID,wintypes.DWORD,ctypes.POINTER(wintypes.DWORD)]
  user32.GetUserObjectInformationW.restype=wintypes.BOOL
  user32.CloseDesktop.argtypes=[wintypes.HANDLE]
  user32.ShowWindow.argtypes=[wintypes.HWND,ctypes.c_int]
  user32.SetForegroundWindow.argtypes=[wintypes.HWND]
  user32.IsWindowVisible.argtypes=[wintypes.HWND]
  user32.GetClassNameW.argtypes=[wintypes.HWND,wintypes.LPWSTR,ctypes.c_int]
  user32.GetForegroundWindow.restype=wintypes.HWND
  desktop=user32.OpenInputDesktop(0,False,0x0001|0x0100)
  need(desktop,"NO_INTERACTIVE_DESKTOP: OpenInputDesktop failed")
  buf=ctypes.create_unicode_buffer(256);needed=wintypes.DWORD()
  need(user32.GetUserObjectInformationW(desktop,2,buf,ctypes.sizeof(buf),ctypes.byref(needed)),"NO_INTERACTIVE_DESKTOP: cannot identify input desktop")
  report["desktop"]={"name":buf.value,"size":list(gui.size()),"session":os.getenv("SESSIONNAME")}
  user32.CloseDesktop(desktop);save()
  need(buf.value.lower()=="default" and gui.size().width>=800 and gui.size().height>=600,"NO_INTERACTIVE_DESKTOP: not ordinary unlocked Windows desktop")
  CALLBACK=ctypes.WINFUNCTYPE(wintypes.BOOL,wintypes.HWND,wintypes.LPARAM)
  def windows():
   current=[]
   @CALLBACK
   def callback(h,_):
    cls=ctypes.create_unicode_buffer(128);user32.GetClassNameW(h,cls,128)
    if user32.IsWindowVisible(h) and cls.value=="Chrome_WidgetWin_1":current.append(h)
    return True
   user32.EnumWindows(callback,0);return set(current)
  # A hosted Windows Server image may default to reduced motion. Select the
  # normal-motion OS preference via its documented system parameter (not CDP
  # media emulation; no change to visibility, browser clock or application).
  os_anim=wintypes.BOOL()
  need(user32.SystemParametersInfoW(0x1042,0,ctypes.byref(os_anim),0),"OS animation preference query")
  report["osAnimationBefore"]=bool(os_anim.value)
  if not os_anim.value:
   need(user32.SystemParametersInfoW(0x1043,0,ctypes.c_void_p(1),0x2),"OS normal motion preference set")
  need(user32.SystemParametersInfoW(0x1042,0,ctypes.byref(os_anim),0) and os_anim.value,"OS normal motion preference")
  report["osAnimationAfter"]=bool(os_anim.value);save()
  before=windows()
  fd=(out/"chrome.log").open("wb")
  proc=subprocess.Popen([exe,"--no-sandbox",f"--user-data-dir={profile}","--no-first-run","--no-default-browser-check","--use-angle=swiftshader","--enable-unsafe-swiftshader","--force-device-scale-factor=1","--window-size=1280,900","about:blank"],stdout=fd,stderr=subprocess.STDOUT)
  for i in range(150):
   wins=windows()-before
   if len(wins)==1:break
   time.sleep(.2)
  else:raise RuntimeError(f"NO_INTERACTIVE_DESKTOP: no unique native Chrome window {wins}")
  win=wins.pop()
  user32.ShowWindow(win,3)
  gui.press("alt");user32.SetForegroundWindow(win);time.sleep(.4)
  need(user32.GetForegroundWindow()==win,"NO_INTERACTIVE_DESKTOP: native browser not foreground")
  report["window"]=int(win);save()
  gui.screenshot(str(out/"foreground-preflight.png"))
  def key(*keys):
   need(user32.GetForegroundWindow()==win,"Native window lost foreground before input")
   for k in keys:gui.hotkey(*k.split("+"))
  def navigate(address):
   pyperclip.copy(address);need(pyperclip.paste()==address,"Exact native clipboard address");key("ctrl+l");time.sleep(.20);key("ctrl+v");time.sleep(.20);key("enter")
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
   if n<8:key("ctrl+"+str(n+1))
   elif n==8:key("ctrl+8","ctrl+pgdn")
   else:key("ctrl+9")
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
     need(user32.GetForegroundWindow()==win,"Native window lost foreground in bare preflight")
     report["bare"].append({"expected":conditions,"actual":state});save();return
    time.sleep(.1)
   raise RuntimeError("NO_NATIVE_VISIBILITY: bare tab OS switches did not reveal one visible/one hidden: "+str(state))
  start=len(Handler.events);navigate(bare+"100");bare_wait({100:"visible"},start)
  start=len(Handler.events);key("ctrl+t");navigate(bare+"101");bare_wait({100:"hidden",101:"visible"},start)
  start=len(Handler.events);key("ctrl+1");bare_wait({100:"visible",101:"hidden"},start)
  start=len(Handler.events);key("ctrl+2");bare_wait({100:"hidden",101:"visible"},start)
  # Match actual visible browser CSS and device backing dimensions via OS
  # window size, not emulated browser viewport.
  user32.ShowWindow(win,9);time.sleep(.6)
  user32.GetWindowRect.argtypes=[wintypes.HWND,ctypes.POINTER(wintypes.RECT)]
  user32.MoveWindow.argtypes=[wintypes.HWND,ctypes.c_int,ctypes.c_int,ctypes.c_int,ctypes.c_int,wintypes.BOOL]
  for _ in range(4):
   row=latest_bare(101);need(row and row.get("viewport"),"Missing actual bare resize receipt")
   cw,ch=row["viewport"];rect=wintypes.RECT();need(user32.GetWindowRect(win,ctypes.byref(rect)),"Native window bounds")
   if (cw,ch)==(900,500):break
   need(user32.MoveWindow(win,12,12,rect.right-rect.left+900-cw,rect.bottom-rect.top+500-ch,True),"Native Windows resize operation")
   if wait_size(101):break
  report["matchedBare"]=wait_size(101)
  report["matchedViewport"]=latest_bare(101);save()
  key("ctrl+w");time.sleep(.3);need(user32.GetForegroundWindow()==win,"Native window lost foreground closing bare tab")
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
   need(p["device"]["reduced"] is False,"Hosted browser still prefers reduced motion")
   v=p["viewport"];size=[v["cssWidth"],v["cssHeight"],v["backingWidth"],v["backingHeight"]]
   need(size==[900,500,900,500],"Candidate native 900x500 actual matched viewport")
   if "observedRealmViewport" not in report:report["observedRealmViewport"]=size;save()
   need(size==report["observedRealmViewport"],"Native realm viewport changed within cohort")
   need(p["projector"]["star-projector"]["allocatedPixels"]==64*62 and p["projector"]["star-projector-glass"]["allocatedPixels"]==104*58 and p["projector"]["star-projector"]["samples"]>0 and p["projector"]["star-projector-glass"]["samples"]>0,"Both exact projector textures and samples resident")
   need(p["dial"]["uploads"]==1 and p["dial"]["atlasPixels"]==512*256 and p["dial"]["targetPixels"]==238*112 and p["dial"]["waveTilePixels"]==112*34 and p["dial"]["samples"]>0,"Exact resident dial atlas and bounded visible target")
   need(p["gear"]["uploads"]==1 and p["gear"]["allocatedPixels"]==828*1116 and p["cabinet"]["uploads"]==1 and p["cabinet"]["allocatedPixels"]==660*704,"Exact resident gear/cabinet atlas inventory")
   need(p["roof"]["uploads"]==1 and p["roof"]["allocatedPixels"]==853*858 and p["roof"]["samples"]>0 and p["roof"]["marks"]==p["roof"]["samples"],"Original roof mark/sample per visible draw; immutable across return")
   need(p["west"]["west-isle-body"]["allocatedPixels"]==92748 and p["west"]["west-isle-body"]["samples"]>0 and p["west"]["west-isle-body"]["uploads"]>=1 and p["west"]["west-isle-flow"]["allocatedPixels"]==17*125,"Original west body/flow bounded and restored across return")
   need(p["ivy"]["uploads"]==1 and p["ivy"]["allocatedPixels"]==564*1032 and p["ivy"]["samples"]>0,"Exact immutable original ivy atlas resident across return")
   need(p["glass"]["resident"] is True and p["glass"]["immutableUploads"]==2 and p["glass"]["allocatedPixels"]==3339726 and p["glass"]["alphaAllocatedBytes"]==3212352 and p["glass"]["immutableRgbaBytes"]==509496 and p["glass"]["uploads"]==0 and p["glass"]["bytes"]==0,"Exact resident glass memory/zero dynamic transfers across warm tab leases")
   need(p["sakura"]["sakura-body"]["allocatedPixels"]==73499 and p["sakura"]["sakura-body"]["mipPixels"]==18323 and p["sakura"]["sakura-body"]["uploads"]==1 and p["sakura"]["sakura-body"]["samples"]>0 and p["sakura"]["sakura-flow"]["allocatedPixels"]==20*87,"Immutable original island body mip retained across warm visible leases and bounded flow")
   need(p.get("cohortKey")==BASE+"-"+TREE+"-2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630" and p.get("cohortError") is None,"Exact bounded non-null cohort and no diagnostic error")
   need(p["device"]["visibility"]=="visible" and p["cohort"]["hidden"] is False and p["authority"]["status"]=="ready","Actual visible ready")
   need(user32.GetForegroundWindow()==win,"Actual window lost focus")
   return p
  def move_click(n,q,point):
   p=verify(q);start=len(Handler.events)
   # Real mouse in browser content, giving exact chrome/content coordinate offset.
   gui.moveTo(420,450);gui.moveTo(450,470)
   witness=wait_event(n,"pointer",0,25,epoch=q["epoch"]);offset=witness["offset"]
   v=p["viewport"];sx,sy,ox,oy=v["projection"]
   x=round(offset[0]+(ox+sx*point[0])*v["cssWidth"]/v["backingWidth"])
   y=round(offset[1]+(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"])
   start=len(Handler.events);gui.moveTo(x,y);time.sleep(.25);gui.mouseDown();time.sleep(.10);gui.mouseUp()
   receipt=wait_event(n,"ingress",start,25,epoch=q["epoch"]);verify(receipt);report.setdefault("clickDiagnostics",[]).append({"ordinal":n,"world":point,"targetScreen":[x,y],"receipt":receipt});save()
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
  for n in range(10):
   start=len(Handler.events)
   if n:key("ctrl+t")
   nav(n);q=wait_event(n,"ready",start);p=verify(q)
   need(p["portal"]["residentMaskUploads"]==1 and p["portal"]["residentPrograms"]==5 and p["portal"]["residentTargetAllocations"]==1 and p["threshold"]["uploads"]==2 and not p["threshold"]["active"],"Initial immutable portal and threshold inventory")
   need(p["cohort"]["tabId"] not in {x["profile"]["cohort"]["tabId"] for x in report["loaded"]},"Duplicate tab")
   offset,action=move_click(n,q,[761,595]);report["loaded"].append({"ordinal":n,"profile":p,"action":action["profile"]["actions"],"offset":offset});save()
   if n==0 and not p["device"]["reduced"]:
    po,pa=move_click(n,q,[739,263]);need(pa["profile"]["actions"]["hitActions"]>action["profile"]["actions"]["hitActions"],"Second real trusted original projector shortcut accepted before parking")
    report["projectorAction"]={"point":[739,263],"profile":pa["profile"]};save()
  export(q,offset,"all-loaded-native")
  for n in [0,1,2,3,4,5,6,7,8,9,0]:
   start=len(Handler.events);select(n);q=wait_event(n,"ready",start);p=verify(q);prior=report["loaded"][n]["profile"]
   report["visits"].append({"ordinal":n,"profile":p});save();need(p["cohort"]["tabId"]==prior["cohort"]["tabId"] and p["boot"]==prior["boot"] and p["recovery"]==prior["recovery"],"Cold recovery")
   needle=p["portal"];need(needle["residentMaskUploads"]==1 and needle["residentPrograms"]==5 and needle["residentTargetAllocations"]==p["cohort"]["returns"]+1 and needle["residentTargetParks"]==p["cohort"]["returns"] and needle["residentTransientBytes"]==212232,"Warm portal target-only recreation")
   ret=p["cohort"]["lastReturn"];need(ret and ret["warm"] and ret["zeroObservedWork"],"Actual warm zero-work return not proven:"+str(ret))
   need(p["threshold"]["uploads"]==2 and not p["threshold"]["active"] and p["threshold"]["residentProjected"]==0,"Threshold immutable sheet/transient return while idle")
   trace=p["warmTrace"];need(trace and trace["kind"]=="same-key-warm" and trace["completion"]=="accepted" and not trace["invalid"] and not trace["dropped"],trace)
   marks=trace["marks"];names=[m[0] for m in marks];times=[m[1] for m in marks]
   required=["visibility","puppy-start","puppy-end","desired-start","desired-end","view-classified","view-plan-start","view-plan-end","tail-queued","tail-enter","drain-start","drain-end","source-plan","port-begin-start","port-begin-end","present-start","layout-start","layout-end","compose-start","compose-end","gpu-submit-start","actor-prepare-start","actor-prepare-end","portal-prepare-start","portal-prepare-end","world-paint-start","world-paint-end","gpu-submit-end","ui-after-submit","ui-resume-start","ui-resume-end","interactive-ready"]
   need(all(x in names for x in required) and names[0]=="visibility" and names[-1]=="interactive-ready" and times==sorted(times) and trace["totalMs"]==times[-1] and len(marks)<=64 and p["traceSize"]<12000 and trace["sourcePrepare"] is False and trace["bootSeed"] is False,trace)
   detail=trace["actorMarks"];dn=[x[0] for x in detail];dt=[x[1] for x in detail]
   requiredDetail=["target-owner-start","target-owner-end","transaction-start","screen-plan-start","screen-plan-end","gesture-plan-start","gesture-plan-end","puppy-plan-start","puppy-plan-end","guard-before-start","guard-before-end","screen-write-start","screen-alloc-start","screen-alloc-end","monitor-paint-start","monitor-paint-end","crt-paint-start","crt-paint-end","guard-transfer-start","guard-transfer-end","monitor-upload-start","monitor-unpack-query-start","monitor-unpack-query-end","monitor-upload-end","crt-upload-start","crt-upload-end","screen-write-end","gesture-write-start","gesture-write-end","puppy-write-start","puppy-write-end","guard-after-start","guard-after-end","ready-start","ready-end","transaction-end","projected-owner-start","projected-owner-end"]
   need(not trace["actorDropped"] and len(detail)<=64 and dt==sorted(dt) and all(x in dn for x in requiredDetail) and dt[0]>=times[names.index("actor-prepare-start")] and dt[-1]<=times[names.index("actor-prepare-end")],trace)
   need(abs(ret["delayMs"]-trace["totalMs"])<30,{"cohort":ret,"trace":trace})
   prev=[v["profile"]["warmTrace"]["sequence"] for v in report["visits"][:-1] if v["ordinal"]==n];need(not prev or trace["sequence"]>max(prev),"stale native trace")
   print("ACTUAL RETURN PHASES",n,ret["delayMs"],json.dumps(trace),flush=True)
   offset,action=move_click(n,q,[761,595]);report["visits"][-1]["action"]=action["profile"]["actions"];save()
  c=export(q,offset,"all-warm-returned");need(c["observedWarmReturns"]==10,"All actual tabs warm returns")
  for v in report["loaded"]+report["visits"]:
   r=v["profile"]["registry"];need(r["retainedBitmaps"]==6,"Retained original bitmap ownership")
   b=r["binaryTransport"];need(b["reads"]==4 and b["encodedBytes"]==58843 and b["rawBytes"]==1007116,"Exact verified binary source")
   d=r.get("parallelDecode")
   need(not d,"Common serial registry both revisions")
   p=v["profile"];need(p["preflightRejected"]==0 and ("preflight-batch-fetch" in p["preflightMarks"] and "preflight-batch-decode" in p["preflightMarks"]),"Exact selected visible preflight boundary")
  report["pass"]=True
 except Exception as e:
  report["failure"]=str(e);report["trace"]=traceback.format_exc()
  if "gui" in locals():
   try:gui.screenshot(str(out/"failure.png"))
   except Exception:pass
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
