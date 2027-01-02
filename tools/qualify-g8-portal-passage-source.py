"""Actual WebGL2 software source comparator, no real hardware FPS claim."""
import pathlib,sys,json,base64,functools,http.server,threading
from playwright.sync_api import sync_playwright
P=pathlib.Path
root=P(sys.argv[1]);out=P(sys.argv[2]);out.mkdir()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  p=b.new_page(viewport={"width":1400,"height":862});p.goto(f"http://127.0.0.1:{server.server_port}/")
  p.wait_for_function("typeof window.comparePassage==='function'")
  q=p.evaluate("comparePassage()");(out/"report.json").write_text(json.dumps(q,indent=2));print(json.dumps(q,indent=2))
  for x in q["rows"]:
   for arm in ("src","gpu"):
    data=p.locator(f'[id="{arm}-{x["age"]}"]').evaluate("e=>e.toDataURL('image/png').split(',')[1]")
    (out/f'{arm}-{x["age"]}.png').write_bytes(base64.b64decode(data))
  b.close();assert q["pass"],"Original passage visual/alpha gate failed"
finally:server.shutdown();server.server_close()
