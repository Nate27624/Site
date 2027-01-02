"""Matched full-scene normal route hosted CPU/submission comparison; not physical FPS."""
import functools,http.server,json,pathlib,sys,threading,time,statistics
from playwright.sync_api import sync_playwright
P=pathlib.Path
class Server(http.server.ThreadingHTTPServer):request_queue_size=128
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
def main(root,out):
 out.mkdir();rows=[]
 srv=Server(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{srv.server_port}"
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for trial in range(4):
    for arm in (("base","patch") if trial%2==0 else ("patch","base")):
     c=b.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5);p=c.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
     p.goto(f"{origin}/{arm}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
     assert p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR??null")
     def prof():return p.evaluate("__nativeWorldProfile()")
     p.wait_for_timeout(500);a=prof()
     start=time.monotonic()
     for k in range(80):
      x=500+((k*37)%320);y=400+((k*19)%180);p.mouse.move(x,y);p.wait_for_timeout(25)
     p.wait_for_timeout(2000);z=prof()
     assert not errors and not p.evaluate("window.__NATIVE_ERROR??null"),errors
     a0,z0=a["sourceCounters"],z["sourceCounters"]
     row=dict(trial=trial,arm=arm,elapsed=time.monotonic()-start,source=z["sourceSeal"]["buildCommit"],profiler=z["profiler"],gpuElapsed=z.get("gpuElapsed"),counterDelta={k:z0[k]-a0[k] for k in ("frames","calls","uploads","uploadedPixels","geometryBytes")},roof=z0.get("observatoryRoofMotion"))
     rows.append(row);print("ROOF_COST",json.dumps(row),flush=True);(out/"report.json").write_text(json.dumps(rows,indent=2));c.close()
   b.close()
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
