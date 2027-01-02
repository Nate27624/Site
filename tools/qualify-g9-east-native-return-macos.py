"""Genuine native macOS desktop browser lifecycle with no connected CDP/Playwright page.
Only actual native keyboard/mouse input and test-only visible receipt logging.
No synthetic visibility, no production change, no physical FPS claim."""
import functools,hashlib,http.server,json,pathlib,sys,threading,time,traceback,tempfile,subprocess,urllib.parse,os,statistics,math
from playwright.sync_api import sync_playwright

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
 out.mkdir();report={"bare":[],"scope":"native macOS UI, no CDP; software browser lifecycle only","build":BASE,"tree":TREE,"loaded":[],"visits":[],"exports":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 for arm in ("base","patch"):
  html=root/arm/"test/east-perf.html";s=html.read_text();html.write_text(s+BRIDGE)
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 url=f"http://127.0.0.1:{srv.server_port}"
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
  def nav(n):navigate(url+"/"+ARMS[n]+"/test/east-perf.html?softwareCorrectness=1&profile=1&nativeTab="+str(n))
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
   p=q["profile"];arm=ARMS[q["ordinal"]];build,tree=(BASE,TREE) if arm=="base" else (PATCH,PATCH_TREE)
   need(p["source"]["buildCommit"]==build and p["source"]["buildTree"]==tree and p["device"]["correctness"] is True,"Exact independently staged build")
   reduced=p["device"]["reduced"]
   if "nativeReduced" not in report:report["nativeReduced"]=reduced;save()
   need(reduced==report["nativeReduced"],"Actual OS motion preference changed during matched run")
   v=p["viewport"];size=[v["cssWidth"],v["cssHeight"],v["backingWidth"],v["backingHeight"]]
   need(size==[900,500,900,500],"Exact genuine native CSS/backing 900x500")
   need(p.get("cohortKey")==build+"-"+tree+"-2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630" and p.get("cohortError") is None,"Exact local cohort key")
   need(p["device"]["visibility"]=="visible" and p["cohort"]["hidden"] is False and p["authority"]["status"]=="ready","Actual visible ready")
   need(p["binary"]["reads"]==4 and p["glass"]["immutableUploads"]==2 and p["roof"]["uploads"]==1 and p["ivy"]["uploads"]==1 and p["dial"]["uploads"]==1 and p["gear"]["uploads"]==1 and p["cabinet"]["uploads"]==1,"Existing immutable full77 owners retained")
   if arm=="patch":need(p["east"]["uploads"]==2 and p["east"]["guards"]==1 and p["east"]["allocatedPixels"]==59650 and p["east"]["mipPixels"]==1773 and p["east"]["sourcePixels"]==48476 and p["east"]["targetPixels"]==9401 and p["east"]["samples"]>0 and p["zeroAlpha"]["selected"] and p["zeroAlpha"]["skippedRows"]>0,"Original east source and target resident, no reupload")
   else:need(p["east"] is None and p["zeroAlpha"] is None,"Exact baseline excludes east")
   need(focused(),"Actual browser lost focus")
   return p
  for pair in range(2):
   if pair:
    select(1);key("command+w");time.sleep(.3);select(0)
   for index,n in enumerate([pair*2,pair*2+1]):
    start=len(Handler.events)
    if index:key("command+t")
    nav(n);q=wait_event(n,"ready",start);p=verify(q);need(p["cohort"]["returns"]==0,"Unexpected cold return count")
    report["loaded"].append({"ordinal":n,"arm":ARMS[n],"profile":p});save()
   for cycle in range(3):
    for index in (0,1):
     n=pair*2+index;time.sleep(1.0);start=len(Handler.events);select(index);q=wait_event(n,"ready",start);p=verify(q);prior=report["loaded"][n]["profile"]
     ret=p["cohort"]["lastReturn"];need(p["cohort"]["tabId"]==prior["cohort"]["tabId"] and p["boot"]==prior["boot"] and p["recovery"]==prior["recovery"],"Original native tab identity, no cold reboot or context rebuild")
     need(ret and ret["warm"] and ret["zeroObservedWork"] and p["cohort"]["returns"]==cycle+1,"Actual warm/park zero-work return not proven:"+str(ret))
     delay=ret["delayMs"];need(isinstance(delay,(int,float)) and math.isfinite(delay) and delay>0,"Finite actual warm return time")
     needle=p["portal"];need(needle["residentMaskUploads"]==1 and needle["residentPrograms"]==5 and needle["residentTargetAllocations"]==p["cohort"]["returns"]+1 and needle["residentTargetParks"]==p["cohort"]["returns"],"Original unchanged portal park/recreate semantics")
     need(p["threshold"]["uploads"]==2 and not p["threshold"]["active"],"Original threshold source retained")
     row={"ordinal":n,"arm":ARMS[n],"pair":pair,"cycle":cycle,"delayMs":delay,"profile":p};report["visits"].append(row);print("ACTUAL_RETURN",json.dumps({"arm":ARMS[n],"pair":pair,"cycle":cycle,"delayMs":delay,"source":p["east"]}),flush=True);save()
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
