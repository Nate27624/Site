"""Genuine native Windows Win32 desktop browser lifecycle with no connected CDP/Playwright page.
Only actual native keyboard/mouse input and test-only visible receipt logging.
No synthetic visibility, no production change, no physical FPS claim."""
import functools,hashlib,http.server,json,pathlib,sys,threading,time,traceback,tempfile,subprocess,urllib.parse,os
from playwright.sync_api import sync_playwright
import ctypes
from ctypes import wintypes
P=pathlib.Path
BASE="448e341b624381680ef2800ae090a2d57b1b96b8"
TREE="d9c15ce7478b0f6673b58177936ddb63ae335011"
BRIDGE="<script>\n(()=>{\n const original=window.createImageBitmap.bind(window),close=ImageBitmap.prototype.close,owned=new WeakMap();let generation=0,current=null,heldOnce=false,registry=false;\n function send(event,row,extra={}){fetch(\"/__native_bridge\",{method:\"POST\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({ordinal:102,kind:\"decode\",event,audit:row?{...row}:null,visible:document.visibilityState,ready:window.__NATIVE_READY===true,...extra}),keepalive:true}).catch(()=>{});}\n function drain(row){if(row.hidden&&row.active===0&&row.open===0&&!row.drained){row.drained=true;send(\"drained\",row);}}\n window.__parallelDecodeObserverStart=()=>{registry=true;current={generation:++generation,starts:0,lateStarts:0,active:0,open:0,max:0,hidden:false,drained:false};send(\"begin\",current);};\n ImageBitmap.prototype.close=function(){const row=owned.get(this);if(row){owned.delete(this);row.open--;drain(row);}return close.call(this);};\n window.createImageBitmap=async(...args)=>{if(!registry||!current)return original(...args);const row=current;row.starts++;if(document.hidden||row.hidden)row.lateStarts++;row.active++;row.max=Math.max(row.max,row.active);\n  try{const im=await original(...args);owned.set(im,row);row.open++;\n   if(!heldOnce){heldOnce=true;send(\"held\",row);const r=await fetch(\"/__decode_release\",{cache:\"no-store\"});if(!r.ok){im.close();throw Error(\"Test barrier timeout\");}}\n   return im;\n  }finally{row.active--;queueMicrotask(()=>drain(row));}\n };\n document.addEventListener(\"visibilitychange\",()=>{if(current){if(document.hidden){current.hidden=true;send(\"hidden\",current);drain(current);}else send(\"visible\",current);}});\n const timer=setInterval(()=>{if(document.hidden||window.__NATIVE_READY!==true)return;const q=window.__nativeWorldProfile?.();if(!q?.sourceCounters?.assetRegistry?.parallelDecode)return;registry=false;send(\"ready\",current,{source:q.sourceSeal,decode:q.sourceCounters.assetRegistry.parallelDecode,status:q.authority.status,blocked:q.authority.blocked,inputLocked:q.authority.inputLocked});clearInterval(timer);},200);\n})();\n</script>"
def need(ok,msg):
 if not ok:raise AssertionError(msg)
class Handler(http.server.SimpleHTTPRequestHandler):
 events=[];lock=threading.Lock();release=threading.Event()
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path=="/__decode_release":
   if not self.release.wait(45):self.send_error(408);return
   self.send_response(204);self.end_headers();return
  super().do_GET()
 def do_POST(self):
  if self.path!="/__native_bridge":self.send_error(404);return
  try:
   q=json.loads(self.rfile.read(int(self.headers["Content-Length"])))
   assert (0<=q["ordinal"]<=9 and q["kind"] in ("ready","pointer","action","error","ingress")) or (q["ordinal"] in (100,101) and q["kind"]=="bare") or (q["ordinal"]==102 and q["kind"]=="decode")
   with self.lock:self.events.append(q)
   self.send_response(204);self.end_headers()
  except Exception:self.send_error(400)
def main(root,out):
 out.mkdir();report={"bare":[],"scope":"native Windows Win32 UI, no CDP; software browser lifecycle only","build":BASE,"tree":TREE,"loaded":[],"visits":[],"exports":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 html=root/"parallel/test/decode-normal.html";s=html.read_text();html.write_text(s+BRIDGE)
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 url=f"http://127.0.0.1:{srv.server_port}/parallel/test/decode-normal.html?softwareCorrectness=1&profile=1&parallelDecode=1&nativeTab="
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
  def nav(n):navigate(url+str(n))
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
  # Tab 2 navigates to the actual product while Tab 1 stays a plain page.
  def decode_wait(event,start=0,timeout=60):
   until=time.monotonic()+timeout
   while time.monotonic()<until:
    with Handler.lock:rows=Handler.events[start:].copy()
    hits=[r for r in rows if r.get("ordinal")==102 and r.get("kind")=="decode" and r.get("event")==event]
    if hits:return hits[-1]
    time.sleep(.1)
   raise RuntimeError("Missing real decode event "+event)
  start=len(Handler.events);navigate(url+"102");hold=decode_wait("held",start)
  need(hold["visible"]=="visible" and hold["audit"]["active"]>0 and not hold["ready"],"Actual in-flight first registry bitmap while foreground")
  key("ctrl+1");hidden=decode_wait("hidden",start)
  need(hidden["visible"]=="hidden" and hidden["audit"]["active"]>0 and not hidden["ready"],"Genuine OS-tab hide during original pending decoder")
  Handler.release.set();drain=decode_wait("drained",start,60)
  need(drain["visible"]=="hidden" and drain["audit"]["open"]==0 and drain["audit"]["active"]==0 and drain["audit"]["lateStarts"]==0 and not drain["ready"],"No decoder after native hide; every pending/prepared bitmap closed before ready")
  report["hiddenAudit"]={"hold":hold,"hidden":hidden,"drain":drain};save()
  key("ctrl+2");done=decode_wait("ready",start,120)
  need(done["visible"]=="visible" and done["source"]["buildCommit"]==BASE and done["source"]["buildTree"]==TREE and done["decode"]["maxInFlight"]<=3 and done["decode"]["orderedAdoptions"]==done["decode"]["completed"] and done["decode"]["prepareLivePixels"]==0 and done["status"]=="ready" and not done["blocked"] and not done["inputLocked"],"Actual visible recovery with fresh accepted parallel decode")
  need(done["audit"]["generation"]>hold["audit"]["generation"],"Fresh generation after canceled hidden startup")
  report["recovered"]=done;report["pass"]=True;save()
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
