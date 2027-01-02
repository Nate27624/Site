"""Exact old and fixed hidden transaction witness (synthetic hide gate; real GL)."""
import functools,http.server,threading,json,pathlib,sys
from playwright.sync_api import sync_playwright
P=pathlib.Path;out=P(sys.argv[2]);out.mkdir()
class Handler(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(P(sys.argv[1]).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start()
pin={"old":"27640ac3cdb54f716be814176faacb468944d128","basefix":"49f9349862e23d2bdbfa90d06c0f3e151e98c1b8","combined":"a243fa2a52652c7f24bb9e457c1e0076ef24b420"}
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
 for arm in pin:
  p=b.new_page(viewport={"width":1280,"height":800})
  p.add_init_script("""(()=>{const proto=WebGL2RenderingContext.prototype,ti=proto.texImage2D,ts=proto.texSubImage2D,old=Object.getOwnPropertyDescriptor(Document.prototype,'hidden').get;let page0=false,flag=false;window.__retryFault={triggered:false};Object.defineProperty(document,'hidden',{configurable:true,get(){return flag||old.call(document);}});proto.texImage2D=function(...a){if(a.length>=9&&a[3]===3695&&a[4]===3340)page0=true;return Reflect.apply(ti,this,a);};proto.texSubImage2D=function(...a){const v=Reflect.apply(ts,this,a);if(page0&&!window.__retryFault.triggered){window.__retryFault.triggered=true;flag=true;}return v;};window.__releaseHidden=()=>{flag=false;document.dispatchEvent(new Event('visibilitychange'));};})()""")
  p.goto(f"http://127.0.0.1:{server.server_port}/{arm}/test/memory.html?softwareCorrectness=1&profile=1",wait_until="domcontentloaded",timeout=120000)
  p.wait_for_function("window.__retryFault.triggered&&window.__memoryLedger().totals.texture===undefined",timeout=120000)
  parked=p.evaluate("({ready:window.__NATIVE_READY===true,error:window.__NATIVE_ERROR??null,ledger:window.__memoryLedger(),lost:document.querySelector('canvas').getContext('webgl2').isContextLost()})")
  assert not parked["ready"] and not parked["error"] and parked["lost"]==(arm=="old"),parked
  p.evaluate("window.__releaseHidden()")
  p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=120000)
  if arm=="old":
   result=p.evaluate("({ready:window.__NATIVE_READY===true,error:String(window.__NATIVE_ERROR),ledger:window.__memoryLedger()})")
   assert not result["ready"] and "Actual software WebGL2 unavailable" in result["error"] and not result["ledger"]["totals"].get("texture",0),result
  else:
   assert p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR")
   result=p.evaluate("({profile:window.__nativeWorldProfile(),ledger:window.__memoryLedger()})");r=result["profile"]["sourceCounters"]["assetRegistry"]
   assert result["profile"]["sourceSeal"]["buildCommit"]==pin[arm] and r["retainedBitmaps"]==6
   assert (r.get("bootRetirement") or {}).get("sources",0)==(12 if arm=="combined" else 0),r
   if arm=="combined":assert r["bootRetirement"]["pixels"]==10080055
   assert result["ledger"]["totals"]["texture"]>=17777160*4 and not result["ledger"]["unknown"],result
  (out/f"{arm}.json").write_text(json.dumps({"parked":parked,"result":result},indent=2))
  print("HIDDEN_RETRY",arm,parked["lost"],parked["ledger"]["totals"],result.get("error"),result["ledger"]["totals"],flush=True);p.close()
 b.close()
server.shutdown()
