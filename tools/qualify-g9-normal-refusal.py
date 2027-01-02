"""No hardware claims: normal product intentionally refuses actual software GPU."""
import functools,http.server,threading,pathlib,sys,json
from playwright.sync_api import sync_playwright
P=pathlib.Path
root=P(sys.argv[1]).resolve();out=P(sys.argv[2]);out.mkdir()
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
http.server.ThreadingHTTPServer.request_queue_size=128
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  p=b.new_page(viewport={"width":1536,"height":791},device_scale_factor=2.5);requests=[];p.on("request",lambda r:requests.append(r.url))
  p.goto(f"http://127.0.0.1:{server.server_port}/g9/?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
  p.wait_for_function("window.__NATIVE_ERROR||window.__NATIVE_READY===true",timeout=90000)
  err=p.evaluate("window.__NATIVE_ERROR??null");assert err and "HOLD:" in err and not p.evaluate("window.__NATIVE_READY===true"),err
  assert not any("frozen-art-manifest.json" in x or x.endswith("/test/world.json") or x.endswith(".webp") or x.endswith(".bin") for x in requests),requests
  assert p.locator("#scope").is_hidden() and p.locator("#boot-status").is_visible()
  assert "Unable to load the world:" in p.locator("#status").inner_text()
  assert p.url.endswith("/g9/test/native-packed-sky-regression-normal.html?profile=1&softwareCorrectness=1")
  p.screenshot(path=str(out/"normal-refusal.png"));(out/"result.json").write_text(json.dumps({"passed":True,"scope":"actual normal hardware admission refuses software before asset work; no physical device tested","error":err,"requests":requests,"url":p.url},indent=2))
  b.close()
finally:server.shutdown();server.server_close()
