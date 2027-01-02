"""Actual WebGL source plate substitution proof, scoped, no user hardware FPS claim."""
import functools,http.server,json,pathlib,sys,threading,traceback
from playwright.sync_api import sync_playwright
P=pathlib.Path
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
root,out=P(sys.argv[1]),P(sys.argv[2]);out.mkdir()
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"]);p=b.new_page(viewport={"width":1280,"height":800});errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
  p.goto(f"http://127.0.0.1:{srv.server_port}/");p.wait_for_function("typeof window.runThresholdProof==='function'")
  q=p.evaluate("window.runThresholdProof()");q["pageErrors"]=errors
  (out/"report.json").write_text(json.dumps(q,indent=2));print(json.dumps(q,indent=2),flush=True);assert q["pass"] and not errors,"Strict original threshold source replacement gate"
  b.close()
finally:srv.shutdown();srv.server_close()
