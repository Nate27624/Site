import pathlib,http.server,functools,threading,sys,json
from playwright.sync_api import sync_playwright
P=pathlib.Path;root,out=map(P,sys.argv[1:]);out.mkdir()
s=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(root)));threading.Thread(target=s.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"]);p=b.new_page();errors=[]
 p.on("pageerror",lambda e:errors.append(str(e)));p.on("console",lambda m:print(m.text,flush=True))
 p.goto(f"http://127.0.0.1:{s.server_port}/screen-proof.html");p.wait_for_function("window.__result",timeout=120000)
 r=p.evaluate("__result");assert not errors,errors;(out/"report.json").write_text(json.dumps(r,indent=2));print("FINAL",json.dumps(r),flush=True);assert r["pass"],"strict exact source direct data gate";b.close()
s.shutdown()
