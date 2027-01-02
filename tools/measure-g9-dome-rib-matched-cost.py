"""Actual ordinary G9 full scene matched successful frame windows, no readback/diagnostic render hooks."""
import functools,http.server,json,pathlib,sys,threading,time,statistics
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]);out=P(sys.argv[2]);out.mkdir()
class Server(http.server.ThreadingHTTPServer):request_queue_size=128
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
server=Server(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{server.server_port}";rows=[]
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  for trial in range(3):
   for arm in (("base","patch") if trial%2==0 else ("patch","base")):
    c=b.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5);p=c.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
    p.goto(f"{origin}/{arm}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000);assert p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR??null")
    prof=lambda:p.evaluate("__nativeWorldProfile()")
    q=prof();assert q["sourceSeal"]["buildCommit"]==("a79769cd45954f1eddf78ba2d142d0ec48264a9d" if arm=="patch" else "27640ac3cdb54f716be814176faacb468944d128")
    p.wait_for_function("n=>__nativeWorldProfile().sourceCounters.frames>=n",arg=q["sourceCounters"]["frames"]+12,polling=100,timeout=60000)
    a=prof();v=a["viewport"];sx,sy,ox,oy=v["projection"];point=((ox+700*sx)*v["cssWidth"]/v["backingWidth"],(oy+100*sy)*v["cssHeight"]/v["backingHeight"])
    p.mouse.move(*point);a=prof();start=time.monotonic();p.mouse.click(*point)
    p.wait_for_function("n=>__nativeWorldProfile().sourceCounters.frames>=n",arg=a["sourceCounters"]["frames"]+48,polling=100,timeout=120000)
    elapsed=time.monotonic()-start;z=prof();r=z["sourceCounters"]["observatoryRoofMotion"].get("ribs")
    assert not errors and not p.evaluate("window.__NATIVE_ERROR??null")
    delta=z["sourceCounters"]["frames"]-a["sourceCounters"]["frames"];assert 48<=delta<=55
    if arm=="patch":assert r["activeUploads"]>0 and r["activeBytes"]==r["activeUploads"]*159744 and r["marks"]==r["samples"]
    row={"trial":trial,"arm":arm,"source":z["sourceSeal"]["buildCommit"],"elapsedS":elapsed,"frames":delta,"wallMsPerSubmittedFrame":elapsed*1000/delta,"profiler":z["profiler"],"sourceCounters":{"calls":z["sourceCounters"]["calls"]-a["sourceCounters"]["calls"],"ribs":r},"actions":z["actions"]}
    rows.append(row);print("DOME_MATCHED_COST",json.dumps(row),flush=True);(out/"report.json").write_text(json.dumps(rows,indent=2));c.close()
  b.close()
finally:server.shutdown();server.server_close()
