"""Actual opt-in opaque sky cache: exact default/optional raw and semantic parity, real interactions and recovery."""
import pathlib,functools,http.server,threading,json,sys,io,statistics
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]).resolve();out=P(sys.argv[2]);out.mkdir()
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
http.server.ThreadingHTTPServer.request_queue_size=128
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{server.server_port}";report={"scope":"Actual hosted software browser visual/context/interaction proof; no physical FPS","cases":[],"lifecycle":[]}
def save():(out/"report.json").write_text(json.dumps(report,indent=2))
def url(arm,quality=False):
 folder="serial" if arm=="parent" else "parallel";return origin+f"/{folder}/test/decode-{'quality' if quality else 'normal'}.html?profile=1&softwareCorrectness=1"+("&skyCache=1" if arm=="css" else "")
def metric(a,b):
 d=ImageChops.difference(a.convert("RGB"),b.convert("RGB"));ss=d.split();mx=ImageChops.lighter(ImageChops.lighter(ss[0],ss[1]),ss[2]);h=mx.histogram();n=sum(h)
 def q(p):
  s=0
  for i,x in enumerate(h):
   s+=x
   if s>=n*p:return i
 return {"mean":sum(i*x for c in ss for i,x in enumerate(c.histogram()))/(n*3),"p95":q(.95),"p99":q(.99),"over20Pct":100*sum(h[21:])/n,"peak":max(i for i,x in enumerate(h) if x)}
def prof(p):
 q=p.evaluate("__nativeWorldProfile()");assert q["sourceCounters"]["assetRegistry"]["binaryTransport"]["reads"]==4 and not q["sourceCounters"]["assetRegistry"].get("parallelDecode");assert q["entryBoot"]["rejectedMarks"]==0
 return q
def check(p):assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
def ready(p):p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=120000);check(p)
def point(q,x,y):
 v=q["viewport"];sx,sy,ox,oy=v["projection"];return ((ox+sx*x)*v["cssWidth"]/v["backingWidth"],(oy+sy*y)*v["cssHeight"]/v["backingHeight"])
def clickgear(p,q):
 # Original gear has a 2.25s simulation-time retrigger lock. Do not confuse
 # an in-progress animation with an input/resize regression on software GL.
 p.wait_for_function("()=>__nativeWorldProfile().sourceCounters.gearCels.lastIndex===135",timeout=120000);check(p)
 q=prof(p);old=q["actions"]["hitActions"];x,y=point(q,1125.359375,587.4434375)
 p.mouse.move(x-3,y);p.mouse.move(x,y);p.mouse.click(x,y);p.wait_for_function("n=>__nativeWorldProfile().actions.hitActions>n",arg=old,timeout=30000);check(p)
 print("TRUSTED_GEAR",q["viewport"],q["authority"]["status"],flush=True)
