"""Genuine native Windows Win32 desktop browser lifecycle with no connected CDP/Playwright page.
Only actual native keyboard/mouse input and test-only visible receipt logging.
No synthetic visibility, no production change, no physical FPS claim."""
import functools,hashlib,http.server,json,pathlib,sys,threading,time,traceback,tempfile,subprocess,urllib.parse,os,statistics,math
from playwright.sync_api import sync_playwright
import ctypes
from ctypes import wintypes
P=pathlib.Path
BASE="27640ac3cdb54f716be814176faacb468944d128"
TREE="1980850a4d04fdab654d94080635dab3a8955728"
PATCH="98a7e9939f5ca49e28f8a6f3765764abd81b6514"
PATCH_TREE="438f20f67a468c9e64983b831a4e60f3fad44eb9"
ARMS={0:"base",1:"patch",2:"patch",3:"base"}
BRIDGE="<script>\n(()=>{const ordinal=Number(new URLSearchParams(location.search).get(\"nativeTab\"));if(!Number.isInteger(ordinal)||ordinal<0||ordinal>9)return;\n let epoch=0,timer=null,offsetSent=false;\n const send=(kind,body)=>fetch(\"/__native_bridge\",{method:\"POST\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({ordinal,epoch,kind,...body}),keepalive:true}).catch(()=>{});\n function snapshot(){\n  const q=window.__nativeWorldProfile?.();if(!q)return null;\n  const button=document.querySelector('button[aria-label=\"Download native world performance profile JSON\"]'),b=button?.getBoundingClientRect();\n  return {east:q.sourceCounters.eastIsleRaster??null,zeroAlpha:q.sourceCounters.zeroAlphaEastBase??null,binary:q.sourceCounters.assetRegistry?.binaryTransport,glass:q.sourceCounters.glassSource,west:q.sourceCounters.westIsleRaster,roof:q.sourceCounters.observatoryRoofMotion,ivy:q.sourceCounters.ivyCels,dial:q.sourceCounters.starDialRaster,sakura:q.sourceCounters.sakuraRaster,gear:q.sourceCounters.gearCels,cabinet:q.sourceCounters.cabinetCels,projector:q.sourceCounters.starProjectorRaster,portal:q.sourceCounters.privatePortalOpening,threshold:q.sourceCounters.privatePortalThreshold,source:q.sourceSeal,device:{visibility:q.device.visibility,correctness:q.device.gpuWitness?.correctnessOnly},authority:q.authority,cohortKey:q.tabCohort?.buildKey,cohortError:q.tabCohortError,cohort:q.tabCohort?.local,viewport:q.viewport,frames:q.sourceCounters.frames,boot:q.sourceCounters.bootCount,recovery:q.sourceCounters.recoveryCount,actions:q.actions,button:b?{x:b.x+b.width/2,y:b.y+b.height/2}:null};\n }\n function poll(n,attempt=0){\n  if(document.hidden||epoch!==n)return;\n  const q=snapshot();\n  if(window.__NATIVE_ERROR){send(\"error\",{error:String(window.__NATIVE_ERROR)});return;}\n  if(window.__NATIVE_READY&&q?.authority.status===\"ready\"&&!q.authority.inputLocked&&!q.authority.blocked&&q.cohort?.phase===\"draw\"&&q.button){send(\"ready\",{profile:q});return;}\n  if(attempt<600)timer=setTimeout(()=>poll(n,attempt+1),150);\n }\n function visibility(){epoch++;offsetSent=false;clearTimeout(timer);if(!document.hidden)timer=setTimeout(()=>poll(epoch),100);}\n document.addEventListener(\"visibilitychange\",visibility);visibility();\n document.addEventListener(\"pointermove\",e=>{if(!e.isTrusted||document.hidden||offsetSent)return;const q=snapshot();if(!q?.button)return;offsetSent=true;send(\"pointer\",{offset:[e.screenX-e.clientX,e.screenY-e.clientY],point:[e.clientX,e.clientY],profile:q});},true);\n document.addEventListener(\"click\",e=>{if(!e.isTrusted||document.hidden||!e.target.closest?.(\"canvas\"))return;const start=snapshot();if(!start)return;const n=epoch;\n   const tick=(i=0)=>{if(document.hidden||epoch!==n)return;const q=snapshot();if(q&&q.actions.hitActions>start.actions.hitActions){send(\"action\",{profile:q});return;}if(i<100)setTimeout(()=>tick(i+1),150);};setTimeout(tick,0);},true);\n})();\n</script>"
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
 events=[];lock=threading.Lock()
 def log_message(self,*args):pass
 def do_POST(self):
  if self.path!="/__native_bridge":self.send_error(404);return
  try:
   q=json.loads(self.rfile.read(int(self.headers["Content-Length"])))
   assert (0<=q["ordinal"]<=9 and q["kind"] in ("ready","pointer","action","error","ingress")) or (q["ordinal"] in (100,101) and q["kind"]=="bare")
   with self.lock:self.events.append(q)
   self.send_response(204);self.end_headers()
  except Exception:self.send_error(400)
