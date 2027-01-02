"""Actual exact raw pixels and verified transport; real-clock startup and trusted actions."""
import pathlib,functools,http.server,threading,json,time,sys,statistics
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]).resolve();out=P(sys.argv[2]);out.mkdir();pins=json.loads((root/"pins.json").read_text());basePaths=list(pins);packedPaths=[x["destination"] for x in pins.values()]
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
http.server.ThreadingHTTPServer.request_queue_size=128
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{server.server_port}";report={"scope":"actual hosted source bytes and startup; no physical FPS","quality":[],"trials":[],"faults":[]}
def save():(out/"report.json").write_text(json.dumps(report,indent=2))
def url(arm,page):return origin+f"/{arm}/test/binary-{page}.html?profile=1&softwareCorrectness=1"+("&packedBinary=1" if arm=="packed" else "")
def profile(p):return p.evaluate("__nativeWorldProfile()")
def ready(p):p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=120000);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
def seen(requests,path):return any(x.split("?")[0].endswith("/"+path) for x in requests)
def validate(p,arm,req):
 q=profile(p);assert q["sourceSeal"]["buildCommit"]=="fbb80eceb930b46c7198abc8b2b2ebb56c17b8a1"
 reg=q["sourceCounters"]["assetRegistry"];b=reg.get("binaryTransport")
 if arm=="packed":
  assert b and b["reads"]==4 and b["encodedBytes"]==58843 and b["rawBytes"]==1007116,b
  assert all(seen(req,x) for x in packedPaths) and not any(seen(req,x) for x in basePaths),req
 else:assert not b and all(seen(req,x) for x in basePaths) and not any(seen(req,x) for x in packedPaths),req
 return q
def world(q,x,y):
 v=q["viewport"];sx,sy,ox,oy=v["projection"];return ((ox+sx*x)*v["cssWidth"]/v["backingWidth"],(oy+sy*y)*v["cssHeight"]/v["backingHeight"])
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  for v,dpr in [({"width":1280,"height":800},1),({"width":1536,"height":791},2.5),({"width":800,"height":500},1),({"width":390,"height":844},3)]:
   baseline=None
   for arm in ["raw","packed"]:
    c=b.new_context(viewport=v,device_scale_factor=dpr);p=c.new_page();req=[];err=[];p.on("request",lambda r:req.append(r.url));p.on("pageerror",lambda e:err.append(str(e)))
    p.goto(url(arm,"quality"));p.wait_for_function("window.__binaryReceipt&&!window.__binaryReceipt.pending||window.__NATIVE_ERROR",timeout=120000);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null");q=validate(p,arm,req);data=p.evaluate("__binaryReceipt");assert not err
    if arm=="raw":baseline=data
    else:assert data==baseline,(data,baseline);report["quality"].append({"viewport":v,"dpr":dpr,"exact":True,"receipt":data})
    c.close();save()
  for arm in ["raw","packed","packed","raw","raw","packed"]:
   c=b.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5);p=c.new_page();req=[];err=[];p.on("request",lambda r:req.append(r.url));p.on("pageerror",lambda e:err.append(str(e)))
   start=time.monotonic();p.goto(url(arm,"normal"),wait_until="domcontentloaded");ready(p);wall=(time.monotonic()-start)*1000;q=validate(p,arm,req)
   # Original trusted gear hit and sofa/geometry path: source hit actions must advance.
   old=q["actions"]["hitActions"];pos=world(q,1125.359375,587.4434375);p.mouse.move(*pos);p.mouse.click(*pos)
   p.wait_for_function("n=>__nativeWorldProfile().actions.hitActions>n",arg=old,timeout=30000)
   assert not err;report["trials"].append({"arm":arm,"wallMs":wall,"entryBoot":q["entryBoot"],"registry":q["sourceCounters"]["assetRegistry"],"trustedHit":True});c.close();save()
  for fault in ["tamper","404"]:
   c=b.new_context(viewport={"width":1280,"height":800});p=c.new_page();req=[];p.on("request",lambda r:req.append(r.url))
   def corrupt(route):
    if fault=="404":route.fulfill(status=404,body="missing");return
    obj=route.fetch();data=bytearray(obj.body());data[0]^=1;route.fulfill(response=obj,body=bytes(data))
   p.route("**/test/packed-binary/gear-hit.bin.zlib",corrupt);p.goto(url("packed","normal"));p.wait_for_function("window.__NATIVE_ERROR||window.__NATIVE_READY===true",timeout=120000)
   error=p.evaluate("window.__NATIVE_ERROR??null");assert error and not p.evaluate("window.__NATIVE_READY===true") and not any(seen(req,x) for x in basePaths),error
   report["faults"].append({"fault":fault,"error":error,"noRawFallback":True});c.close();save()
  b.close()
 report["passed"]=len(report["quality"])==4 and len(report["trials"])==6 and len(report["faults"])==2
 report["medianStartup"]={arm:statistics.median(t["wallMs"] for t in report["trials"] if t["arm"]==arm) for arm in ["raw","packed"]};save();print("BINARY_TRANSPORT",json.dumps({"quality":report["quality"],"faults":report["faults"],"medianStartup":report["medianStartup"]},separators=(",",":")));assert report["passed"]
finally:server.shutdown();server.server_close()
