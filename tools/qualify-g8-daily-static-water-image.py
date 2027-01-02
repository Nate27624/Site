"""Actual match and compositor timing. Hosted software only, not display FPS."""
import functools,http.server,json,pathlib,sys,threading,statistics,base64,math,traceback
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops,ImageStat
P=pathlib.Path
root,out=map(P,sys.argv[1:]);out.mkdir()
report={"timing":[],"visual":[],"behavior":[],"scope":"actual hosted software CDP UI paint/compositor proxy; not physical presentation or FPS"}
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{srv.server_port}"
def save(): (out/"report.json").write_text(json.dumps(report,indent=2)); print(json.dumps(report),flush=True)
def wait(p,expr,timeout=60000):
 p.wait_for_function("()=>("+expr+")||window.__NATIVE_ERROR",timeout=timeout);assert not p.evaluate("window.__NATIVE_ERROR??null")
def open_page(b,arm,v,dpr,reduce=False):
 c=b.new_context(viewport=v,device_scale_factor=dpr,reduced_motion="reduce" if reduce else "no-preference");p=c.new_page();errors=[]
 p.on("pageerror",lambda e:errors.append(str(e)))
 p.goto(f"{origin}/{arm}/test/g7-coalesce.html?softwareCorrectness=1&profile=1",wait_until="domcontentloaded")
 wait(p,"window.__NATIVE_READY===true",90000)
 assert p.evaluate("__nativeWorldProfile().sourceSeal.buildCommit") == ("ce1e9d59638d58e26cfd524bc0fb91c99381a5b0" if arm=="base" else "b6c797d81e26a2d3a28e19af590aee944c75a921")
 return c,p,errors
def center(p):
 r=p.locator("#daily-deep-dive .trigger").bounding_box();assert r
 # Some viewports have part of the trigger outside the window.
 x=r["x"]+r["width"]/2;y=min(p.viewport_size["height"]-12,r["y"]+r["height"]/2)
 return x,y
def hover(p):
 x,y=center(p);p.mouse.move(p.viewport_size["width"]*.75,p.viewport_size["height"]*.35);p.mouse.move(x-4,y)
 if not p.evaluate("document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open"):p.mouse.move(x+4,y)
 wait(p,"document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",30000)
def layout(p):
 return p.evaluate("""()=>{const r=document.querySelector('#daily-deep-dive').shadowRoot,m=r.querySelector('dialog'),a=r.querySelector('.water-sheet'),box=e=>{const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height]};return {dialog:box(m),panel:box(m.querySelector('.dive-panel')),trigger:box(r.querySelector('.trigger')),heading:box(m.querySelector('h2')),font:getComputedStyle(m.querySelector('h2')).fontFamily,links:[...m.querySelectorAll('.game')].map(e=>[e.href,box(e)]),waterTag:a.tagName,waterDescendants:a.querySelectorAll('*').length,waterBox:box(a),imageReady:a.tagName!=='IMG'||a.complete&&a.naturalWidth>0,backdrop:getComputedStyle(m,'::backdrop').backgroundImage}}""")
def capture(p,arm,label,bg):
 # Evidence-only: retain actual geometry/layout/style, replace moving world
 # behind translucent panel with flat color to expose alpha mismatch.
 p.evaluate("""bg=>{document.documentElement.style.background=bg;document.body.style.background=bg;const can=document.querySelector('canvas');can.style.visibility='hidden';const r=document.querySelector('#daily-deep-dive').shadowRoot;const css=document.createElement('style');css.textContent='.dive-guide,.scene-spray{visibility:hidden!important}';r.append(css);}""",bg)
 a=layout(p);x,y,w,h=a["dialog"];v=p.viewport_size
 l=max(0,math.floor(x-48));t=max(0,math.floor(y-38));right=min(v["width"],math.ceil(x+w+48));bottom=min(v["height"],math.ceil(y+h+60))
 filename=f"{label}-{arm}-{bg[1:]}.png";p.screenshot(path=str(out/filename),clip={"x":l,"y":t,"width":right-l,"height":bottom-t},scale="css",timeout=30000)
 return filename
