"""One normal-route software HOLD guard; verify stale flags cannot enable diagnostics."""
import argparse,functools,http.server,json,pathlib,threading,hashlib
from playwright.sync_api import sync_playwright
class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript"}
    def log_message(self,*a):pass
class Server(http.server.ThreadingHTTPServer):daemon_threads=True
def main(stage,out):
    out.mkdir(parents=True,exist_ok=True)
    rows={line.split("  ",1)[1]:line.split("  ",1)[0] for line in (stage.parent/"stage.sha256").read_text().splitlines()}
    found={f.relative_to(stage.parent).as_posix():hashlib.sha256(f.read_bytes()).hexdigest() for f in stage.rglob("*") if f.is_file()}
    assert len(rows)==100 and rows==found,"Exact downloaded normal stage integrity"
    server=Server(("127.0.0.1",0),functools.partial(Handler,directory=str(stage)));threading.Thread(target=server.serve_forever,daemon=True).start()
    r={"passed":False,"physicalDeviceVerified":False,"performanceMeasured":False,"fullWorld":False,"releaseGatePass":False,"requests":[],"pageErrors":[]}
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        page=browser.new_page(viewport={"width":960,"height":640},device_scale_factor=1)
        page.on("request",lambda q:r["requests"].append(q.url));page.on("pageerror",lambda e:r["pageErrors"].append(str(e)))
        page.add_init_script("""(()=>{let c={fetch:0,decode:0,raf:0,contexts:0,uploads:0,draws:0,readbacks:0,channels:0};const BC=window.BroadcastChannel;if(BC)window.BroadcastChannel=class extends BC{constructor(...a){c.channels++;super(...a);}};function wrap(o,k,n){let f=o[k];o[k]=function(...a){c[n]++;return f.apply(this,a)}}wrap(window,'fetch','fetch');wrap(window,'createImageBitmap','decode');wrap(HTMLImageElement.prototype,'decode','decode');wrap(window,'requestAnimationFrame','raf');wrap(HTMLCanvasElement.prototype,'getContext','contexts');for(let [k,n] of [['texImage2D','uploads'],['texStorage2D','uploads'],['texSubImage2D','uploads'],['drawArrays','draws'],['drawArraysInstanced','draws'],['drawElements','draws'],['drawElementsInstanced','draws'],['bufferData','uploads'],['bufferSubData','uploads'],['readPixels','readbacks']])wrap(WebGL2RenderingContext.prototype,k,n);window.__GUARD_COUNTERS=()=>({...c})})()""")
        url=f"http://127.0.0.1:{server.server_port}/test/native-packed-sky-regression-normal.html?profile=1&softwareCorrectness=1&diagnostic=1&packed=0&eventProfile=1&atlasAB=1&denseLifecycle=1&manual=1&oracle=1&stream=1&denseAtlas=0&worldPointer51=1&includeOrdinaryWorldPointer=0&includeStaticTreeLocator=0&boundedLibraryStencilMarks=0&batchedNativeStrokes=0&strokeBatchAB=1&includeTypedWii=0&includePersistentScreens=0&includeMonitorRaster=0&persistentScreenPilot=1&strokeBatch=0&dog=0&privatePuppyRuntime=0&privatePortalOpening=0&includePlayerExhaust=0&continuity=0&labPuppy=0"
        page.goto(url,wait_until="domcontentloaded");page.wait_for_function("window.__NATIVE_ERROR||window.__NATIVE_READY",timeout=30000)
        r["state"]=page.evaluate("""()=>({error:window.__NATIVE_ERROR,ready:!!window.__NATIVE_READY,profile:!!window.__nativeWorldProfile,fixture:!!window.__MULTI||!!window.__PRIVATE_DIAG||!!window.__SKY_READY||!!window.__SKY_ERROR||!!window.__COMBINED||!!window.__PUPPY||!!window.__EXHAUST_STATUS,counters:window.__GUARD_COUNTERS(),canvas:document.querySelectorAll('canvas').length})""")
        s=r["state"];assert (s["error"]=="Error: HOLD: no live WebGL2 context" or s["error"].startswith("Error: HOLD: software or virtual renderer: ") and "swiftshader" in s["error"].lower()) and not s["ready"] and not s["profile"] and not s["fixture"] and s["canvas"]==1
        assert s["counters"]["contexts"]==1 and all(v==0 for k,v in s["counters"].items() if k!="contexts")
        assert all("/test/native-packed-sky-regression-normal." in u or "/test/native-packed-sky-regression-normal-entry.js" in u or u.endswith("/favicon.ico") for u in r["requests"]) and not r["pageErrors"],r
        r["passed"]=True;browser.close()
    finally:
      (out/"normal-hardware-guard.json").write_text(json.dumps(r,indent=2));server.shutdown()
    if not r["passed"]:raise SystemExit(1)
if __name__=="__main__":
 p=argparse.ArgumentParser();p.add_argument("stage",type=pathlib.Path);p.add_argument("out",type=pathlib.Path);a=p.parse_args();main(a.stage.resolve(),a.out.resolve())
