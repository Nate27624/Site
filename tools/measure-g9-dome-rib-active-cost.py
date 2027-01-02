"""Identity-only normal route full scene, actual click, no proof hooks."""
import functools,http.server,json,pathlib,sys,threading
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]);out=P(sys.argv[2]);out.mkdir()
class Server(http.server.ThreadingHTTPServer):request_queue_size=128
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
server=Server(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{server.server_port}"
report=[]
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  for trial in range(3):
   for arm in (("base","patch") if trial%2==0 else ("patch","base")):
    c=b.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5);p=c.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
    p.goto(f"{origin}/{arm}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000);assert p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR??null")
    prof=lambda:p.evaluate("__nativeWorldProfile()")
    p.wait_for_timeout(600);a=prof();v=a["viewport"];sx,sy,ox,oy=v["projection"];point=((ox+700*sx)*v["cssWidth"]/v["backingWidth"],(oy+100*sy)*v["cssHeight"]/v["backingHeight"])
    p.mouse.move(*point);p.mouse.click(*point)
    if arm=="patch":
     p.wait_for_function("__nativeWorldProfile().sourceCounters.observatoryRoofMotion.ribs.activeUploads>0",timeout=30000)
     p.wait_for_function("__nativeWorldProfile().sourceCounters.observatoryRoofMotion.ribs.allocatedPixels===0&&__nativeWorldProfile().sourceCounters.observatoryRoofMotion.ribs.activeUploads>0",timeout=60000)
    else:p.wait_for_timeout(3000)
    z=prof();r=z["sourceCounters"]["observatoryRoofMotion"].get("ribs")
    if arm=="patch":assert r["activeUploads"]>0 and r["activeBytes"]==r["activeUploads"]*159744 and r["allocatedBytes"]==0
    assert not errors and not p.evaluate("window.__NATIVE_ERROR??null")
    row={"trial":trial,"arm":arm,"source":z["sourceSeal"]["buildCommit"],"profiler":z["profiler"],"sourceCounters":{"frames":z["sourceCounters"]["frames"]-a["sourceCounters"]["frames"],"calls":z["sourceCounters"]["calls"]-a["sourceCounters"]["calls"],"ribs":r},"actions":z["actions"]}
    report.append(row);print("DOME_ACTIVE_COST",json.dumps(row),flush=True);(out/"report.json").write_text(json.dumps(report,indent=2));c.close()
  b.close()
finally:server.shutdown();server.server_close()