def main(root,out):
 out.mkdir();report={"bare":[],"scope":"native Windows Win32 UI, no CDP; software browser lifecycle only","build":BASE,"tree":TREE,"loaded":[],"visits":[],"exports":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 for arm in ("base","patch"):
  html=root/arm/"test/east-perf.html";s=html.read_text();html.write_text(s+BRIDGE)
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 url=f"http://127.0.0.1:{srv.server_port}"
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
   pyperclip.copy(address);key("ctrl+l","ctrl+v","enter")
  def nav(n):navigate(url+"/"+ARMS[n]+"/test/east-perf.html?softwareCorrectness=1&profile=1&nativeTab="+str(n))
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
   p=q["profile"];arm=ARMS[q["ordinal"]];build,tree=(BASE,TREE) if arm=="base" else (PATCH,PATCH_TREE)
   need(p["source"]["buildCommit"]==build and p["source"]["buildTree"]==tree and p["device"]["correctness"] is True,"Exact independently staged build")
   reduced=p["device"]["reduced"]
   need(reduced is False,"Native Windows ordinary-motion context")
   if "nativeReduced" not in report:report["nativeReduced"]=reduced;save()
   need(reduced==report["nativeReduced"],"Actual OS motion preference changed during matched run")
   v=p["viewport"];size=[v["cssWidth"],v["cssHeight"],v["backingWidth"],v["backingHeight"]]
   need(size==[900,500,900,500],"Exact genuine native CSS/backing 900x500")
   need(p.get("cohortKey")==build+"-"+tree+"-2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630" and p.get("cohortError") is None,"Exact local cohort key")
   need(p["device"]["visibility"]=="visible" and p["cohort"]["hidden"] is False and p["authority"]["status"]=="ready","Actual visible ready")
   need(p["binary"]["reads"]==4 and p["glass"]["immutableUploads"]==2 and p["roof"]["uploads"]==1 and p["ivy"]["uploads"]==1 and p["dial"]["uploads"]==1 and p["gear"]["uploads"]==1 and p["cabinet"]["uploads"]==1,"Existing immutable full77 owners retained")
   if arm=="patch":need(p["east"]["uploads"]==2 and p["east"]["guards"]==1 and p["east"]["allocatedPixels"]==59650 and p["east"]["mipPixels"]==1773 and p["east"]["sourcePixels"]==48476 and p["east"]["targetPixels"]==9401 and p["east"]["samples"]>0 and p["zeroAlpha"]["selected"] and p["zeroAlpha"]["skippedRows"]>0,"Original east source and target resident, no reupload")
   else:need(p["east"] is None and p["zeroAlpha"] is None,"Exact baseline excludes east")
   need(user32.GetForegroundWindow()==win,"Actual browser lost focus")
   return p
  # All four real tabs stay loaded throughout; no close/renavigation between
  # matched arms. Load order base,east,east,base provides symmetric positions.
  for n in range(4):
   start=len(Handler.events)
   if n:key("ctrl+t")
   nav(n);q=wait_event(n,"ready",start);p=verify(q);need(p["cohort"]["returns"]==0,"Unexpected cold return count")
   report["loaded"].append({"ordinal":n,"arm":ARMS[n],"profile":p});save()
  for cycle in range(3):
   for n in (0,1,2,3):
    time.sleep(1.0);start=len(Handler.events);select(n);q=wait_event(n,"ready",start);p=verify(q);prior=report["loaded"][n]["profile"]
    ret=p["cohort"]["lastReturn"];need(p["cohort"]["tabId"]==prior["cohort"]["tabId"] and p["boot"]==prior["boot"] and p["recovery"]==prior["recovery"],"Original native tab identity, no cold reboot or context rebuild")
    need(ret and ret["warm"] and ret["zeroObservedWork"] and p["cohort"]["returns"]==cycle+1,"Actual warm/park zero-work return not proven:"+str(ret))
    delay=ret["delayMs"];need(isinstance(delay,(int,float)) and math.isfinite(delay) and delay>0,"Finite actual warm return time")
    needle=p["portal"];need(needle["residentMaskUploads"]==1 and needle["residentPrograms"]==5 and needle["residentTargetAllocations"]==p["cohort"]["returns"]+1 and needle["residentTargetParks"]==p["cohort"]["returns"],"Original unchanged portal park/recreate semantics")
    need(p["threshold"]["uploads"]==2 and not p["threshold"]["active"],"Original threshold source retained")
    row={"ordinal":n,"arm":ARMS[n],"pair":n//2,"cycle":cycle,"delayMs":delay,"profile":p};report["visits"].append(row);print("ACTUAL_RETURN",json.dumps({"arm":ARMS[n],"pair":n//2,"cycle":cycle,"delayMs":delay,"source":p["east"]}),flush=True);save()
  arrays={arm:[r["delayMs"] for r in report["visits"] if r["arm"]==arm] for arm in ("base","patch")};need(all(len(a)==6 for a in arrays.values()),"Exact six native returns per arm")
  report["matchedWarm"]={arm:{"p50":statistics.median(a),"p95":sorted(a)[math.ceil(.95*len(a))-1],"delays":a} for arm,a in arrays.items()}
  b,z=report["matchedWarm"]["base"],report["matchedWarm"]["patch"];report["matchedWarm"]["ratio"]={"p50":z["p50"]/b["p50"],"p95":z["p95"]/b["p95"]}
  report["pass"]=True;report["hold"]=report["matchedWarm"]["ratio"]["p95"]>1.1;save();print("NATIVE_MATCHED_RETURN",json.dumps({"matchedWarm":report["matchedWarm"],"hold":report["hold"],"nativeReduced":report["nativeReduced"]}),flush=True)

 except Exception as e:
  report["failure"]=str(e);report["trace"]=traceback.format_exc()
  if "gui" in locals():
   try:gui.screenshot(str(out/"failure.png"))
   except Exception:pass
 finally:
  save();(out/"bridge-events.json").write_text(json.dumps(Handler.events,indent=2))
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
