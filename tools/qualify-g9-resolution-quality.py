"""Test only: actual CSS/device screenshots at fixed identical authored frame. DPI change is expected in high-DPR desktop arm."""
import pathlib,functools,http.server,threading,json,sys,io
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]).resolve();out=P(sys.argv[2]);out.mkdir()
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
http.server.ThreadingHTTPServer.request_queue_size=128
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{server.server_port}";report={"scope":"Actual hosted rendering, test-only desktop quality budget; no selection or physical claim","cases":[]}
def save():(out/"quality.json").write_text(json.dumps(report,indent=2))
def metric(a,b):
 assert a.size==b.size,(a.size,b.size)
 d=ImageChops.difference(a.convert("RGB"),b.convert("RGB"));split=d.split();mx=ImageChops.lighter(ImageChops.lighter(split[0],split[1]),split[2]);h=mx.histogram();n=sum(h)
 def percentile(q):
  s=0
  for i,c in enumerate(h):
   s+=c
   if s>=n*q:return i
 return {"size":a.size,"meanChannel":sum(i*x for c in split for i,x in enumerate(c.histogram()))/(n*3),"p95PixelMax":percentile(.95),"p99PixelMax":percentile(.99),"changedPct":100*(n-h[0])/n,"over8Pct":100*sum(h[9:])/n,"over20Pct":100*sum(h[21:])/n,"peak":max(i for i,x in enumerate(h) if x)}
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  for viewport,dpr in [({"width":1280,"height":800},1),({"width":1536,"height":791},2.5),({"width":800,"height":500},1),({"width":390,"height":844},3)]:
   images={};raw={};view={}
   for arm in ("serial","parallel"):
    c=b.new_context(viewport=viewport,device_scale_factor=dpr,reduced_motion="no-preference");p=c.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
    p.goto(origin+f"/{arm}/test/decode-quality.html?profile=1&softwareCorrectness=1")
    p.wait_for_function("window.__binaryReceipt&&!window.__binaryReceipt.pending||window.__NATIVE_ERROR",timeout=120000)
    assert not p.evaluate("window.__NATIVE_ERROR??null") and not errors
    q=p.evaluate("__nativeWorldProfile()");assert q["sourceSeal"]["buildCommit"]=="27640ac3cdb54f716be814176faacb468944d128" and q["sourceCounters"]["glassSource"]["resident"] and q["sourceCounters"]["assetRegistry"]["binaryTransport"]["reads"]==4
    view[arm]=[q["viewport"]["backingWidth"],q["viewport"]["backingHeight"]];raw[arm]=p.evaluate("__binaryReceipt")
    images[arm]={scale:Image.open(io.BytesIO(p.screenshot(scale=scale,animations="disabled"))).copy() for scale in ("css","device")}
    c.close()
   differs=viewport["width"]==1536;assert (view["serial"]==[1762,907] and view["parallel"]==[1536,791]) if differs else view["serial"]==view["parallel"]
   if not differs:assert raw["serial"]==raw["parallel"],raw
   stats={scale:metric(images["serial"][scale],images["parallel"][scale]) for scale in ("css","device")}
   if differs:
    for arm in images:
     for scale,img in images[arm].items():img.save(out/f"high-dpr-{arm}-{scale}.png")
   report["cases"].append({"viewport":viewport,"dpr":dpr,"backing":view,"sameAuthoredFrame":raw["serial"]["frame"]==raw["parallel"]["frame"],"raw":raw,"quality":stats});save()
  b.close()
 print("RESOLUTION_QUALITY",json.dumps(report["cases"],separators=(",",":")))
finally:server.shutdown();server.server_close()
