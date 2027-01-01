"""Actual flipped crop transfer proof, exact original monitor source and shaders; no world runtime."""
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import sys,threading,json,base64
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1];OUT=Path(sys.argv[1]).resolve();OUT.mkdir(parents=True,exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
    extensions_map={**SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript"}
    def log_message(self,*a):pass
class Server(ThreadingHTTPServer):daemon_threads=True
r={"scope":"actual same original monitor source and exact retained CRT sampler; no world/performance qualification","strictPass":False,"physicalDeviceVerified":False,"performanceMeasured":False,"releaseGatePass":False}
def save():(OUT/"report.json").write_text(json.dumps(r,indent=2,sort_keys=True))
save();server=Server(("127.0.0.1",0),partial(Handler,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox"])
  p=b.new_page(viewport={"width":960,"height":640});p.goto(f"http://127.0.0.1:{server.server_port}/tools/native-monitor-crop-transfer-probe.html")
  p.wait_for_function("window.__READY||window.__ERROR",timeout=30000);assert p.evaluate("window.__ERROR||null") is None,p.evaluate("window.__ERROR")
  q=p.evaluate("window.__RESULT");b.close()
 for mode,ev in q.pop("evidence").items():
  for k,v in ev.items():
   size=(960,640) if k.endswith("Frame") else (514,191)
   Image.frombytes("RGBA",size,base64.b64decode(v)).transpose(Image.Transpose.FLIP_TOP_BOTTOM).save(OUT/(mode+"-"+k+".png"))
 r.update(q);passing=[mode for mode,x in q["results"].items() if not x["fault"] and len(x["list"])==4 and all(z["raw"]["peak"]==0 and z["composite"]["peak"]==0 and z["outside"]["peak"]==0 for z in x["list"])]
 r["passing"]=passing;r["strictPass"]=bool(passing) and r["restoredStores"]==[0,0,0,False,False]
 save();print(json.dumps(r,indent=2));assert r["strictPass"],"Actual crop-only source-grid transfer not byte-exact"
except BaseException as e:r["error"]=repr(e);save();raise
finally:server.shutdown()
