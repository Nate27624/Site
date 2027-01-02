"""Real local HTTP byte pacing for relative cold boot, not physical hardware or network claims."""
import pathlib,functools,http.server,threading,json,time,sys,hashlib,zipfile,statistics
from playwright.sync_api import sync_playwright
P=pathlib.Path;z=P("exact.zip");assert hashlib.sha256(z.read_bytes()).hexdigest()=="bf33fac2cc19e7f777118f0f4ebf1b93cad8e258db3bfb6fdd171ec8220253bd"
with zipfile.ZipFile(z) as f:
 assert all(not P(n).is_absolute() and ".." not in P(n).parts for n in f.namelist());f.extractall("_arms")
root=P("_arms").resolve();out=P("_evidence");out.mkdir();pins=json.loads((root/"pins.json").read_text());report={"scope":"actual hosted browser plus synthetic shared HTTP bandwidth/latency shaping, not user's physical network","trials":[]}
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
def save():(out/"result.json").write_text(json.dumps(report,indent=2))
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  for mbps,lat in [(20,30),(50,20)]:
   for arm in ["raw","packed","packed","raw","raw","packed"]:
    c=b.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5);p=c.new_page();req=[];errors=[];p.on("request",lambda r:req.append(r.url));p.on("pageerror",lambda e:errors.append(str(e)))
    th.reset(mbps*125000,lat/1000);start=time.monotonic()
    p.goto(origin+f"/{arm}/test/binary-normal.html?profile=1&softwareCorrectness=1"+("&packedBinary=1" if arm=="packed" else ""),wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=120000)
    assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null");wall=(time.monotonic()-start)*1000;q=p.evaluate("__nativeWorldProfile()");assert q["sourceSeal"]["buildCommit"]=="fbb80eceb930b46c7198abc8b2b2ebb56c17b8a1" and not errors
    r=q["sourceCounters"]["assetRegistry"].get("binaryTransport");assert (r and r["reads"]==4 and r["encodedBytes"]==58843 and r["rawBytes"]==1007116) if arm=="packed" else not r
    with th.lock:transfer=th.bytes
    report["trials"].append({"arm":arm,"mbps":mbps,"latencyMs":lat,"wallMs":wall,"servedBytesBeforeReady":transfer,"registry":q["sourceCounters"]["assetRegistry"],"entryBoot":q["entryBoot"]});save();c.close()
  b.close()
 report["median"]={f"{rate}:{arm}":statistics.median(t["wallMs"] for t in report["trials"] if t["mbps"]==rate and t["arm"]==arm) for rate in [20,50] for arm in ["raw","packed"]}
 report["medianBytes"]={f"{rate}:{arm}":statistics.median(t["servedBytesBeforeReady"] for t in report["trials"] if t["mbps"]==rate and t["arm"]==arm) for rate in [20,50] for arm in ["raw","packed"]}
 save();print("SHAPED_STARTUP",json.dumps({"median":report["median"],"medianBytes":report["medianBytes"]}))
finally:srv.shutdown();srv.server_close()
