"""Matched cold startup, exact sequential preflight observer with registry serial on both. Real software browser, descriptive timings, no hardware FPS."""
import pathlib,functools,http.server,threading,json,time,sys,statistics
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]).resolve();out=P(sys.argv[2]);out.mkdir()
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
http.server.ThreadingHTTPServer.request_queue_size=128
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{server.server_port}";report={"scope":"software hosted, cold browser contexts, no physical FPS; sequential baseline is exact 956f test-only with registry flag false, candidate selected default no query","trials":[],"faults":[]}
def save():(out/"report.json").write_text(json.dumps(report,indent=2))
def url(arm):return origin+("/prior/test/serial-cold.html" if arm=="prior" else "/patch/test/g7-coalesce.html")+"?profile=1&softwareCorrectness=1"
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  for arm in ["prior","patch","patch","prior","prior","patch"]:
   c=b.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5);p=c.new_page();err=[];p.on("pageerror",lambda e:err.append(str(e)))
   start=time.monotonic();p.goto(url(arm),wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=120000);wall=(time.monotonic()-start)*1000
   assert p.evaluate("window.__NATIVE_READY===true") and not err,p.evaluate("window.__NATIVE_ERROR")
   q=p.evaluate("__nativeWorldProfile()");reg=q["sourceCounters"]["assetRegistry"];boot=q["entryBoot"];marks=[m["name"] for m in boot["phaseMarks"]]
   assert q["sourceSeal"]["buildCommit"]=={"prior":"956f64a593b1077ba7449f505e822646fce84e16","patch":"9ae2b17bd72836667eaaa46df336bc378e1ebcc7"}[arm] and q["sourceSeal"]["buildTree"]=={"prior":"1f5a69abcf184f1246a1c4399e6daede96e26d84","patch":"32e664da16cfb66e696e1eb12b7d9462c14424c1"}[arm]
   assert "parallelDecode" not in reg and reg["decoded"]==68 and boot["rejectedMarks"]==0 and boot["preflightAttempts"]==1
   assert ("preflight-batch-fetch" in marks)==(arm=="patch") and ("preflight-batch-decode" in marks)==(arm=="patch")
   report["trials"].append({"arm":arm,"wallMs":wall,"entryBoot":boot,"registry":reg});c.close();save()
  observer="""(()=>{const real=window.createImageBitmap.bind(window),close=ImageBitmap.prototype.close,open=new Set();let starts=0,active=0,failed=false,late=0;
  ImageBitmap.prototype.close=function(){open.delete(this);return close.call(this)};
  window.__preflightObserver=()=>({starts,active,open:open.size,failed,late});
  window.createImageBitmap=async(...args)=>{if(failed)late++;const n=++starts;active++;try{const im=await real(...args);open.add(im);if(window.__injectDecode&&n===2){im.close();failed=true;throw Error("Injected visible decode failure")}return im;}finally{active--;}};
  })()"""
  for mode in ["tamper","decode"]:
   c=b.new_context(viewport={"width":1280,"height":800});p=c.new_page();req=[];p.on("request",lambda r:req.append(r.url));p.add_init_script(observer)
   if mode=="tamper":p.route("**/test/world.json",lambda r:r.fulfill(status=200,content_type="application/json",body='{"tampered":true}'))
   else:p.add_init_script("window.__injectDecode=true")
   p.goto(url("patch"),wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_ERROR||window.__NATIVE_READY",timeout=90000)
   error=p.evaluate("window.__NATIVE_ERROR??null");obs=p.evaluate("__preflightObserver()")
   assert error and not p.evaluate("window.__NATIVE_READY===true"),(error,obs)
   assert not any("/test/packed-binary/" in x for x in req),(req,error)
   if mode=="tamper":assert "Unpinned" in error and obs["starts"]==obs["active"]==obs["open"]==0,(error,obs)
   else:assert "Injected visible decode failure" in error and obs["failed"] and obs["starts"]>=2 and obs["active"]==obs["open"]==obs["late"]==0,(error,obs)
   report["faults"].append({"mode":mode,"error":error,"observer":obs});c.close();save()

  b.close()
 report["medianStartup"]={arm:statistics.median(t["wallMs"] for t in report["trials"] if t["arm"]==arm) for arm in ["prior","patch"]}
 report["medianEntryVisible"]={arm:statistics.median(t["entryBoot"]["visibleToFirstSubmissionWallMs"] for t in report["trials"] if t["arm"]==arm) for arm in ["prior","patch"]}
 save();print("UNIFIED_PREFLIGHT",json.dumps({"medianStartup":report["medianStartup"],"medianEntryVisible":report["medianEntryVisible"],"faults":report["faults"]}));assert len(report["trials"])==6 and len(report["faults"])==2
finally:server.shutdown();server.server_close()