def waitview(p,w,h):
 p.wait_for_function("([w,h])=>{const p=__nativeWorldProfile();return p.viewport.cssWidth===w&&p.viewport.cssHeight===h&&!p.authority.blocked&&!p.authority.inputLocked&&p.authority.status==='ready'}",arg=[w,h],timeout=120000);check(p)
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  for v,dpr in [({"width":1280,"height":800},1),({"width":1536,"height":791},2.5),({"width":800,"height":500},1),({"width":390,"height":844},3)]:
   data={};imgs={};views={}
   for arm in ("parent","balanced","css"):
    c=browser.new_context(viewport=v,device_scale_factor=dpr);p=c.new_page();p.goto(url(arm,True))
    p.wait_for_function("window.__binaryReceipt&&!window.__binaryReceipt.pending||window.__NATIVE_ERROR",timeout=120000);check(p);q=prof(p)
    assert q["sourceSeal"]["buildCommit"]==("7906be3f5bf07f394fe7525b568d51b862a7c9a5" if arm=="parent" else "9b9bfb08720418b75069f19cb6accba8a7cb0ad3")
    sky=q["sourceCounters"]["packedSky"];cache=sky.get("opaqueCache")
    assert bool(cache)==(arm=="css")
    if cache:assert cache["resident"] and cache["builds"]==cache["shaderDraws"]==1 and cache["releases"]==0 and cache["blits"]==sky["draws"] and cache["blits"]>1 and cache["pixels"]==q["viewport"]["backingWidth"]*q["viewport"]["backingHeight"] and cache["bytes"]==4*cache["pixels"],cache
    data[arm]=p.evaluate("__binaryReceipt");imgs[arm]=Image.open(io.BytesIO(p.screenshot(scale="device",animations="disabled"))).copy();views[arm]=[q["viewport"]["backingWidth"],q["viewport"]["backingHeight"]];c.close()
   assert data["parent"]==data["balanced"] and ImageChops.difference(imgs["parent"],imgs["balanced"]).getbbox() is None
   assert data["css"]==data["balanced"] and views["css"]==views["balanced"] and ImageChops.difference(imgs["css"],imgs["balanced"]).getbbox() is None
   q=metric(imgs["balanced"],imgs["css"]);report["cases"].append({"v":v,"dpr":dpr,"views":views,"defaultExact":True,"sameFrame":True,"quality":q});save()
  for arm in ("balanced","css"):
   c=browser.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5);p=c.new_page();err=[];p.on("pageerror",lambda e:err.append(str(e)));p.goto(url(arm),wait_until="domcontentloaded");ready(p);q=prof(p);policy="cached" if arm=="css" else "direct";sky=q["sourceCounters"]["packedSky"];assert bool(sky.get("opaqueCache"))==(arm=="css");builds=sky.get("opaqueCache",{}).get("builds",0)
   clickgear(p,q)
   for x,y in [(550,475),(650,530),(740,590),(800,500),(920,580)]:
    p.mouse.move(*point(prof(p),x,y));p.wait_for_timeout(80)
   p.screenshot(path=str(out/f"{arm}-active.png"),scale="device")
   trigger=p.locator("#daily-deep-dive .trigger");bb=trigger.bounding_box();assert bb;p.mouse.move(bb["x"]+bb["width"]/2-3,bb["y"]+bb["height"]/2);p.mouse.move(bb["x"]+bb["width"]/2+3,bb["y"]+bb["height"]/2);p.wait_for_function("document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",timeout=45000);p.keyboard.press("Escape");p.wait_for_function("!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open&&!__nativeWorldProfile().authority.inputLocked",timeout=45000)
   for w,h in ((1360,760),(800,500),(1536,791)):
    print('RESIZE',arm,w,h,flush=True);p.set_viewport_size({"width":w,"height":h});waitview(p,w,h);q=prof(p);sky=q["sourceCounters"]["packedSky"];r=sky.get("opaqueCache");assert bool(r)==(arm=="css")
    if r:
     assert r["resident"] and r["builds"]==builds+1 and r["shaderDraws"]==r["builds"] and r["releases"]==r["builds"]-1 and r["pixels"]==q["viewport"]["backingWidth"]*q["viewport"]["backingHeight"]
     builds=r["builds"]
    clickgear(p,q)
   q=prof(p);old=q["sourceCounters"]["recoveryCount"]
   p.evaluate("()=>{const c=document.querySelector('canvas'),g=c.getContext('webgl2'),e=g.getExtension('WEBGL_lose_context');if(!e)throw Error('missing real context loss extension');window.__rasterLost=false;window.__rasterRestored=false;c.addEventListener('webglcontextlost',()=>{window.__rasterLost=true;setTimeout(()=>e.restoreContext(),350)},{once:true});c.addEventListener('webglcontextrestored',()=>window.__rasterRestored=true,{once:true});e.loseContext();}")
   p.wait_for_function("window.__rasterLost===true",timeout=20000)
   p.wait_for_function("n=>{try{return window.__rasterRestored===true&&__nativeWorldProfile().sourceCounters.recoveryCount>n&&__nativeWorldProfile().authority.status==='ready'&&!__nativeWorldProfile().authority.inputLocked}catch{return false}}",arg=old,timeout=120000);check(p);q=prof(p);sky=q["sourceCounters"]["packedSky"];r=sky.get("opaqueCache");assert bool(r)==(arm=="css")
   if r:assert r["resident"] and r["builds"]==r["shaderDraws"]==1 and r["releases"]==0 and r["pixels"]==q["viewport"]["backingWidth"]*q["viewport"]["backingHeight"]
   clickgear(p,q);assert not err,err
   p.screenshot(path=str(out/f"{arm}-recovered.png"),scale="device");report["lifecycle"].append({"arm":arm,"policy":policy,"view":q["viewport"],"recoveryBefore":old,"recoveryAfter":q["sourceCounters"]["recoveryCount"],"trustedGearAndDaily":True,"resizes":3});save();c.close()
  browser.close()
 print("OPAQUE_SKY_CACHE",json.dumps(report,separators=(",",":")))
finally:server.shutdown();server.server_close()
