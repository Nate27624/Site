"""Genuine native X11 browser lifecycle with no connected CDP/Playwright page.
Only actual native keyboard/mouse input and test-only visible receipt logging.
No synthetic visibility, no production change, no physical FPS claim."""
import functools,hashlib,http.server,json,pathlib,sys,threading,time,traceback,tempfile,subprocess,urllib.parse,os
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="e948d16eb96b1e65dc2a00a2a2e248c1eb6e2569"
TREE="195c4b25047b2d0cd4be28b93cec24183b2757e5"
BRIDGE="<script>\n(()=>{const ordinal=Number(new URLSearchParams(location.search).get(\"nativeTab\"));if(!Number.isInteger(ordinal)||ordinal<0||ordinal>9)return;\n let epoch=0,timer=null,offsetSent=false;\n const send=(kind,body)=>fetch(\"/__native_bridge\",{method:\"POST\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({ordinal,epoch,kind,...body}),keepalive:true}).catch(()=>{});\n function snapshot(){\n  const q=window.__nativeWorldProfile?.();if(!q)return null;\n  const button=document.querySelector('button[aria-label=\"Download native world performance profile JSON\"]'),b=button?.getBoundingClientRect();\n  return {source:q.sourceSeal,device:{visibility:q.device.visibility,correctness:q.device.gpuWitness?.correctnessOnly},authority:q.authority,cohort:q.tabCohort?.local,viewport:q.viewport,frames:q.sourceCounters.frames,boot:q.sourceCounters.bootCount,recovery:q.sourceCounters.recoveryCount,actions:q.actions,button:b?{x:b.x+b.width/2,y:b.y+b.height/2}:null};\n }\n function poll(n,attempt=0){\n  if(document.hidden||epoch!==n)return;\n  const q=snapshot();\n  if(window.__NATIVE_ERROR){send(\"error\",{error:String(window.__NATIVE_ERROR)});return;}\n  if(window.__NATIVE_READY&&q?.authority.status===\"ready\"&&!q.authority.inputLocked&&!q.authority.blocked&&q.cohort?.phase===\"draw\"&&q.button){send(\"ready\",{profile:q});return;}\n  if(attempt<600)timer=setTimeout(()=>poll(n,attempt+1),150);\n }\n function visibility(){epoch++;offsetSent=false;clearTimeout(timer);if(!document.hidden)timer=setTimeout(()=>poll(epoch),100);}\n document.addEventListener(\"visibilitychange\",visibility);visibility();\n document.addEventListener(\"pointermove\",e=>{if(!e.isTrusted||document.hidden||offsetSent)return;const q=snapshot();if(!q?.button)return;offsetSent=true;send(\"pointer\",{offset:[e.screenX-e.clientX,e.screenY-e.clientY],point:[e.clientX,e.clientY],profile:q});},true);\n document.addEventListener(\"click\",e=>{if(!e.isTrusted||document.hidden||!e.target.closest?.(\"canvas\"))return;const start=snapshot();if(!start)return;const n=epoch;\n   const tick=(i=0)=>{if(document.hidden||epoch!==n)return;const q=snapshot();if(q&&q.actions.hitActions>start.actions.hitActions){send(\"action\",{profile:q});return;}if(i<100)setTimeout(()=>tick(i+1),150);};setTimeout(tick,0);},true);\n})();\n</script>"
def need(ok,msg):
 if not ok:raise AssertionError(msg)
class Handler(http.server.SimpleHTTPRequestHandler):
 events=[];lock=threading.Lock()
 def log_message(self,*args):pass
 def do_POST(self):
  if self.path!="/__native_bridge":self.send_error(404);return
  try:
   q=json.loads(self.rfile.read(int(self.headers["Content-Length"])))
   assert 0<=q["ordinal"]<=9 and q["kind"] in ("ready","pointer","action","error")
   with self.lock:self.events.append(q)
   self.send_response(204);self.end_headers()
  except Exception:self.send_error(400)
