"""G8 normal loopback diagnostic: long-held Daily Dive close and next portal.
No render-stage instrumentation. Test exact existing combined browser bundle."""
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
     q=prof(p);assert q["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND) and q["device"]["gpuWitness"]["correctnessOnly"]
     p.evaluate("""()=>{const root=document.querySelector('#daily-deep-dive').shadowRoot,m=root.querySelector('dialog');window.__dailyDiagnosticEvents=[];const add=e=>{const a=window.__dailyDiagnosticEvents;if(a.length<100)a.push({type:e.type,key:e.key??null,t:performance.now(),trusted:e.isTrusted,target:e.target?.tagName??null})};for(const e of ['keydown','keyup','cancel','close','pointerdown','pointerup','click']){m.addEventListener(e,add,true);document.addEventListener(e,add,true)}}""")
     frames(p,3);box=p.locator("#daily-deep-dive .trigger").bounding_box();assert box
     xy=(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
     if method=="hover":p.mouse.move(*xy)
     else:p.mouse.click(*xy)
     row["opened"]=observed(p,"()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",40000)
     if not row["opened"]:row["failedOpen"]=state(p);continue
     if hold:
      frames(p,hold);row["settled"]=observed(p,"()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').classList.contains('settled')",20000)
     row["beforeClose"]=state(p);start=time.monotonic();p.keyboard.press("Escape")
     row["closed"]=observed(p,"()=>!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",40000)
     row["closeWallMs"]=(time.monotonic()-start)*1000
     row["unlocked"]=observed(p,"()=>!__nativeWorldProfile().authority.inputLocked",10000) if row["closed"] else False
     row["afterClose"]=state(p);save()
     if not row["closed"] or not row["unlocked"]:continue
     # Exceed original 125ms hover dwell without new input; must stay shut.
     frames(p,2);row["stayedClosed"]=not state(p)["open"];row["afterDwell"]=state(p);save()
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
     p.mouse.move(*world(p,(650,540)));frames(p,2)
     p.mouse.move(*xy)
     row["reentered"]=observed(p,"()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",30000)
     if row["reentered"]:
      p.mouse.move(*world(p,(1000,520)))
      row["pointerExit"]=observed(p,"()=>!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",30000)
     else:row["pointerExit"]=False
     row["endState"]=state(p)
     row["pass"]=row["closed"] and row["unlocked"] and row["stayedClosed"] and row["nextPortal"] and row["reentered"] and row["pointerExit"] and not p.evaluate("window.__NATIVE_ERROR??null") and (not hold or row["settled"])
    except BaseException as e:row["failure"]=str(e);row["trace"]=traceback.format_exc()
    finally:
     row["pageErrors"]=errors
     try:p.screenshot(path=str(out/f"{arm}-{label}-final.png"),timeout=10000)
     except:pass
     c.close();save()
   b.close()
  report["baselineRepro"]=sum(x["arm"]=="base" and x["label"].startswith("hover") and (not x.get("closed",False) or not x.get("stayedClosed",False) or not x.get("nextPortal",False)) for x in report["cases"])
  report["pass"]=all(x["pass"] for x in report["cases"] if x["arm"]=="patch") and len(report["cases"])==6 and report["baselineRepro"]>=1
  save();print(json.dumps(report,indent=2));assert report["pass"],"Daily close or next portal failed real user-flow check"
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
