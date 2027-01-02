"""Actual exact raw pixels and verified transport; real-clock startup and trusted actions."""
import pathlib,functools,http.server,threading,json,time,sys,statistics
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]).resolve();out=P(sys.argv[2]);out.mkdir();
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
http.server.ThreadingHTTPServer.request_queue_size=128
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{server.server_port}";report={"scope":"actual hosted source bytes and startup; no physical FPS","quality":[],"trials":[],"faults":[]}
def save():(out/"report.json").write_text(json.dumps(report,indent=2))
def url(arm,page):return origin+f"/{arm}/test/decode-{page}.html?profile=1&softwareCorrectness=1"+("&parallelDecode=1" if arm=="parallel" else "")
def profile(p):return p.evaluate("__nativeWorldProfile()")
def ready(p):p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=120000);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
def seen(requests,path):return any(x.split("?")[0].endswith("/"+path) for x in requests)
def validate(p,arm,req):
 q=profile(p);assert q["sourceSeal"]["buildCommit"]=="448e341b624381680ef2800ae090a2d57b1b96b8"
 reg=q["sourceCounters"]["assetRegistry"];metrics=reg.get("parallelDecode")
 if arm=="parallel":assert metrics and metrics["limit"]==3 and metrics["maxInFlight"]==3 and metrics["completed"]==metrics["orderedAdoptions"]==reg["decoded"] and metrics["prepareLivePixels"]==0 and metrics["wallMs"]>0,metrics
 else:assert not metrics
 return q
def world(q,x,y):
 v=q["viewport"];sx,sy,ox,oy=v["projection"];return ((ox+sx*x)*v["cssWidth"]/v["backingWidth"],(oy+sy*y)*v["cssHeight"]/v["backingHeight"])
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  for v,dpr in [({"width":1280,"height":800},1),({"width":1536,"height":791},2.5),({"width":800,"height":500},1),({"width":390,"height":844},3)]:
   baseline=None
   for arm in ["serial","parallel"]:
    c=b.new_context(viewport=v,device_scale_factor=dpr);p=c.new_page();req=[];err=[];p.on("request",lambda r:req.append(r.url));p.on("pageerror",lambda e:err.append(str(e)))
    p.goto(url(arm,"quality"));p.wait_for_function("window.__binaryReceipt&&!window.__binaryReceipt.pending||window.__NATIVE_ERROR",timeout=120000);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null");q=validate(p,arm,req);data=p.evaluate("__binaryReceipt");assert not err
    if arm=="serial":baseline=data
    else:assert data==baseline,(data,baseline);report["quality"].append({"viewport":v,"dpr":dpr,"exact":True,"receipt":data})
    c.close();save()
  for arm in ["serial","parallel","parallel","serial","serial","parallel"]:
   c=b.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5);p=c.new_page();req=[];err=[];p.on("request",lambda r:req.append(r.url));p.on("pageerror",lambda e:err.append(str(e)))
   start=time.monotonic();p.goto(url(arm,"normal"),wait_until="domcontentloaded");ready(p);wall=(time.monotonic()-start)*1000;q=validate(p,arm,req)
   # Original trusted gear hit and sofa/geometry path: source hit actions must advance.
   old=q["actions"]["hitActions"];pos=world(q,1125.359375,587.4434375);p.mouse.move(*pos);p.mouse.click(*pos)
   p.wait_for_function("n=>__nativeWorldProfile().actions.hitActions>n",arg=old,timeout=30000)
   assert not err;report["trials"].append({"arm":arm,"wallMs":wall,"entryBoot":q["entryBoot"],"registry":q["sourceCounters"]["assetRegistry"],"trustedHit":True});c.close();save()
  # Inject an actual decoder rejection with real browser decoder in-flight;
  # ensure failure joins and closes all owned bitmaps, with no new decode after rejection.
  c=b.new_context(viewport={"width":1280,"height":800});p=c.new_page()
  p.add_init_script("""(()=>{
   const original=window.createImageBitmap.bind(window),close=ImageBitmap.prototype.close,owned=new WeakSet();const audit=window.__decodeFault={starts:0,open:0,active:0,max:0,fired:false,lateStarts:0};
   ImageBitmap.prototype.close=function(){if(owned.has(this)){owned.delete(this);audit.open--;}return close.call(this);};
   window.createImageBitmap=async(...args)=>{
    audit.starts++;if(audit.fired)audit.lateStarts++;audit.active++;audit.max=Math.max(audit.max,audit.active);
    try{
     if(args[0] instanceof Blob&&args[0].size===1596062&&!audit.fired){audit.fired=true;throw Error("Injected desk decode rejection");}
     const im=await original(...args);owned.add(im);audit.open++;return im;
    }finally{audit.active--;}
   };
  })()""")
  p.goto(url("parallel","normal"));p.wait_for_function("window.__NATIVE_ERROR||window.__NATIVE_READY===true",timeout=120000);error=p.evaluate("window.__NATIVE_ERROR??null");p.wait_for_function("__decodeFault.active===0",timeout=10000);audit=p.evaluate("__decodeFault")
  assert error and "Injected desk decode rejection" in error and audit["fired"] and audit["lateStarts"]==0 and audit["open"]==0 and not p.evaluate("window.__NATIVE_READY===true"),(error,audit)
  report["faults"].append({"fault":"real decoder rejection","error":error,"audit":audit});c.close();save()
  b.close()
 report["passed"]=len(report["quality"])==4 and len(report["trials"])==6 and len(report["faults"])==1
 report["medianStartup"]={arm:statistics.median(t["wallMs"] for t in report["trials"] if t["arm"]==arm) for arm in ["serial","parallel"]};report["parallelDecodeMedianWallMs"]=statistics.median(t["registry"]["parallelDecode"]["wallMs"] for t in report["trials"] if t["arm"]=="parallel");save();print("PARALLEL_DECODE",json.dumps({"quality":report["quality"],"faults":report["faults"],"medianStartup":report["medianStartup"],"parallelDecodeMedianWallMs":report["parallelDecodeMedianWallMs"]},separators=(",",":")));assert report["passed"]
finally:server.shutdown();server.server_close()