def main(root,out):
 out.mkdir();report={"scope":"native X11 UI, no CDP; software browser lifecycle only","build":BASE,"tree":TREE,"loaded":[],"visits":[],"exports":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 html=root/"patch/test/g7-coalesce.html";s=html.read_text();html.write_text(s+BRIDGE)
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 url=f"http://127.0.0.1:{srv.server_port}/patch/test/g7-coalesce.html?softwareCorrectness=1&profile=1&nativeTab="
 proc=None;fd=None;tmp=tempfile.TemporaryDirectory(prefix="realm-native-x11-")
 try:
  profile=P(tmp.name)/"profile";downloads=P(tmp.name)/"downloads";downloads.mkdir();(profile/"Default").mkdir(parents=True)
  (profile/"Default/Preferences").write_text(json.dumps({"download":{"default_directory":str(downloads),"prompt_for_download":False,"directory_upgrade":True},"safebrowsing":{"enabled":True}}))
  with sync_playwright() as pw:exe=pw.chromium.executable_path
  fd=(out/"chrome.log").open("wb")
  proc=subprocess.Popen([exe,"--no-sandbox",f"--user-data-dir={profile}","--no-first-run","--no-default-browser-check","--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=1360,900","about:blank"],stdout=fd,stderr=subprocess.STDOUT)
  def xdo(*args):return subprocess.check_output(["xdotool",*map(str,args)],text=True,stderr=subprocess.STDOUT).strip()
  for i in range(100):
   try:
    wins=xdo("search","--onlyvisible","--class","chromium").splitlines()
    if wins:break
   except subprocess.CalledProcessError:pass
   time.sleep(.2)
  else:raise RuntimeError("No native browser window")
  win=wins[-1];xdo("windowactivate","--sync",win);need(xdo("getwindowfocus")==win,"Native browser not focused")
  report["window"]=win;save()
  def key(*keys):xdo("key","--clearmodifiers",*keys)
  def nav(n):key("ctrl+l");xdo("type","--clearmodifiers","--delay",1,url+str(n));key("Return")
  def select(n):
   if n<8:key("ctrl+"+str(n+1))
   elif n==8:key("ctrl+8");key("ctrl+Next")
   else:key("ctrl+9")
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
   need(p["device"]["visibility"]=="visible" and p["cohort"]["hidden"] is False and p["authority"]["status"]=="ready","Actual visible ready")
   need(xdo("getwindowfocus")==win,"Actual window lost focus")
   return p
  def move_click(n,q,point):
   p=verify(q);start=len(Handler.events)
   # Real mouse in browser content, giving exact chrome/content coordinate offset.
   xdo("mousemove",420,450);xdo("mousemove",450,470)
   witness=wait_event(n,"pointer",0,25,epoch=q["epoch"]);offset=witness["offset"]
   v=p["viewport"];sx,sy,ox,oy=v["projection"]
   x=round(offset[0]+(ox+sx*point[0])*v["cssWidth"]/v["backingWidth"])
   y=round(offset[1]+(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"])
   start=len(Handler.events);xdo("mousemove",x,y);xdo("click",1)
   action=wait_event(n,"action",start,40,epoch=q["epoch"]);verify(action)
   return offset,action
  def export(q,offset,label):
   p=q["profile"];b=p["button"];prior={f.name for f in downloads.glob("*.json")}
   xdo("mousemove",round(offset[0]+b["x"]),round(offset[1]+b["y"]));xdo("click",1)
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
   need(p["cohort"]["tabId"] not in {x["profile"]["cohort"]["tabId"] for x in report["loaded"]},"Duplicate tab")
   offset,action=move_click(n,q,[761,595]);report["loaded"].append({"ordinal":n,"profile":p,"action":action["profile"]["actions"],"offset":offset});save()
  export(q,offset,"all-loaded-native")
  for n in [0,1,2,3,4,5,6,7,8,9,0]:
   start=len(Handler.events);select(n);q=wait_event(n,"ready",start);p=verify(q);prior=report["loaded"][n]["profile"]
   report["visits"].append({"ordinal":n,"profile":p});save();need(p["cohort"]["tabId"]==prior["cohort"]["tabId"] and p["boot"]==prior["boot"] and p["recovery"]==prior["recovery"],"Cold recovery")
   ret=p["cohort"]["lastReturn"];need(ret and ret["warm"] and ret["zeroObservedWork"],"Actual warm zero-work return not proven:"+str(ret))
   offset,action=move_click(n,q,[761,595]);report["visits"][-1]["action"]=action["profile"]["actions"];save()
  c=export(q,offset,"all-warm-returned");need(c["observedWarmReturns"]==10,"All actual tabs warm returns");report["pass"]=True
 except Exception as e:report["failure"]=str(e);report["trace"]=traceback.format_exc()
 finally:
  save();(out/"bridge-events.json").write_text(json.dumps(Handler.events,indent=2))
  if proc is not None and proc.poll() is None:proc.terminate()
  if proc is not None:
   try:proc.wait(timeout=15)
   except subprocess.TimeoutExpired:proc.kill();proc.wait()
  if fd:fd.close()
  tmp.cleanup();srv.shutdown();srv.server_close()
 print(json.dumps({k:report.get(k) for k in ("pass","failure","trace","window")}|{"loaded":len(report["loaded"]),"visits":len(report["visits"]),"exports":[x["label"] for x in report["exports"]]},indent=2))
 if not report["pass"]:raise SystemExit(1)
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
