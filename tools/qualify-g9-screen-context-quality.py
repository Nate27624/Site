"""Strict same-frame raw and browser compositor gate before any timing trial. Test-only context hint, current source unchanged."""
import pathlib,functools,http.server,threading,json,sys,io
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]).resolve();out=P(sys.argv[2]);out.mkdir()
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
http.server.ThreadingHTTPServer.request_queue_size=128
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{server.server_port}";report={"scope":"Actual software browser same source and frame, only forced CPU Canvas2D screen context hint in isolated test bundle","cases":[],"passed":False}
def save():(out/"report.json").write_text(json.dumps(report,indent=2))
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  for w,h,dpr,rev in [(1280,800,1,30),(1536,791,2.5,30),(800,500,1,30),(390,844,3,30),(1536,791,2.5,90),(1536,791,2.5,180)]:
   data={};imgs={};witness={}
   for arm in ("serial","parallel"):
    c=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr);p=c.new_page()
    p.goto(origin+f"/{arm}/test/decode-quality.html?profile=1&softwareCorrectness=1&qualityRevision={rev}")
    p.wait_for_function("window.__binaryReceipt&&!window.__binaryReceipt.pending||window.__NATIVE_ERROR",timeout=180000)
    assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
    q=p.evaluate("__nativeWorldProfile()"); s=q["sourceSeal"];assert s["buildCommit"]=="7906be3f5bf07f394fe7525b568d51b862a7c9a5" and s["buildTree"]=="f4028b878d53c599bdfb0d4b95688f9b26604ef8" and s["entryRevision"].endswith("-test-only-cpu-screen-context")==(arm=="parallel")
    assert q["sourceCounters"]["assetRegistry"]["binaryTransport"]["reads"]==4 and q["sourceCounters"]["persistentScreens"]["monitorPaints"]>0 and q["sourceCounters"]["persistentScreens"]["crtPaints"]>0
    data[arm]=p.evaluate("__binaryReceipt");witness[arm]=p.evaluate("window.__screenCpuProof??null");assert bool(witness[arm])==(arm=="parallel")
    imgs[arm]=Image.open(io.BytesIO(p.screenshot(scale="device",animations="disabled"))).convert("RGB").copy();c.close()
   d=ImageChops.difference(imgs["serial"],imgs["parallel"]);hists=[x.histogram() for x in d.split()];n=imgs["serial"].width*imgs["serial"].height
   row={"view":[w,h,dpr],"revision":rev,"rawExact":data["serial"]==data["parallel"],"frameCommandExact":all(data["serial"][k]==data["parallel"][k] for k in ("frame","command")),"compositorExact":d.getbbox() is None,"changedChannels":sum(n-h[0] for h in hists),"peak":max(i for h in hists for i,x in enumerate(h) if x),"witness":witness,"hashes":data}
   report["cases"].append(row);save();print("CPU_SCREEN_QUALITY",json.dumps(row,separators=(",",":")),flush=True)
  browser.close()
 report["passed"]=all(r["rawExact"] and r["frameCommandExact"] and r["compositorExact"] for r in report["cases"]);save();assert report["passed"],"CPU context hint altered source or presentation; held, no performance pilot"
finally:server.shutdown();server.server_close()
