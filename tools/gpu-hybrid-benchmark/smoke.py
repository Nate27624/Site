"""Untimed actual image/draw smoke. Software GL fixture is correctness only."""
import base64,io,json,os,sys
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=sys.argv[1] if len(sys.argv)>1 else "staged"));Thread(target=server.serve_forever,daemon=True).start()
result={"scope":"untimed software correctness fixture; not performance","rows":{},"failures":[]}
def save():Path(sys.argv[2] if len(sys.argv)>2 else "smoke-result.json").write_text(json.dumps(result,indent=2)+"\n")
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(**({"executable_path":os.environ["REALM_CHROME_PATH"]} if os.environ.get("REALM_CHROME_PATH") else {"channel":"chrome"}),headless=True,args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--no-sandbox"])
  pixels={}
  for k in ["canvas","gl","pixi"]:
   page=browser.new_page(viewport={"width":1536,"height":791},device_scale_factor=2.5);errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
   try:
    page.goto(f"http://127.0.0.1:{server.server_port}/test/gpu-slice.html?renderer={k}&manual=1")
    page.wait_for_function("document.querySelector('canvas[data-ready]') && window.slice",timeout=15000)
    feed=page.evaluate("slice.feedPoint")
    poses=[[650,350],[665,350],[680,350],[944.5939851370371,682.45801309825],feed,feed,[420,446],[375,490]]
    stats=[];pixels[k]=[]
    for i,p in enumerate(poses):
     t=i*.2;stats.append(page.evaluate("([t,p,f])=>slice.step(t,p,f)",[t,p,i==4]))
     c=page.locator("canvas").evaluate("c=>c.toDataURL('image/png').split(',')[1]")
     im=Image.open(io.BytesIO(base64.b64decode(c))).convert("RGB")
     pixels[k].append(im)
    assert len({x["stats"]["drive"]["wheel"]["frame"] for x in stats[:3]})>1,"real wheel rotation not exercised"
    assert stats[3]["stats"]["avatarMasked"],"partial furniture mask not exercised"
    assert stats[4]["stats"]["pond"]["feeds"]==1,"actual pond feeding not exercised"
    assert not errors,errors;result["rows"][k]={"stats":[x["stats"] for x in stats],"reports":[{n:v for n,v in x.items() if n!="stats"} for x in stats],"backend":page.evaluate("slice.name"),"gpu":page.evaluate("slice.renderer")}
   except Exception as e:result["failures"].append({"backend":k,"error":str(e),"pageErrors":errors})
   finally:page.close();save()
  browser.close()
  for k in ["gl","pixi"]:
   if k not in pixels or "canvas" not in pixels:continue
   d=[]
   for a,b in zip(pixels["canvas"],pixels[k]):
    delta=ImageChops.difference(a,b)
    d.append({"peak":max(v for _,v in delta.getextrema()),"changedPixels":sum(1 for x in delta.getdata() if x!=(0,0,0))})
   result["rows"].setdefault(k,{})["diff"]=d
   if any(x["peak"]>5 for x in d):result["failures"].append({"backend":k,"error":"pixel parity exceeds 5 RGB","diff":d})
   if result["rows"].get(k,{}).get("stats")!=result["rows"].get("canvas",{}).get("stats"):result["failures"].append({"backend":k,"error":"actual controller state diverged"})
finally:
 server.shutdown();save()
print(json.dumps({"failures":result["failures"],"diff":{k:v.get("diff") for k,v in result["rows"].items()}},indent=2))
assert not result["failures"]
