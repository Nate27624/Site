"""Actual focused monitor crop fault proof; no resize/static rerun."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import sys,hashlib,json,threading
from playwright.sync_api import sync_playwright
INIT=r"""(()=>{
 const original=WebGL2RenderingContext.prototype.texSubImage2D;
 let fault=null,attempts=0,injectedAt=null;
 window.__INJECT_MONITOR_CROP=()=>{const s=window.__COMBINED.snapshot();fault={submitted:s.runtime.submitted,screen:s.backend.persistentScreens,actor:s.backend.sharedActorTransaction,typed:s.backend.typedGestures,frames:s.backend.frames};return fault;};
 window.__FAULT_MONITOR=()=>({attempts,injectedAt});
 WebGL2RenderingContext.prototype.texSubImage2D=function(...a){
  if(fault&&a.length===9&&a[8]?.width===514&&a[8]?.height===191){attempts++;if(attempts===2){injectedAt=attempts;return original.apply(this,[0,...a.slice(1)]);}}
  return original.apply(this,a);
 };
})();"""
class Handler(SimpleHTTPRequestHandler):
    extensions_map={**SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript"}
    def log_message(self,*a):pass
class Server(ThreadingHTTPServer):daemon_threads=True
def sha(b):return hashlib.sha256(b).hexdigest()
def main(stage,out):
    out.mkdir(parents=True,exist_ok=True)
    inv=json.loads((stage/"combined-inventory.json").read_bytes());assert all(sha((stage/p).read_bytes())==v for p,v in inv["rows"].items())
    r={"scope":"actual GL invalid enum on crop 2, post-abort accepted metadata and no frame","physicalDeviceVerified":False,"releaseQualified":False,"strictPass":False,"errors":[]}
    def save():(out/"report.json").write_text(json.dumps(r,indent=2,sort_keys=True))
    save();server=Server(("127.0.0.1",0),partial(Handler,directory=str(stage)));threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f"http://127.0.0.1:{server.server_port}/test/native-provisional-combined-actual.html?dog=1&softwareCorrectness=1&monitorCrops=1"
    try:
      with sync_playwright() as pw:
        b=pw.chromium.launch(headless=True,args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox"])
        c=b.new_context(viewport={"width":960,"height":640},device_scale_factor=1,reduced_motion="no-preference");p=c.new_page();p.add_init_script("localStorage.setItem('personalRealm.loungeTvPower','off');"+INIT);p.on("pageerror",lambda e:r["errors"].append(str(e)))
        p.goto(url,wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY||window.__NATIVE_ERROR",timeout=60000);assert p.evaluate("window.__NATIVE_ERROR||null") is None
        p.wait_for_function("()=>window.__COMBINED.snapshot().backend.persistentScreens.monitorUploads>=5",timeout=30000)
        before=p.evaluate("()=>window.__INJECT_MONITOR_CROP()");p.wait_for_function("()=>!!window.__NATIVE_ERROR",timeout=10000)
        result=p.evaluate("()=>({error:window.__NATIVE_ERROR,combined:window.__COMBINED.snapshot(),injection:window.__FAULT_MONITOR()})")
        fault=result["combined"]["combinedFailure"];after=fault["actorSnapshot"];r.update({"before":before,"injection":result["injection"],"after":{"screen":after["persistentScreens"],"actor":after["sharedActorTransaction"],"typed":after["typedGestures"],"frames":after["frames"],"submitted":result["combined"]["runtime"]["submitted"],"submittedBeforeThrow":fault["submittedBeforeThrow"]},"error":result["error"]});save()
        # The original actor transaction checks once after the batch; bad crop #2
        # can be followed by one attempted crop #3, never accepted revision or frame.
        assert result["injection"]=={"attempts":3,"injectedAt":2}
        assert "GL error 0x500 after shared dirty batch" in result["error"]
        assert r["after"]["submitted"]==r["after"]["submittedBeforeThrow"]==before["submitted"] and after["frames"]==before["frames"]
        s=after["persistentScreens"];old=before["screen"]
        for k in ["monitorUploads","monitorTransferCalls","monitorBytes","crtUploads","crtBytes","commits"]:assert s[k]==old[k],(k,s,old)
        assert (s["textureCount"],s["monitorRevision"],s["crtSerial"])==(0,None,None)
        for k in ["frames","acceptedBytes"]:assert after["sharedActorTransaction"][k]==before["actor"][k],k
        assert after["typedGestures"]["uploads"]==before["typed"]["uploads"]
        assert after["typedGestures"]["committedLanes"]==0
        r["strictPass"]=not r["errors"];save();assert r["strictPass"]
        c.close();b.close()
    except BaseException as e:r["failure"]=repr(e);save();raise
    finally:server.shutdown()
if __name__=="__main__":main(Path(sys.argv[1]).resolve(),Path(sys.argv[2]).resolve())
