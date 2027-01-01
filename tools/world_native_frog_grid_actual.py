"""Actual original 220x170 frog source and CSS contextual parity. No physical FPS."""
import sys,pathlib,json,functools,http.server,threading,traceback,io
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops
stage=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(exist_ok=True)
report={"scope":"exact recovered archive source-grid frog native56 candidate","strict":False,"releaseQualified":False,"physicalDeviceVerified":False,"performanceMeasured":False,"cases":{}}
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(stage)));threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}/test/native-packed-frog-grid-actual.html?softwareCorrectness=1"
clock="""let queue=new Map(),id=0,t=0;window.requestAnimationFrame=f=>{queue.set(++id,f);return id};window.cancelAnimationFrame=i=>queue.delete(i);window.step=(dt=50)=>{t+=dt;const q=[...queue.values()];queue.clear();for(const f of q)f(t)};window.__trusted=[];for(const type of ['pointerdown','pointerup','click','visibilitychange','webglcontextlost','webglcontextrestored'])document.addEventListener(type,e=>window.__trusted.push({type,trust:e.isTrusted,hidden:document.hidden}),{capture:true,passive:true});Date.now=()=>1800000000000;Math.random=()=>.41;"""
def save():(out/"report.json").write_text(json.dumps(report,indent=2,sort_keys=True))
def need(ok,msg):
 if not ok:raise AssertionError(msg)
def ev(page):return page.evaluate("__FROG.evidence()")
def step(page):page.evaluate("step()");need(not page.evaluate("window.__NATIVE_ERROR??null"),str(page.evaluate("window.__NATIVE_ERROR??null")))
def css(v,p):return (v["left"]+p[0]*v["unit"],v["top"]+p[1]*v["unit"])
def diff(a,b):
 d=ImageChops.difference(a,b);return {"peak":max(x[1] for x in d.getextrema()),"changed":sum(any(x) for x in d.getdata()),"above1":sum(max(x)>1 for x in d.getdata()),"above5":sum(max(x)>5 for x in d.getdata()),"bounds":d.getbbox()}
def pic(page,label,clip):
 data=page.screenshot(path=str(out/(label+".png")),clip=clip);return Image.open(io.BytesIO(data)).convert("RGB")
def capture(page,name,label,clip,case):
 a=ev(page);g=a["backend"]["frog"];active=a["state"]["active"]
 need(a["backend"]["uploads"]==57 and a["backend"]["pages"]==2 and a["backend"]["allocatedPixels"]==17777160 and g["allocatedPixels"]==0 and page.locator("canvas").count()==1,"Exact retained atlas and one visible canvas")
 need(g["scratchPixels"]==(37400 if active else 0) and g["bytes"]==149600*g["uploads"],"Exact bounded active-only source transfer")
 row={"state":a["state"],"flight":a["flight"],"splash":a["splash"],"actor":g,"actions":a["runtime"]["hitActions"]}
 candidate=pic(page,name+"-"+label+"-candidate",clip)
 if active:
  local=page.evaluate("__FROG.probe()");row["local"]=local
  page.evaluate("__FROG.background()")
  try:
   bg=pic(page,name+"-"+label+"-background",clip)
   page.evaluate("__FROG.original()");reference=pic(page,name+"-"+label+"-literal",clip)
  finally:page.evaluate("__FROG.restore()")
  back=pic(page,name+"-"+label+"-restored",clip)
  row.update({"context":diff(candidate,reference),"originalEffect":diff(reference,bg),"nativeEffect":diff(candidate,bg),"unchangedAfterProbe":diff(candidate,back)})
  if not(local["peak"]==local["alphaPeak"]==0 and local["visibleSourcePixels"]>0 and row["context"]["peak"]==0 and row["unchangedAfterProbe"]["peak"]==0 and row["nativeEffect"]["changed"]>0):case.setdefault("strictFailures",[]).append(label)
 case.setdefault("captures",{})[label]=row;save();return a
