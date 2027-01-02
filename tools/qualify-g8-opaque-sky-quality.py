"""Actual fixed-frame exact comparison, test-only opt-in on same source and sealed assets."""
import pathlib,functools,http.server,threading,json,sys,io
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]).resolve();out=P(sys.argv[2]);out.mkdir()
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
http.server.ThreadingHTTPServer.request_queue_size=128
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{server.server_port}";report={"scope":"actual hosted SwiftShader same exact product opt-in; no physical claim","cases":[]}
def save():(out/"quality.json").write_text(json.dumps(report,indent=2))
def metric(a,b):
 assert a.size==b.size,(a.size,b.size)
 d=ImageChops.difference(a.convert("RGB"),b.convert("RGB"));return max(max(v) for v in d.getextrema())
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  for viewport,dpr,reduced in [({"width":1280,"height":800},1,"no-preference"),({"width":1536,"height":791},2.5,"no-preference"),({"width":800,"height":500},1,"no-preference"),({"width":390,"height":844},3,"no-preference"),({"width":1536,"height":791},2.5,"reduce")]:
   images={};raw={};view={};stats={};case={"viewport":viewport,"dpr":dpr,"reduced":reduced};report["cases"].append(case);save()
   for arm in ("full","culled"):
    c=b.new_context(viewport=viewport,device_scale_factor=dpr,reduced_motion=reduced);p=c.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
    try:
     p.goto(origin+"/test/opaque-quality.html?profile=1&softwareCorrectness=1"+("&skyOpaqueCull=1" if arm=="culled" else ""))
     p.wait_for_function("window.__binaryReceipt&&!window.__binaryReceipt.pending||window.__NATIVE_ERROR",timeout=120000)
     assert not p.evaluate("window.__NATIVE_ERROR??null") and not errors,(p.evaluate("window.__NATIVE_ERROR??null"),errors)
     q=p.evaluate("__nativeWorldProfile()");assert q["sourceSeal"]["buildCommit"]=="8998c4faebee294c9ad7ee3d779b902ce3afc69c" and q["sourceCounters"]["glassSource"]["resident"]
     view[arm]=q["viewport"];raw[arm]=p.evaluate("__binaryReceipt");stats[arm]=q["sourceCounters"]["packedSky"].get("opaqueCull")
     images[arm]={scale:Image.open(io.BytesIO(p.screenshot(scale=scale,animations="disabled"))).copy() for scale in ("css","device")}
     case.update(raw=raw,backing=view,stats=stats);save()
    finally:c.close()
   assert view["full"]==view["culled"] and raw["full"]==raw["culled"],case
   assert stats["full"] is None and stats["culled"]["enabled"],stats
   if viewport["width"] in (1280,1536):
    assert stats["culled"]["cullDraws"]>0 and stats["culled"]["rects"]>0 and stats["culled"]["savedFragments"]>0,stats
    if viewport["width"]==1536:assert stats["culled"]["rects"]==20 and stats["culled"]["savedFragments"]==544768*stats["culled"]["cullDraws"],stats
   else:assert stats["culled"]["cullDraws"]==0 and stats["culled"]["reason"]=="projected-or-minified",stats
   case["peakRGB"]={scale:metric(images["full"][scale],images["culled"][scale]) for scale in ("css","device")};save()
   assert all(n==0 for n in case["peakRGB"].values()),case
   case["passed"]=True;save()
  b.close()
 report["passed"]=True;save();print("OPAQUE_QUALITY",json.dumps(report,separators=(",",":")))
finally:server.shutdown();server.server_close()
