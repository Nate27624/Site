"""Matched pre/post source-phase synthetic hidden event, real GL and genuine failure checks."""
import functools,http.server,threading,json,pathlib,sys
from playwright.sync_api import sync_playwright
P=pathlib.Path;out=P(sys.argv[2]);out.mkdir()
class Handler(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(P(sys.argv[1]).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start()
pin={"prior":"b93b6d9580d83251f8df9ef8b8ab01886a297eed","patch":"956f64a593b1077ba7449f505e822646fce84e16"};origin=f"http://127.0.0.1:{server.server_port}"
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
 for arm in pin:
  for phase in ["pre","post"]:
   p=b.new_page(viewport={"width":430,"height":740})
   p.add_init_script(script="""(phase=>{const old=Object.getOwnPropertyDescriptor(Document.prototype,'hidden').get;let flag=false;window.__phaseFault={phase,triggered:false};Object.defineProperty(document,'hidden',{configurable:true,get(){return flag||old.call(document);}});window.__stageHideAt=id=>{if(id===phase&&!__phaseFault.triggered){__phaseFault.triggered=true;flag=true;}};window.__releaseHidden=()=>{flag=false;document.dispatchEvent(new Event('visibilitychange'));};})("""+json.dumps(phase)+");")
   p.goto(f"{origin}/{arm}/test/construction.html?softwareCorrectness=1&profile=1",wait_until="domcontentloaded",timeout=120000)
   p.wait_for_function("window.__phaseFault.triggered&&window.__memoryLedger().totals.texture===undefined",timeout=120000)
   parked=p.evaluate("({ready:window.__NATIVE_READY===true,error:window.__NATIVE_ERROR??null,ledger:window.__memoryLedger(),lost:document.querySelector('canvas').getContext('webgl2').isContextLost()})")
   assert not parked["ready"] and not parked["error"] and parked["lost"]==(arm!="patch"),parked
   p.evaluate("window.__releaseHidden()")
   p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=120000)
   if arm!="patch":
    result=p.evaluate("({ready:window.__NATIVE_READY===true,error:String(window.__NATIVE_ERROR),ledger:window.__memoryLedger()})")
    assert not result["ready"] and "Actual software WebGL2 unavailable" in result["error"] and not result["ledger"]["totals"].get("texture",0),result
   else:
    assert p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR")
    result=p.evaluate("({profile:window.__nativeWorldProfile(),ledger:window.__memoryLedger()})");r=result["profile"]["sourceCounters"]["assetRegistry"]
    assert result["profile"]["sourceSeal"]["buildCommit"]==pin[arm] and result["profile"]["sourceSeal"]["buildTree"]=="1f5a69abcf184f1246a1c4399e6daede96e26d84" and r["retainedBitmaps"]==6 and "bootRetirement" not in r
    assert result["ledger"]["totals"]["texture"]>=17777160*4 and not result["ledger"]["unknown"],result
   (out/f"{arm}-{phase}.json").write_text(json.dumps({"parked":parked,"result":result},indent=2))
   print("CONSTRUCTION",arm,phase,parked["lost"],parked["ledger"]["totals"],result.get("error"),result["ledger"]["totals"],flush=True);p.close()
 for mode in ["allocation","context"]:
  p=b.new_page(viewport={"width":1280,"height":800})
  p.add_init_script(script="""(mode=>{const g=WebGL2RenderingContext.prototype,ct=g.createTexture,ti=g.texImage2D;let first=false;window.__constructionFault=false;g.createTexture=function(...a){if(mode==='allocation'&&first&&!__constructionFault){window.__constructionFault=true;return null;}return Reflect.apply(ct,this,a);};g.texImage2D=function(...a){if(a.length>=9&&a[3]===3695&&a[4]===3340)first=true;if(mode==='context'&&first&&a.length>=9&&a[3]===1910&&a[4]===2846&&!__constructionFault){window.__constructionFault=true;this.getExtension('WEBGL_lose_context').loseContext();}return Reflect.apply(ti,this,a);};})("""+json.dumps(mode)+");")
  p.goto(f"{origin}/patch/test/construction.html?softwareCorrectness=1&profile=1",wait_until="domcontentloaded",timeout=120000)
  p.wait_for_function("window.__constructionFault&&!!window.__NATIVE_ERROR",timeout=120000)
  fault=p.evaluate("({ready:window.__NATIVE_READY===true,error:String(window.__NATIVE_ERROR),lost:document.querySelector('canvas').getContext('webgl2').isContextLost(),ledger:window.__memoryLedger()})")
  assert not fault["ready"] and fault["lost"] and not fault["ledger"]["totals"].get("texture",0),fault
  (out/f"fault-{mode}.json").write_text(json.dumps(fault,indent=2));print("GENUINE",mode,fault["error"],fault["ledger"]["totals"],flush=True);p.close()
 b.close()
server.shutdown()
