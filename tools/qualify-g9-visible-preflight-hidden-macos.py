"""Genuine native macOS desktop browser lifecycle with no connected CDP/Playwright page.
Only actual native keyboard/mouse input and test-only visible receipt logging.
No synthetic visibility, no production change, no physical FPS claim."""
import functools,hashlib,http.server,json,pathlib,sys,threading,time,traceback,tempfile,subprocess,urllib.parse,os
from playwright.sync_api import sync_playwright

P=pathlib.Path
BASE="99b2b0cab139beb4ad04adedbffb7f38f95aa5bd"
TREE="d77216bb37a2b069eb95dc088717455207096d2e"
BRIDGE="<script>\n(()=>{\n const mode=new URLSearchParams(location.search).get(\"faultMode\");\n if(![\"fetch\",\"decode\"].includes(mode))return;\n const origFetch=window.fetch.bind(window),original=window.createImageBitmap.bind(window),close=ImageBitmap.prototype.close,owned=new WeakMap();let generation=0,current=null,heldOnce=false,observing=false;\n function send(event,row,extra={}){origFetch(\"/__native_bridge\",{method:\"POST\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({ordinal:102,kind:\"decode\",event,mode,audit:row?{...row}:null,visible:document.visibilityState,ready:window.__NATIVE_READY===true,...extra}),keepalive:true}).catch(()=>{});}\n function drain(row){if(row.hidden&&row.finished&&!row.ok&&row.active===0&&row.fetchActive===0&&row.open===0&&!row.drained){row.drained=true;send(\"drained\",row);}}\n window.__visiblePreflightObserverStart=()=>{observing=true;current={generation:++generation,starts:0,lateStarts:0,fetchStarts:0,fetchLateStarts:0,fetchActive:0,active:0,open:0,max:0,hidden:false,drained:false,finished:false,ok:false};send(\"begin\",current);};\n window.__visiblePreflightObserverFinish=ok=>{if(!current)return;current.finished=true;current.ok=ok;observing=false;send(\"finished\",current);drain(current);};\n ImageBitmap.prototype.close=function(){const row=owned.get(this);if(row){owned.delete(this);row.open--;drain(row);}return close.call(this);};\n window.fetch=async(...args)=>{if(!observing||!current)return origFetch(...args);const row=current,url=new URL(typeof args[0]===\"string\"?args[0]:args[0].url??String(args[0]),location.href);if(!url.pathname.startsWith(\"/parallel/\"))return origFetch(...args);\n  row.fetchStarts++;if(document.hidden||row.hidden)row.fetchLateStarts++;row.fetchActive++;\n  try{const pending=origFetch(...args);if(mode===\"fetch\"&&!heldOnce&&url.pathname.endsWith(\"/test/world.json\")){heldOnce=true;send(\"held\",row);}return await pending;}\n  finally{row.fetchActive--;queueMicrotask(()=>drain(row));}\n };\n window.createImageBitmap=async(...args)=>{if(!observing||!current)return original(...args);const row=current;row.starts++;if(document.hidden||row.hidden)row.lateStarts++;row.active++;row.max=Math.max(row.max,row.active);\n  try{const im=await original(...args);owned.set(im,row);row.open++;\n   if(mode===\"decode\"&&!heldOnce){heldOnce=true;send(\"held\",row);const r=await origFetch(\"/__decode_release\",{cache:\"no-store\"});if(!r.ok){im.close();throw Error(\"Test barrier timeout\");}}\n   return im;\n  }finally{row.active--;queueMicrotask(()=>drain(row));}\n };\n document.addEventListener(\"visibilitychange\",()=>{if(current){if(document.hidden){current.hidden=true;send(\"hidden\",current);drain(current);}else send(\"visible\",current);}});\n const timer=setInterval(()=>{if(document.hidden||window.__NATIVE_READY!==true)return;const q=window.__nativeWorldProfile?.();if(!q?.sourceCounters?.assetRegistry?.parallelDecode)return;send(\"ready\",current,{source:q.sourceSeal,decode:q.sourceCounters.assetRegistry.parallelDecode,binary:q.sourceCounters.assetRegistry.binaryTransport,boot:q.entryBoot,status:q.authority.status,blocked:q.authority.blocked,inputLocked:q.authority.inputLocked});clearInterval(timer);},200);\n})();\n</script>"
def need(ok,msg):
 if not ok:raise AssertionError(msg)
