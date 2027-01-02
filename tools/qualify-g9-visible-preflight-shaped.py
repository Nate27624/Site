"""Real local HTTP byte pacing for relative cold boot, not physical hardware or network claims."""
import pathlib,functools,http.server,threading,json,time,sys,hashlib,zipfile,statistics
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]).resolve();out=P(sys.argv[2]);out.mkdir(exist_ok=True);report={"scope":"Actual hosted browser, controlled shared HTTP bandwidth/latency; not physical Windows","trials":[]}
class Throttle:
 def __init__(self):self.lock=threading.Lock();self.bps=2500000;self.latency=.030;self.next=0.;self.bytes=0
 def reset(self,bps,latency):
  with self.lock:self.bps=bps;self.latency=latency;self.next=time.monotonic();self.bytes=0
 def write(self,out,data):
  with self.lock:
   now=time.monotonic();start=max(now,self.next);end=start+len(data)/self.bps;self.next=end;self.bytes+=len(data)
  time.sleep(max(0,end-time.monotonic()));out.write(data)
th=Throttle()
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
 def do_GET(self):time.sleep(th.latency);super().do_GET()
 def copyfile(self,source,outputfile):
  try:
   while data:=source.read(32768):th.write(outputfile,data)
  except (BrokenPipeError,ConnectionResetError):pass
http.server.ThreadingHTTPServer.request_queue_size=128
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{srv.server_port}"
def save():(out/"shaped.json").write_text(json.dumps(report,indent=2))
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  for mbps,lat in [(20,60),(50,40)]:
   for arm in ["serial","parallel","parallel","serial","serial","parallel"]:
    c=b.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5);p=c.new_page();req=[];errors=[];p.on("request",lambda r:req.append(r.url));p.on("pageerror",lambda e:errors.append(str(e)))
    th.reset(mbps*125000,lat/1000);start=time.monotonic()
    p.goto(origin+f"/{arm}/test/decode-normal.html?profile=1&softwareCorrectness=1"+("&parallelPreflight=1" if arm=="parallel" else ""),wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=120000)
    assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null");wall=(time.monotonic()-start)*1000;q=p.evaluate("__nativeWorldProfile()");assert q["sourceSeal"]["buildCommit"]=={"serial":"27640ac3cdb54f716be814176faacb468944d128","parallel":"99b2b0cab139beb4ad04adedbffb7f38f95aa5bd"}[arm] and not errors
    r=q["sourceCounters"]["assetRegistry"].get("binaryTransport");assert r and r["reads"]==4 and r["encodedBytes"]==58843 and r["rawBytes"]==1007116
    marks={m["name"] for m in q["entryBoot"]["phaseMarks"]}; assert q["entryBoot"]["rejectedMarks"]==0 and (("preflight-batch-fetch" in marks)==(arm=="parallel"))
    with th.lock:transfer=th.bytes
    report["trials"].append({"arm":arm,"mbps":mbps,"latencyMs":lat,"wallMs":wall,"servedBytesBeforeReady":transfer,"registry":q["sourceCounters"]["assetRegistry"],"entryBoot":q["entryBoot"]});save();c.close()
  b.close()
 report["median"]={f"{rate}:{arm}":statistics.median(t["wallMs"] for t in report["trials"] if t["mbps"]==rate and t["arm"]==arm) for rate in [20,50] for arm in ["serial","parallel"]}
 report["medianBytes"]={f"{rate}:{arm}":statistics.median(t["servedBytesBeforeReady"] for t in report["trials"] if t["mbps"]==rate and t["arm"]==arm) for rate in [20,50] for arm in ["serial","parallel"]}
 save();print("SHAPED_VISIBLE_PREFLIGHT",json.dumps({"median":report["median"],"medianBytes":report["medianBytes"]}))
finally:srv.shutdown();srv.server_close()
