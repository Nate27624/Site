"""Exact hosted full77 memory ownership, scoped real browser recovery, not physical RAM/VRAM."""
import functools,http.server,threading,json,pathlib,sys
from playwright.sync_api import sync_playwright
P=pathlib.Path;out=P(sys.argv[2]);out.mkdir()
class Handler(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(P(sys.argv[1]).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}/patch/test/memory.html?softwareCorrectness=1&profile=1"
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]);p=b.new_page(viewport={"width":1280,"height":800});errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
 p.goto(url,timeout=120000)
 p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=120000)
 assert p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR")
 def snap():
  q=p.evaluate("({ledger:window.__memoryLedger(),profile:window.__nativeWorldProfile()})")
  assert not q["ledger"]["unknown"],q["ledger"]["unknown"]
  return q
 initial=snap();assert initial["profile"]["sourceSeal"]["buildCommit"]=="a243fa2a52652c7f24bb9e457c1e0076ef24b420" and initial["profile"]["sourceSeal"]["buildTree"]=="68389cf397873c484bf543e7d0d51bcc89f3bfe3"
 assert initial["ledger"]["totals"]["texture"]>=17777160*4 and initial["profile"]["sourceCounters"]["assetRegistry"]["retainedBitmaps"]==6 and initial["profile"]["sourceCounters"]["assetRegistry"]["bootRetirement"]["sources"]==12
 (out/"initial.json").write_text(json.dumps(initial,indent=2))
 p.evaluate("()=>{const gl=document.querySelector('canvas').getContext('webgl2');window.__memoryLoss=gl.getExtension('WEBGL_lose_context');window.__memoryLoss.loseContext()}")
 p.wait_for_function("document.querySelector('canvas').getContext('webgl2').isContextLost()")
 p.wait_for_function("window.__memoryLedger().totals.texture===undefined",timeout=30000)
 lost=p.evaluate("window.__memoryLedger()");(out/"lost.json").write_text(json.dumps(lost,indent=2))
 p.evaluate("window.__memoryLoss.restoreContext()")
 p.wait_for_function("window.__nativeWorldProfile()?.sourceCounters.recoveryCount===1&&window.__nativeWorldProfile()?.authority.status==='ready'&&!document.querySelector('canvas').getContext('webgl2').isContextLost()",timeout=120000)
 recovered=snap();(out/"recovered.json").write_text(json.dumps(recovered,indent=2))
 assert recovered["ledger"]["totals"]["texture"]>=17777160*4 and recovered["profile"]["sourceCounters"]["assetRegistry"]["retainedBitmaps"]==6 and recovered["profile"]["sourceCounters"]["assetRegistry"]["bootRetirement"]["sources"]==12
 v=recovered["profile"]["viewport"];sx,sy,ox,oy=v["projection"];x=(ox+1087.02*sx)*v["cssWidth"]/v["backingWidth"];y=(oy+146.8*sy)*v["cssHeight"]/v["backingHeight"]
 before=recovered["profile"]["actions"]["hitActions"];p.mouse.move(x,y);p.wait_for_timeout(200);p.mouse.click(x,y)
 p.wait_for_function("n=>window.__nativeWorldProfile().actions.hitActions>n",arg=before,timeout=30000)
 assert not errors,errors
 print("MEMORY",json.dumps({"initial":initial["ledger"]["totals"],"lost":lost["totals"],"recovered":recovered["ledger"]["totals"],"registry":recovered["profile"]["sourceCounters"]["assetRegistry"]["retainedBitmapPixels"]}),flush=True)
 b.close()
server.shutdown()