class Handler(http.server.SimpleHTTPRequestHandler):
 events=[];lock=threading.Lock();release=threading.Event();mode=None;request_hold=threading.Event()
 def log_message(self,*args):pass
 def do_GET(self):
  if self.mode=='fetch' and self.path.split('?')[0]=='/parallel/test/world.json' and not self.request_hold.is_set():
   self.request_hold.set()
   if not self.release.wait(45):self.send_error(408);return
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
 out.mkdir();report={"bare":[],"scope":"native macOS UI, no CDP; software browser lifecycle only","build":BASE,"tree":TREE,"loaded":[],"visits":[],"exports":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 html=root/"parallel/test/decode-normal.html";s=html.read_text();html.write_text(s+BRIDGE)
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 url=f"http://127.0.0.1:{srv.server_port}/parallel/test/decode-normal.html?softwareCorrectness=1&profile=1&parallelPreflight=1&nativeTab="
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
   pyperclip.copy(address);key("command+l","command+v","enter")
  def nav(n):navigate(url+str(n))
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
  # Tab 2 navigates to the actual product while Tab 1 stays a plain page.
  def decode_wait(event,start=0,timeout=60):
   until=time.monotonic()+timeout
   while time.monotonic()<until:
    with Handler.lock:rows=Handler.events[start:].copy()
    hits=[r for r in rows if r.get("ordinal")==102 and r.get("kind")=="decode" and r.get("event")==event]
    if hits:return hits[-1]
    time.sleep(.1)
   raise RuntimeError("Missing real decode event "+event)
  cases=[]
  for mode in ("decode",):
   Handler.mode=mode;Handler.release.clear();Handler.request_hold.clear()
   start=len(Handler.events);navigate(url+"102&faultMode="+mode);hold=decode_wait("held",start)
   need(hold["mode"]==mode and hold["visible"]=="visible" and not hold["ready"] and (hold["audit"]["fetchActive"]>0 if mode=="fetch" else hold["audit"]["active"]>0),"Actual pending visible "+mode)
   if mode=="fetch":need(Handler.request_hold.wait(8),"Actual HTTP server received and held first canonical map")
   key("command+1");hidden=decode_wait("hidden",start)
   need(hidden["visible"]=="hidden" and not hidden["ready"],"Genuine OS-tab hide during preflight "+mode)
   Handler.release.set();drain=decode_wait("drained",start,60)
   need(drain["visible"]=="hidden" and not drain["ready"] and drain["audit"]["open"]==0 and drain["audit"]["active"]==0 and drain["audit"]["fetchActive"]==0 and drain["audit"]["lateStarts"]==0 and drain["audit"]["fetchLateStarts"]==0,"All pending/prepared resources retired, no starts after real hide")
   if mode=="fetch":need(drain["audit"]["starts"]==0,"No decoded bitmap before complete verified byte inventory")
   key("command+2");done=decode_wait("ready",start,120)
   need(done["visible"]=="visible" and done["source"]["buildCommit"]==BASE and done["source"]["buildTree"]==TREE and done["decode"]["maxInFlight"]==3 and done["decode"]["orderedAdoptions"]==done["decode"]["completed"] and done["decode"]["prepareLivePixels"]==0 and done["status"]=="ready" and not done["blocked"] and not done["inputLocked"],"Actual visible recovery with fresh accepted scope")
   need(done["audit"]["generation"]>hold["audit"]["generation"] and done["audit"]["ok"] and done["binary"]["reads"]==4 and done["boot"]["rejectedMarks"]==0,"Fresh successful preflight generation and prior packed source pins")
   cases.append({"mode":mode,"hold":hold,"hidden":hidden,"drain":drain,"recovered":done});report["cases"]=cases;save()
  report["pass"]=len(cases)==1;save()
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
 print("CASE_SUMMARY",json.dumps([{"mode":x["mode"],"hold":x["hold"]["audit"],"hidden":x["hidden"]["audit"],"drain":x["drain"]["audit"],"fresh":x["recovered"]["audit"],"ready":x["recovered"]["ready"]} for x in report.get("cases",[])]))
 print(json.dumps({k:report.get(k) for k in ("pass","failure","trace","window")}|{"loaded":len(report["loaded"]),"visits":len(report["visits"]),"exports":[x["label"] for x in report["exports"]]},indent=2))
 if not report["pass"]:raise SystemExit(1)
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