def compare(a,b):
 A=Image.open(out/a).convert("RGB");B=Image.open(out/b).convert("RGB");assert A.size==B.size,(A.size,B.size)
 diff=ImageChops.difference(A,B);hist=diff.histogram();h=[sum(hist[c*256+i] for c in range(3)) for i in range(256)];n=sum(h)
 def quantile(q):
  count=0
  for i,x in enumerate(h):
   count+=x
   if count>=n*q:return i
 return {"meanAbs":sum(i*x for i,x in enumerate(h))/n,"p95":quantile(.95),"p99":quantile(.99),"above8":sum(h[9:])/n,"max":max(i for i,x in enumerate(h) if x),"dimensions":A.size}
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  for arm in ("base","patch","patch","base"):
   c,p,errors=open_page(b,arm,{"width":1536,"height":791},2.5)
   try:
    session=c.new_cdp_session(p);w={"trace":None,"layers":[]}
    session.on("Tracing.tracingComplete",lambda e:w.update(trace=e))
    session.on("LayerTree.layerTreeDidChange",lambda e:w["layers"].append([(x.get("backendNodeId"),x["width"],x["height"],x["drawsContent"]) for x in e.get("layers",[])]))
    session.send("LayerTree.enable")
    session.send("Tracing.start",{"categories":"devtools.timeline,blink.user_timing,cc,benchmark","transferMode":"ReturnAsStream","recordMode":"recordContinuously"})
    p.evaluate("""()=>{const r=document.querySelector('#daily-deep-dive').shadowRoot,m=r.querySelector('dialog'),t=r.querySelector('.trigger'),pane=m.querySelector('.dive-panel');window.__waterTiming={};
     t.addEventListener('pointermove',e=>{if(e.isTrusted&&!__waterTiming.input){__waterTiming.input=e.timeStamp;__waterTiming.receipt=performance.now();performance.mark('water-input');}},{capture:true});
     new MutationObserver(()=>{if(m.open&&!__waterTiming.open){__waterTiming.open=performance.now();performance.mark('water-open');}}).observe(m,{attributes:true,attributeFilter:['open']});
     pane.addEventListener('animationstart',e=>{if(e.isTrusted&&e.animationName==='resurface'&&!__waterTiming.cssStart){__waterTiming.cssStart=performance.now();__waterTiming.animDuration=e.elapsedTime;performance.mark('water-animation');requestAnimationFrame(()=>{__waterTiming.nextRaf=performance.now();performance.mark('water-next-raf');});}});
    }""")
    hover(p);wait(p,"window.__waterTiming.cssStart&&window.__waterTiming.nextRaf",30000)
    wait(p,"document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').classList.contains('settled')",30000)
    wait(p,"!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('.scene-spray').firstChild",30000)
    q=layout(p);assert q["imageReady"] and len(q["links"])==4
    p.keyboard.press("Escape");wait(p,"!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open&&!__nativeWorldProfile().authority.inputLocked",30000)
    session.send("Tracing.end")
    for _ in range(100):
     if w["trace"]:break
     p.wait_for_timeout(100)
    assert w["trace"] and w["trace"].get("stream")
    handle=w["trace"]["stream"];chunks=[]
    while True:
     x=session.send("IO.read",{"handle":handle,"size":65536})
     chunks.append(base64.b64decode(x["data"]) if x.get("base64Encoded") else x["data"].encode())
     if x.get("eof"):break
    session.send("IO.close",{"handle":handle})
    es=json.loads(b"".join(chunks))["traceEvents"]
    marks={e["name"]:e["ts"] for e in es if e.get("name") in ["water-input","water-open","water-animation","water-next-raf"]}
    assert len(marks)==4,marks
    terms=("Layout","UpdateLayoutTree","Paint","RasterTask","PrePaint","SubmitCompositorFrame","DrawFrame","Commit")
    lo=marks["water-input"];hi=marks["water-next-raf"];trace={}
    for term in terms:
     xs=[e for e in es if e.get("name")==term and lo<=e.get("ts",-1)<=hi]
     dur=[e["dur"]/1000 for e in xs if e.get("ph")=="X" and isinstance(e.get("dur"),(int,float))]
     after=[e["ts"] for e in xs if e["ts"]>=marks["water-open"]]
     trace[term]={"count":len(xs),"durationMsSumOverlapping":sum(dur),"firstAfterOpenMarkerMs":(min(after)-marks["water-open"])/1000 if after else None}
    timing=p.evaluate("__waterTiming");sample=next(x for x in p.evaluate("__nativeWorldProfile().eventProfile.samples") if x["kind"]=="dailyDive" and x["action"]=="open")
    row={"arm":arm,"timing":timing,"source":sample,"inputToCSS":timing["cssStart"]-timing["input"],"receiptToCSS":timing["cssStart"]-sample["receiptAt"],"DOMOpenToCSS":timing["cssStart"]-timing["open"],"showModalMs":sample["phases"]["show-modal"]["totalMs"],"nextRafAfterCSS":timing["nextRaf"]-timing["cssStart"],"trace":trace,"layout":q,"layersMax":max(map(len,w["layers"])) if w["layers"] else 0,"errors":errors}
    assert not errors
    report["timing"].append(row);save()
   finally:c.close()
  # Actual static UI visual witness at ordinary desktop and responsive compact
  # and short viewport, same reduced-motion setting and original font+links.
  for label,v,dpr in [("desktop",{"width":1280,"height":800},1),("compact",{"width":390,"height":844},2),("short",{"width":768,"height":300},1)]:
   vals={}
   for arm in ("base","patch"):
    c,p,errors=open_page(b,arm,v,dpr,True)
    try:
     hover(p);p.evaluate("document.fonts.ready");wait(p,"document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",30000)
     a=layout(p);assert a["imageReady"] and not errors
     vals[arm]={"layout":a,"shots":{bg:capture(p,arm,label,bg) for bg in ("#253a50","#a58c65")}}
    finally:c.close()
   keys=("dialog","panel","trigger","heading","font","links","backdrop")
   same={k:vals["base"]["layout"][k]==vals["patch"]["layout"][k] for k in keys}
   row={"label":label,"layoutSame":same,"base":vals["base"]["layout"],"patch":vals["patch"]["layout"],"pixels":{bg:compare(vals["base"]["shots"][bg],vals["patch"]["shots"][bg]) for bg in ("#253a50","#a58c65")}}
   report["visual"].append(row);save()
  c,p,errors=open_page(b,"patch",{"width":1536,"height":791},2.5)
  try:
   x,y=center(p);hover(p);p.keyboard.press("Escape");wait(p,"!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open&&!__nativeWorldProfile().authority.inputLocked",30000)
   p.wait_for_timeout(550);assert not p.evaluate("document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open")
   hover(p)
   p.locator("#daily-deep-dive .game").first.hover();wait(p,"document.querySelector('#daily-deep-dive').shadowRoot.querySelector('.dive-guide')&&!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('.dive-guide').hidden",30000)
   p.mouse.move(1100,400);wait(p,"!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",30000);assert not errors
   hover(p);p.keyboard.press("Escape");wait(p,"!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",30000)
   p.wait_for_function("""()=>{const r=document.querySelector('#daily-deep-dive').shadowRoot;return [r.querySelector('.trigger'),r.querySelector('dialog'),r.querySelector('.tail')].every(e=>e.getAnimations({subtree:true}).every(a=>!a.pending&&['idle','finished'].includes(a.playState)))}""",timeout=30000)
   p.evaluate("""()=>{window.__events=[];const c=document.querySelector('canvas');for(const t of ['webglcontextlost','webglcontextrestored'])c.addEventListener(t,e=>__events.push([e.type,e.isTrusted]));window.__loss=c.getContext('webgl2').getExtension('WEBGL_lose_context');__loss.loseContext();}""")
   p.wait_for_function("()=>__events.some(e=>e[0]==='webglcontextlost'&&e[1])",timeout=30000);p.wait_for_timeout(350);p.evaluate("__loss.restoreContext()")
   wait(p,"__nativeWorldProfile().authority.status==='ready'&&__nativeWorldProfile().sourceCounters.recoveryCount===1",90000)
   assert p.evaluate("__events")==[["webglcontextlost",True],["webglcontextrestored",True]]
   report["behavior"].append({"hoverEscape":True,"stationary":True,"reentryGuideExit":True,"trustedRecovery":True})
  finally:c.close()
  b.close()
 report["visualPass"]=len(report["visual"])==3 and all(all(r["layoutSame"].values()) and all(x["meanAbs"]<=.5 and x["p95"]<=2 and x["p99"]<=8 and x["above8"]<=.01 for x in r["pixels"].values()) for r in report["visual"])
 report["pass"]=report["visualPass"] and len(report["timing"])==4 and len(report["behavior"])==1
 save();assert report["pass"],"Actual visual, timing or behavior gate failed"
except BaseException as e:
 report["failure"]=str(e);report["traceback"]=traceback.format_exc();save();raise
finally:srv.shutdown()
