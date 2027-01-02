"""Actual software refusal with default and opt-in raster; no deployment."""
import functools,http.server,threading,pathlib,sys,json
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]).resolve();out=P(sys.argv[2]);out.mkdir()
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
http.server.ThreadingHTTPServer.request_queue_size=128
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
rows=[]
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  for suffix in ("","&raster=css-native"):
   p=b.new_page(viewport={"width":1536,"height":791},device_scale_factor=2.5);requests=[];p.on("request",lambda r:requests.append(r.url))
   query="?profile=1&softwareCorrectness=1"+suffix
   p.goto(f"http://127.0.0.1:{server.server_port}/g9/"+query,wait_until="domcontentloaded")
   p.wait_for_function("window.__NATIVE_ERROR||window.__NATIVE_READY===true",timeout=90000)
   err=p.evaluate("window.__NATIVE_ERROR??null");assert err and "HOLD:" in err and not p.evaluate("window.__NATIVE_READY===true"),err
   assert not any("frozen-art-manifest.json" in x or x.endswith("/test/world.json") or x.endswith(".webp") or x.endswith(".bin") for x in requests),requests
   assert p.locator("#scope").is_hidden() and p.locator("#boot-status").is_visible()
   assert "Unable to load the world:" in p.locator("#status").inner_text()
   assert p.url.endswith("/g9/test/native-packed-sky-regression-normal.html"+query),p.url
   p.screenshot(path=str(out/("css.png" if suffix else "default.png")));rows.append({"query":query,"error":err,"requests":requests,"url":p.url});p.close()
  b.close()
 (out/"result.json").write_text(json.dumps({"passed":True,"scope":"Both actual normal hardware perspectives refuse software before assets; not physical hardware","rows":rows},indent=2))
finally:server.shutdown();server.server_close()