def drive_to(page,target):
 for _ in range(70):
  a=ev(page)
  if not a["state"]["active"] or a["state"]["phase"]>=target-1e-7:return a
  step(page)
 raise AssertionError("Shared clock phase timeout")
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--no-first-run"])
  for name,viewport,dpr,reduced in [("desktop",{"width":1000,"height":700},1,False),("compact",{"width":390,"height":844},2,False),("compact-reduced",{"width":390,"height":844},2,True)]:
   case={};report["cases"][name]=case;ctx=browser.new_context(viewport=viewport,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference")
   page=ctx.new_page();page.bring_to_front();errors=[];foreign=[]
   page.on("pageerror",lambda e:errors.append(str(e)));page.on("request",lambda r:foreign.append(r.url) if r.url.startswith(("http:","https:")) and not r.url.startswith(url.split("/test/")[0]+"/") else None)
   page.add_init_script(clock)
   try:
    page.goto(url,wait_until="domcontentloaded")
    for _ in range(500):
     if page.evaluate("window.__NATIVE_READY||window.__NATIVE_ERROR"):break
     page.evaluate("step()");page.wait_for_timeout(50)
    need(page.evaluate("window.__NATIVE_READY===true"),str(page.evaluate("window.__NATIVE_ERROR??null")))
    init=ev(page);v=init["view"];x,y=css(v,[349,526]);clip={"x":int(x)-3,"y":int(y)-3,"width":int(110*v["unit"])+7,"height":int(85*v["unit"])+7}
    need(capture(page,name,"start",clip,case)["state"]["state"]=="perched","Original perched baseline")
    point=css(v,[433,593]);page.mouse.click(*point);page.mouse.move(*css(v,[560,480]))
    for _ in range(4):
     step(page)
     if ev(page)["state"]["state"]!="perched":break
    a=capture(page,name,"first",clip,case);need(a["runtime"]["hitActions"]==init["runtime"]["hitActions"]+1,"Trusted original frog activation")
    if not reduced:
     need(a["flight"]==1 and a["splash"]==0 and a["state"]["active"],"Air painter slot ownership")
     for label,target in (("air",.35),("dive",.67),("contact",.73),("splash",.85),("late",1.1)):
      a=drive_to(page,target);need(a["state"]["active"],"Original ongoing source phase")
      capture(page,name,label,clip,case)
      if target<.7:need(a["flight"]==1 and a["splash"]==0,"Exact table airborne layer")
      else:need(a["flight"]==0 and a["splash"]==1,"Exact lower house splash layer")
      if label=="air" and name=="desktop":
       other=ctx.new_page();other.goto("about:blank");other.bring_to_front();page.wait_for_timeout(500)
       if page.evaluate("document.hidden"):
        hidden1=ev(page);page.evaluate("step();step();step()");hidden2=ev(page)
        need(hidden1["backend"]["frog"]["scratchPixels"]==0 and hidden2["runtime"]["revision"]==hidden1["runtime"]["revision"] and hidden2["backend"]["frog"]["uploads"]==hidden1["backend"]["frog"]["uploads"],"Actual hidden zero work")
        other.close();page.bring_to_front()
        for _ in range(100):
         if ev(page)["runtime"]["status"]=="ready" and not ev(page)["runtime"]["viewAuthority"]["inputLocked"]:break
         step(page);page.wait_for_timeout(25)
        case["hiddenQualified"]=True
       else:case["hiddenQualified"]=False;case["hiddenReason"]="Hosted OS did not deliver hidden visibility";other.close();page.bring_to_front()
     drive_to(page,1.28)
    a=capture(page,name,"end",clip,case);need(a["state"]=={"state":"water","active":False,"phase":None} and a["flight"]==a["splash"]==0,"Original completely submerged endpoint")
    before=a["backend"]["frog"]["uploads"];page.mouse.click(*point);page.mouse.move(*css(v,[560,480]));step(page);step(page)
    a=capture(page,name,"repeat",clip,case)
    need(a["state"]=={"state":"water","active":False,"phase":None} and a["backend"]["frog"]["uploads"]==before,"One-shot lock, no repeat raster")
    if reduced:need(before==0,"Reduced motion no animated upload")
    trusted=page.evaluate("window.__trusted");case["trusted"]=trusted;need(len([e for e in trusted if e["type"]=="click" and e["trust"]])==2,"Two actual trusted clicks")
    need(not errors and not foreign,"Zero errors or foreign requests")
    case["passed"]=not case.get("strictFailures");case["error"]="; ".join(case.get("strictFailures",[])) or None
   except Exception as e:case["passed"]=False;case["error"]=str(e);case["traceback"]=traceback.format_exc()
   finally:case["pageErrors"]=errors;case["foreign"]=foreign;save();ctx.close()
  browser.close()
finally:
 server.shutdown();server.server_close();report["strict"]=len(report["cases"])==3 and all(c.get("passed") for c in report["cases"].values());save()
 print(json.dumps({name:{"passed":c.get("passed"),"error":c.get("error"),"hiddenQualified":c.get("hiddenQualified"),"captures":{k:{"local":r.get("local"),"context":r.get("context"),"unchanged":r.get("unchangedAfterProbe")} for k,r in c.get("captures",{}).items() if "local" in r}} for name,c in report["cases"].items()}))
if not report["strict"]:raise SystemExit(1)
