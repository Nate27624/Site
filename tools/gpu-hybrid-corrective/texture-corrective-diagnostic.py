"""Pixel diagnostics only; no timing or performance claims. Preserve raw screenshots."""
import base64,io,json,os,sys,math
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
root=Path(sys.argv[1]);out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=root));Thread(target=server.serve_forever,daemon=True).start()
report={"scope":"software GL correction diagnostic only, no timing or release claim; original direct Canvas is absolute reference","rows":{},"failures":[],"strictOriginalReferenceFailures":[]}
def save():(out/"texture-diagnostic.json").write_text(json.dumps(report,indent=2)+"\n")
def capture(page,path):
 b=base64.b64decode(page.locator("canvas").evaluate("c=>c.toDataURL('image/png').split(',')[1]"))
 path.write_bytes(b);return Image.open(io.BytesIO(b)).convert("RGB")
def compare(a,b,name):
 d=ImageChops.difference(a,b);d.save(out/(name+"-delta.png"));hist=[0]*256;channels=[]
 for px in d.getdata():hist[max(px)]+=1
 for c in d.split():channels.append({"histogram":c.histogram(),"peak":c.getextrema()[1]})
 n=a.width*a.height
 def loc(q):return next(i for i in range(256) if sum(hist[:i+1])>=n*q)
 samples=[]
 for x,y in [(a.width//2,a.height//2),(0,0),(min(a.width-1,16),min(a.height-1,16)),(min(a.width-1,17),min(a.height-1,17)),(a.width-1,a.height-1)]:
  samples.append({"xy":[x,y],"canvas":a.getpixel((x,y)),"other":b.getpixel((x,y))})
 return {"n":n,"peak":max(i for i,v in enumerate(hist) if v),"p50":loc(.5),"p95":loc(.95),"p99":loc(.99),"above1":sum(hist[2:]),"above5":sum(hist[6:]),"above10":sum(hist[11:]),"above20":sum(hist[21:]),"histogram":hist,"channels":channels,"samples":samples}
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel="chrome",headless=True,args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--no-sandbox"])
  allimages={}
  for kind in ["canvas","gl","pixi","gl-coverage"]:
   page=browser.new_page(viewport={"width":1536,"height":791},device_scale_factor=2.5);errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
   try:
    page.goto(f"http://127.0.0.1:{server.server_port}/test/gpu-corrective-diagnostic.html?renderer={kind}")
    page.wait_for_function("window.diag&&document.querySelector('canvas[data-ready]')",timeout=20000)
    allimages[kind]={};report["rows"][kind]={"backend":page.evaluate("diag.backend"),"renderer":page.evaluate("diag.renderer"),"cases":{}}
    for key in page.evaluate("diag.keys"):
     report["rows"][kind]["cases"][key]=page.evaluate("k=>diag.run(k)",key)
     allimages[kind][key]=capture(page,out/(kind+"-"+key+".png"))
    for decoded in (False,True):
     if decoded or kind=="gl-coverage":
      url=f"http://127.0.0.1:{server.server_port}/test/gpu-corrected-slice.html?renderer={kind}&manual=1"+("&decoded-sky=1" if decoded else "")
     else:url=f"http://127.0.0.1:{server.server_port}/test/gpu-slice.html?renderer={kind}&manual=1"
     page.goto(url)
     page.wait_for_function("window.slice&&document.querySelector('canvas[data-ready]')",timeout=20000)
     feed=page.evaluate("slice.feedPoint")
     for i,p in enumerate([[650,350],[665,350],[680,350],[944.5939851370371,682.45801309825],feed,feed,[420,446],[375,490]]):
      state=page.evaluate("([i,p])=>slice.step(i*.2,p,i===4)",[i,p])
      if i in (0,3,4):
       key=("decoded-" if decoded else "direct-")+"actual-pose-"+str(i)
       report["rows"][kind]["cases"][key]=state["stats"]
       allimages[kind][key]=capture(page,out/(kind+"-"+key+".png"))
    assert not errors,errors
   except Exception as e:report["failures"].append({"kind":kind,"error":str(e),"pageErrors":errors})
   finally:page.close();save()
  browser.close()
  report["comparisons"]={}
  for a,b in [("canvas","gl"),("canvas","pixi"),("gl","pixi"),("canvas","gl-coverage"),("gl","gl-coverage")]:
   if a not in allimages or b not in allimages:continue
   report["comparisons"][a+"-"+b]={key:compare(im,allimages[b][key],a+"-"+b+"-"+key) for key,im in allimages[a].items() if key in allimages[b]}
  if "canvas" in allimages and "gl-coverage" in allimages:
   report["absoluteOriginalCanvasComparisons"]={}
   for i in (0,3,4):
    orig="direct-actual-pose-"+str(i);dec="decoded-actual-pose-"+str(i)
    for arm,key in [("canvas",dec),("gl-coverage",orig),("gl-coverage",dec),("pixi",dec)]:
     name="original-canvas-"+arm+"-"+key;v=compare(allimages["canvas"][orig],allimages[arm][key],name);report["absoluteOriginalCanvasComparisons"][name]=v
     if arm=="gl-coverage" and v["peak"]>5:report["strictOriginalReferenceFailures"].append({"case":name,"arm":arm,"variant":"decoded" if key.startswith("decoded") else "direct","peak":v["peak"],"above5":v["above5"]})
     if report["rows"]["canvas"]["cases"][orig]!=report["rows"][arm]["cases"][key]:report["strictOriginalReferenceFailures"].append({"case":name,"arm":arm,"variant":"decoded" if key.startswith("decoded") else "direct","stateDivergence":True})
   report["oldCanvasVsCommonDecodedSky"]=compare(allimages["canvas"]["actual-sky-scaled"],allimages["canvas"]["actual-sky-common-scaled"],"original-canvas-common-decoded-sky")
finally:server.shutdown();save()
print(json.dumps({"failures":report["failures"],"summary":{pair:{key:{n:v for n,v in rec.items() if n in ["peak","p95","p99","above5","above20"]} for key,rec in cases.items()} for pair,cases in report.get("comparisons",{}).items()}},indent=2))
report["variantPass"]={variant:not report["failures"] and sum(1 for k in report.get("absoluteOriginalCanvasComparisons",{}) if "gl-coverage-"+variant in k)==3 and not any(f.get("arm")=="gl-coverage" and f.get("variant")==variant for f in report["strictOriginalReferenceFailures"]) for variant in ("direct","decoded")}
save()
assert any(report["variantPass"].values()) and not report["failures"]
