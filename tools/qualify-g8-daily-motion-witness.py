"""G8 normal loopback diagnostic: long-held Daily Dive close and next portal.
No render-stage instrumentation. Reuse immutable matched exact G8/base and correctness candidate; witness actual trusted pointer receipt and geometry."""
import functools,http.server,json,pathlib,sys,threading,traceback,time
from playwright.sync_api import sync_playwright, TimeoutError
P=pathlib.Path
BASE="e948d16eb96b1e65dc2a00a2a2e248c1eb6e2569"
CAND="842460ef07bf7b2e726577674083168f30ea0f89"
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def main(root,out):
 out.mkdir();report={"scope":"exact combined G8 hosted software witness, real trusted input and wall clock; no physical hardware performance claim","cases":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"]
  return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def frames(p,n):
  f=prof(p)["sourceCounters"]["frames"]
  p.wait_for_function("(n)=>__nativeWorldProfile().sourceCounters.frames>=n",arg=f+n,timeout=100000,polling=200)
 def state(p):
  return p.evaluate("""()=>{const d=document.querySelector('#daily-deep-dive').shadowRoot,q=__nativeWorldProfile(),m=d.querySelector('dialog'),a=d.activeElement;return {open:m.open,settled:m.classList.contains('settled'),classes:m.className,docFocus:document.hasFocus(),active:a?.tagName??null,events:window.__dailyDiagnosticEvents??[],authority:q.authority,actions:q.actions,eventProfile:q.eventProfile,sourceCounters:{frames:q.sourceCounters.frames},error:window.__NATIVE_ERROR??null}}""")
 def hover_genuine(p,box,row,key):
  # Actual browser protocol mouse moves, not synthetic event dispatch. Start
  # committed outside, then two small distinct moves inside the true trigger.
  before=state(p)["events"];p.mouse.move(*world(p,(650,540)));frames(p,2)
  x=box["x"]+box["width"]/2;y=box["y"]+box["height"]/2
  points=[(x-3,y),(x+3,y),(x,y+2)]
  moved=[]
  for pos in points:
   p.mouse.move(*pos);moved.append(pos)
   if p.evaluate("document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open"):break
  row[key]={"requested":moved,"box":box,"events":state(p)["events"][len(before):]}
 def observed(p,expr,timeout=25000,arg=None):
  try:p.wait_for_function(expr,arg=arg,timeout=timeout,polling=100);return True
  except TimeoutError:return False
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for arm,label,hold,method in [(arm,label,hold,method) for arm in ("base","patch") for label,hold,method in [("hover-immediate",0,"hover"),("hover-held",16,"hover"),("click-held",16,"click")]]:
    c=b.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5);p=c.new_page();row={"arm":arm,"label":label,"pass":False};report["cases"].append(row);errors=[]
    try:
     p.on("requestfailed",lambda req:errors.append({"url":req.url,"failure":req.failure}));p.on("pageerror",lambda e:errors.append({"pageError":str(e)}))
     p.goto(f"{origin}/{arm}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
     p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=120000)
     assert p.evaluate("window.__NATIVE_READY===true"),(p.evaluate("window.__NATIVE_ERROR??null"),errors)
     q=prof(p);assert q["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND) and q["sourceSeal"]["buildTree"]==("195c4b25047b2d0cd4be28b93cec24183b2757e5" if arm=="base" else "ec7fe32b2e81e0890a2237e912f451f22adab4d1") and q["device"]["gpuWitness"]["correctnessOnly"]
     p.evaluate("""()=>{const root=document.querySelector('#daily-deep-dive').shadowRoot,m=root.querySelector('dialog'),t=root.querySelector('.trigger');window.__dailyDiagnosticEvents=[];window.__dailyOpenTransitions=[];const add=(e,where)=>{const a=window.__dailyDiagnosticEvents;if(a.length>=240)return;const path=e.composedPath(),r=t.getBoundingClientRect();const client=Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)?[e.clientX,e.clientY]:null;a.push({where,type:e.type,key:e.key??null,t:performance.now(),stamp:e.timeStamp,trusted:e.isTrusted,target:e.target?.tagName??null,onTrigger:path.includes(t),client,movement:[e.movementX??null,e.movementY??null],pointerType:e.pointerType??null,primary:e.isPrimary??null,buttons:e.buttons??null,hover:t.matches(':hover'),inside:client?client[0]>=r.left&&client[0]<=r.right&&client[1]>=r.top&&client[1]<=r.bottom:null,trigger:[r.left,r.top,r.right,r.bottom],open:m.open});};for(const typ of ['keydown','keyup','cancel','close','pointerdown','pointerup','click','pointerenter','pointermove','pointerleave']){m.addEventListener(typ,e=>add(e,'modal'),true);document.addEventListener(typ,e=>add(e,'document'),true);t.addEventListener(typ,e=>add(e,'trigger'),true)}new MutationObserver(()=>window.__dailyOpenTransitions.push({open:m.open,t:performance.now(),hover:t.matches(':hover')})).observe(m,{attributes:true,attributeFilter:['open']});}""")
     frames(p,3);box=p.locator("#daily-deep-dive .trigger").bounding_box();assert box
     xy=(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
     if method=="hover":hover_genuine(p,box,row,"initialHoverMoves")
     else:p.mouse.click(*xy)
     row["opened"]=observed(p,"()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",40000)
     if not row["opened"]:row["failedOpen"]=state(p);save();continue
     if hold:
      frames(p,hold);row["settled"]=observed(p,"()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').classList.contains('settled')",20000)
     row["beforeClose"]=state(p);start=time.monotonic();p.keyboard.press("Escape")
     row["closed"]=observed(p,"()=>!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",40000)
     row["closeWallMs"]=(time.monotonic()-start)*1000
     row["unlocked"]=observed(p,"()=>!__nativeWorldProfile().authority.inputLocked",10000) if row["closed"] else False
     row["afterClose"]=state(p);save()
     if not row["closed"] or not row["unlocked"]:continue
     # Exceed original 125ms hover dwell without new input; must stay shut.
     p.wait_for_timeout(500);frames(p,2);row["stayedClosed"]=not state(p)["open"];row["afterDwell"]=state(p);row["stationaryOpenTransitions"]=p.evaluate("__dailyOpenTransitions");row["stayedClosed"]=row["stayedClosed"] and sum(x["open"] for x in row["stationaryOpenTransitions"])==1;save()
     # Reproduce direct trusted portal click immediately after close.
     old=prof(p)["actions"]["portalOpeningActions"];p.mouse.click(*world(p,(405.675,278.495)))
     row["nextPortal"]=observed(p,"n=>__nativeWorldProfile().actions.portalOpeningActions>n",30000,arg=old);row["afterPortal"]=state(p)
     if not row["nextPortal"]:
      # Diagnostic only. A later genuine movement can distinguish stale
      # pointer/input authority from a broken portal; never count as a pass.
      p.mouse.move(*world(p,(430,279)));frames(p,1);p.mouse.move(*world(p,(405.675,278.495)));frames(p,1);p.mouse.click(*world(p,(405.675,278.495)))
      row["afterFreshMotionPortal"]=observed(p,"n=>__nativeWorldProfile().actions.portalOpeningActions>n",15000,arg=old);row["freshState"]=state(p)
     # Verify intentional genuine exit/re-entry still opens, then pointer exit
     # closes without Escape. No pointer event replay or fabricated movement.
     hover_genuine(p,box,row,"reentryMoves")
     row["reentered"]=observed(p,"()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",30000)
     if row["reentered"]:
      p.mouse.move(*world(p,(1000,520)))
      row["pointerExit"]=observed(p,"()=>!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",30000)
     else:row["pointerExit"]=False
     row["endState"]=state(p);row["openTransitions"]=p.evaluate("__dailyOpenTransitions")
     row["genuineInitial"]=method=="click" or any(e["trusted"] and e["type"]=="pointermove" and e["inside"] and e["onTrigger"] and any(n for n in e["movement"] if n is not None) for e in row["beforeClose"]["events"])
     row["genuineReentry"]=any(e["trusted"] and e["type"]=="pointermove" and e["inside"] and e["onTrigger"] and any(n for n in e["movement"] if n is not None) for e in row["reentryMoves"]["events"])
     row["pass"]=row["genuineInitial"] and row["genuineReentry"] and row["closed"] and row["unlocked"] and row["stayedClosed"] and row["nextPortal"] and row["reentered"] and row["pointerExit"] and not p.evaluate("window.__NATIVE_ERROR??null") and (not hold or row["settled"])
    except BaseException as e:row["failure"]=str(e);row["trace"]=traceback.format_exc()
    finally:
     row["pageErrors"]=errors
     try:
      row["screenshotCaptured"]=False
      # No full-scene software 4K readback required by this input witness.
      p.screenshot(path=str(out/f"{arm}-{label}-final.png"),scale="css",timeout=12000);row["screenshotCaptured"]=True
     except Exception as e:row["screenshotError"]=str(e)
     c.close();save()
   b.close()
  report["baselineRepro"]=sum(x["arm"]=="base" and x["label"].startswith("hover") and x.get("opened",False) and (not x.get("closed",False) or not x.get("stayedClosed",False) or not x.get("nextPortal",False)) for x in report["cases"])
  report["pass"]=all(x["pass"] for x in report["cases"] if x["arm"]=="patch") and len(report["cases"])==6
  # Candidate must pass all trusted paths. Baseline reproduction is reported
  # independently; a no-op baseline hover is NOT a reproduced Escape bug.
  save();print(json.dumps({"pass":report["pass"],"baselineRepro":report["baselineRepro"],"cases":[{k:r.get(k) for k in ("arm","label","pass","opened","closed","stayedClosed","nextPortal","reentered","pointerExit","genuineInitial","genuineReentry","initialHoverMoves","reentryMoves","stationaryOpenTransitions","failure","failedOpen","screenshotCaptured")} for r in report["cases"]]},indent=2));assert report["pass"],"Daily close or next portal failed real user-flow check"
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
