"""Actual original turtle sprite/context parity, trusted two-click and retarget. Private SW correctness."""
import sys,pathlib,json,functools,http.server,threading,traceback
from playwright.sync_api import sync_playwright
from PIL import Image
stage=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(exist_ok=True)
report={"scope":"actual packed native54 original turtle candidate","strictLocal":False,"releaseQualified":False,"physicalDeviceVerified":False,"fullWorld":False,"performanceMeasured":False,"cases":{}}
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(stage)));threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}/test/native-packed-turtle-actual.html?softwareCorrectness=1"
def save():(out/"report.json").write_text(json.dumps(report,indent=2,sort_keys=True))
def need(ok,msg):
 if not ok:raise AssertionError(msg)
def ev(page):return page.evaluate("__TURTLE.evidence()")
def css(v,p):return (v["left"]+p[0]*v["unit"],v["top"]+p[1]*v["unit"])
def wait(page,js,arg=None,timeout=30000):
 page.wait_for_function("x=>window.__NATIVE_ERROR||("+js+")(x)",arg=arg,timeout=timeout)
 need(not page.evaluate("window.__NATIVE_ERROR??null"),str(page.evaluate("window.__NATIVE_ERROR??null")))
def snap(page,v,label,case):
 page.evaluate("()=>{window.__turtleCapture=__TURTLE.capture().catch(e=>({error:String(e)}));return true;}")
 page.mouse.move(*css(v,[192+(len(case)%2),555]))
 row=page.evaluate("window.__turtleCapture")
 need("error" not in row,str(row))
 for k in ("local","literal","candidate","background","direct"):
  data=bytes(row.pop(k)); (out/(label+"-"+k+".rgba")).write_bytes(data)
  if k in ("literal","candidate","background","direct"):
   Image.frombytes("RGBA",tuple(row["rect"][2:]),data).save(out/(label+"-"+k+".png"))
 page.screenshot(path=str(out/(label+"-context.png")))
 case[label.split("-",1)[-1]]=row;save()
 if not (row["peak"]<=1 and row["alphaPeak"]==0 and row["opaque"]>0): case.setdefault("visualFailures",[]).append(label+": strict local original")
 if not (row["contextPeak"]<=1 and row["above1"]==0 and row["contextDiff"]>0 and row["directPeak"]<=1 and row["directAbove1"]==0):case.setdefault("visualFailures",[]).append(label+": strict actual contextual original")
 return row
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--no-first-run"])
  for name,viewport,dpr,reduced in [("desktop",{"width":960,"height":640},1,False),("compact",{"width":390,"height":844},2,True)]:
   case={};report["cases"][name]=case
   ctx=browser.new_context(viewport=viewport,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference")
   page=ctx.new_page();page.bring_to_front();errors=[];foreign=[]
   page.on("pageerror",lambda e:errors.append(str(e)));page.on("request",lambda r:foreign.append(r.url) if r.url.startswith(("http:","https:")) and not r.url.startswith(url.split("/test/")[0]+"/") else None)
   page.add_init_script("""window.__trusted=[];for(const type of ['pointerdown','pointerup','click','visibilitychange','webglcontextlost','webglcontextrestored'])document.addEventListener(type,e=>{window.__trusted.push({type,trust:e.isTrusted,hidden:document.hidden})},{capture:true,passive:true});""")
   try:
    page.goto(url,wait_until="domcontentloaded");page.wait_for_function("window.__NATIVE_READY||window.__NATIVE_ERROR",timeout=90000)
    need(page.evaluate("window.__NATIVE_READY===true"),str(page.evaluate("window.__NATIVE_ERROR??null")))
    init=ev(page);v=init["view"];case["initial"]=init
    need(init["state"]["pose"]==0 and init["state"]["target"]==0 and init["backend"]["uploads"]==55 and init["backend"]["allocatedPixels"]==17777160 and init["backend"]["nativeTurtle"]["uploads"]>=1,"Exact shared packed55 bank")
    snap(page,v,name+"-bank",case)
    hit=init["runtime"]["hitActions"];point=css(v,[128,499])
    # Source's original down toggles; a real following trusted up/click must not double-toggle.
    page.mouse.move(*point);page.mouse.down();wait(page,"a=>__TURTLE.evidence().runtime.hitActions===a+1",hit)
    page.mouse.up()
    if not reduced:
     wait(page,"()=>{const s=__TURTLE.evidence().state;return s.active&&s.pose>.04&&s.pose<.85}")
     snap(page,v,name+"-ascending",case)
    wait(page,"()=>{const s=__TURTLE.evidence().state;return !s.active&&s.pose===1&&s.target===1}")
    posed=snap(page,v,name+"-posed",case)
    # Repeated idle frame captures must not repaint/reupload original pose.
    same=snap(page,v,name+"-posed-reuse",case)
    need(same["backend"]["nativeTurtle"]["uploads"]==posed["backend"]["nativeTurtle"]["uploads"],"Static pose exact reuse")
    need(ev(page)["runtime"]["hitActions"]==hit+1,"No double-toggle on trusted click")
    page.mouse.click(*point);wait(page,"a=>__TURTLE.evidence().runtime.hitActions===a+2",hit)
    if not reduced:
     wait(page,"()=>{const s=__TURTLE.evidence().state;return s.active&&s.pose<.95&&s.pose>.15}")
     snap(page,v,name+"-descending",case)
    wait(page,"()=>{const s=__TURTLE.evidence().state;return !s.active&&s.pose===0&&s.target===0}")
    snap(page,v,name+"-restored",case)
    if not reduced:
     # Reversal before completion must preserve continuous original state.
     page.mouse.click(*point);wait(page,"()=>{const s=__TURTLE.evidence().state;return s.active&&s.pose>.16&&s.pose<.8}")
     before=ev(page)["state"];page.mouse.click(*point);wait(page,"()=>__TURTLE.evidence().state.target===0")
     after=ev(page)["state"];case["reversal"]={"before":before,"after":after};need(after["pose"]>0 and after["pose"]<1 and after["active"],"Continuous original reversal")
     wait(page,"()=>{const s=__TURTLE.evidence().state;return !s.active&&s.pose===0&&s.target===0}")
     # Real context loss/recovery retains original animal state and authority.
     before=ev(page)
     page.evaluate("()=>{const g=document.querySelector('canvas').getContext('webgl2');window.__lose=g.getExtension('WEBGL_lose_context');window.__lose.loseContext();}")
     page.wait_for_function("__TURTLE.evidence().runtime.status==='context-lost'||window.__NATIVE_ERROR",timeout=15000)
     page.evaluate("window.__lose.restoreContext()")
     wait(page,"r=>__TURTLE.evidence().runtime.status==='ready'&&__TURTLE.evidence().runtime.recoveryCount>r",before["runtime"]["recoveryCount"],timeout=90000)
     recovered=ev(page);case["recovered"]=recovered;need(recovered["state"]["target"]==0 and recovered["runtime"]["viewAuthority"]["inputLocked"] is False,"Recovered original state")
     # Trusted OS-driven tab visibility only. Some hosted software setups cannot deliver it;
     # record that exact distinction instead of simulating PageVisibility.
     other=ctx.new_page();other.goto("about:blank");other.bring_to_front();page.wait_for_timeout(750)
     if page.evaluate("document.hidden"):
      hidden1=ev(page);page.wait_for_timeout(750);hidden2=ev(page)
      need(hidden1["backend"]["nativeTurtle"]["scratchPixels"]==0 and hidden2["backend"]["nativeTurtle"]["uploads"]==hidden1["backend"]["nativeTurtle"]["uploads"] and hidden2["runtime"]["revision"]==hidden1["runtime"]["revision"],"Hidden turtle has no raster or state work")
      other.close();page.bring_to_front();wait(page,"()=>!document.hidden&&__TURTLE.evidence().runtime.status==='ready'&&!__TURTLE.evidence().runtime.viewAuthority.inputLocked")
      case["hiddenQualified"]=True
     else:
      case["hiddenQualified"]=False;case["hiddenReason"]="Hosted browser did not deliver hidden state";other.close();page.bring_to_front()
    trusted=page.evaluate("window.__trusted");case["trusted"]=trusted
    need(len([e for e in trusted if e["type"]=="pointerdown" and e["trust"]])>=(2 if reduced else 4),"Trusted turtle input")
    need(not errors and not foreign,"No page error or foreign request")
    case["passed"]=not case.get("visualFailures");case["error"]="; ".join(case.get("visualFailures",[])) or None
   except Exception as e:case["passed"]=False;case["error"]=str(e);case["traceback"]=traceback.format_exc()
   finally:case["pageErrors"]=errors;case["foreign"]=foreign;save();ctx.close()
  browser.close()
finally:
 server.shutdown();server.server_close();report["strictLocal"]=len(report["cases"])==2 and all(c.get("passed") for c in report["cases"].values());save()
 print(json.dumps({n:{"passed":c.get("passed"),"error":c.get("error"),"hiddenQualified":c.get("hiddenQualified"),"captures":{k:{f:v.get(f) for f in ("peak","alphaPeak","contextPeak","above1","contextDiff","directPeak","directAbove1")} for k,v in c.items() if isinstance(v,dict) and "contextPeak" in v}} for n,c in report["cases"].items()}))
if not report["strictLocal"]:raise SystemExit(1)
