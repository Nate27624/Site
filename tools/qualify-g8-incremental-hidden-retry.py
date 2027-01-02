"""After the exact hidden source gate aborts, prove fresh source transaction on visibility return."""
import functools,http.server,threading,json,pathlib,sys
from playwright.sync_api import sync_playwright
P=pathlib.Path;out=P(sys.argv[2]);out.mkdir()
class Handler(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(P(sys.argv[1]).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]);p=b.new_page(viewport={"width":1280,"height":800})
 p.add_init_script("""(()=>{const proto=WebGL2RenderingContext.prototype,ti=proto.texImage2D,ts=proto.texSubImage2D,old=Object.getOwnPropertyDescriptor(Document.prototype,'hidden').get;let page0=false,flag=false;window.__retryFault={triggered:false};Object.defineProperty(document,'hidden',{configurable:true,get(){return flag||old.call(document);}});proto.texImage2D=function(...a){if(a.length>=9&&a[3]===3695&&a[4]===3340)page0=true;return Reflect.apply(ti,this,a);};proto.texSubImage2D=function(...a){const v=Reflect.apply(ts,this,a);if(page0&&!window.__retryFault.triggered){window.__retryFault.triggered=true;flag=true;}return v;};window.__releaseHidden=()=>{flag=false;document.dispatchEvent(new Event('visibilitychange'));};})()""")
 p.goto(f"http://127.0.0.1:{server.server_port}/patch/test/memory.html?softwareCorrectness=1&profile=1",wait_until="domcontentloaded",timeout=120000)
 p.wait_for_function("window.__retryFault.triggered&&window.__memoryLedger().totals.texture===undefined",timeout=120000)
 parked=p.evaluate("({ready:window.__NATIVE_READY===true,error:window.__NATIVE_ERROR??null,ledger:window.__memoryLedger()})")
 assert not parked["ready"] and not parked["error"],parked
 p.evaluate("window.__releaseHidden()")
 p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=120000)
 assert p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR")
 resumed=p.evaluate("({profile:window.__nativeWorldProfile(),ledger:window.__memoryLedger()})")
 r=resumed["profile"]["sourceCounters"]["assetRegistry"]
 assert resumed["profile"]["sourceSeal"]["buildCommit"]=="44dc7a69e85645e5eb934e6884e0ce7ce657d782" and r["bootRetirement"]=={"sources":12,"pixels":10080055} and r["retainedBitmaps"]==6
 assert resumed["ledger"]["totals"]["texture"]>=17777160*4 and not resumed["ledger"]["unknown"],resumed
 (out/"receipt.json").write_text(json.dumps({"parked":parked,"resumed":resumed},indent=2))
 print("HIDDEN_RETRY",json.dumps({"before":parked["ledger"]["totals"],"after":resumed["ledger"]["totals"],"retirement":r["bootRetirement"]}),flush=True);b.close()
server.shutdown()
