import base64,functools,http.server,json,pathlib,sys,threading
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]);out=P(sys.argv[2]);out.mkdir()
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"]);p=b.new_page()
  p.goto(f"http://127.0.0.1:{server.server_port}/index.html");p.wait_for_function("typeof window.runPortalGpuProof==='function'",timeout=30000)
  r=p.evaluate("runPortalGpuProof()")
  for i,row in enumerate(r.pop("images")):
   for k in ("source","gpu"):(out/f"phase-{i}-{k}.png").write_bytes(base64.b64decode(row[k]))
  (out/"report.json").write_text(json.dumps(r,indent=2));print(json.dumps(r,indent=2))
  b.close();assert r["pass"],"Predeclared separate geometry parity and authored portal visual gate not met"
finally:server.shutdown();server.server_close()
