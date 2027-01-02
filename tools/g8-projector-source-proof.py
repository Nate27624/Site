import functools,http.server,json,pathlib,sys,threading
from playwright.sync_api import sync_playwright
P=pathlib.Path
class Q(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
root=P(".").resolve();(root/"projector-source.html").write_text('<html><body style="margin:0"><script type="module" src="/harness/tools/g8-projector-source-proof.mjs"></script></body></html>')
s=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Q,directory=str(root)));threading.Thread(target=s.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True);p=b.new_page(viewport={"width":1344,"height":756});errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
  p.goto(f"http://127.0.0.1:{s.server_port}/projector-source.html");p.wait_for_function("window.__projectorSource",timeout=60000);r=p.evaluate("__projectorSource");print("PROJECTOR_SOURCE",json.dumps(r));assert r["pass"] and not errors,(r,errors);b.close()
finally:s.shutdown();s.server_close()
