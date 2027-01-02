"""Actual hosted source-native gear raster comparison (not physical FPS)."""
import functools,http.server,json,pathlib,sys,threading,statistics
from playwright.sync_api import sync_playwright
root,out=map(pathlib.Path,sys.argv[1:]);out.mkdir()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
s=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=s.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
 p=b.new_page();errs=[];p.on("pageerror",lambda e:errs.append(str(e)))
 p.goto(f"http://127.0.0.1:{s.server_port}/index.html")
 p.wait_for_function("()=>window.__gearAffineResult",timeout=120000);q=p.evaluate("__gearAffineResult")
 assert "SwiftShader" in q["renderer"] and not errs
 assert len(q["raster"])==len(q["cels"])==136
 (out/"report.json").write_text(json.dumps(q,indent=2))
 def summary(key):
  rows=q[key];return {k:{"p50":statistics.median(r[k] for r in rows),"worst":max(r[k] for r in rows)} for k in ("mean","p95","p99","max")}
 print("GEAR_AFFINE",json.dumps({"affinePass":q["pass"],"celPass":q["celPass"],"affine":summary("raster"),"cels":summary("cels"),"snapshot":q["snap"]}),flush=True)
 assert q["celPass"],"actual immutable original cel sampling mismatch"
 b.close()
s.shutdown()
