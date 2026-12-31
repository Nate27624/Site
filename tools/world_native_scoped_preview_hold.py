"""Normal-only scoped preview: strict software hardware hold before all art/runtime work."""
import argparse,functools,http.server,json,re,threading,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright
def require(ok,msg):
    if not ok:raise AssertionError(msg)
class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript"}
    def log_message(self,*args):pass
    def end_headers(self):self.send_header("Cache-Control","no-store");super().end_headers()
    def translate_path(self,path):
        if path.split("?")[0].startswith("/Site/g3/"):return super().translate_path(path.removeprefix("/Site/g3"))
        return super().translate_path("/__not_a_fixture__")
class Server(http.server.ThreadingHTTPServer):daemon_threads=True;request_queue_size=64
PROBE="""(()=>{
const counts={fetch:0,decode:0,imageDecode:0,webgl2:0,otherCanvas:0,offscreen:0,raf:0,alloc:0,upload:0,draw:0,pixelRead:0};
const mark=k=>counts[k]++;
const fetch0=window.fetch;window.fetch=function(...a){mark("fetch");return fetch0.apply(this,a)};
const cb=window.createImageBitmap;window.createImageBitmap=function(...a){mark("decode");return cb.apply(this,a)};
const id=HTMLImageElement.prototype.decode;HTMLImageElement.prototype.decode=function(...a){mark("imageDecode");return id.apply(this,a)};
const hc=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(...a){mark(a[0]==="webgl2"?"webgl2":"otherCanvas");return hc.apply(this,a)};
if(typeof OffscreenCanvas!=="undefined"){const oc=OffscreenCanvas.prototype.getContext;OffscreenCanvas.prototype.getContext=function(...a){mark("offscreen");return oc.apply(this,a)}}
const raf=window.requestAnimationFrame;window.requestAnimationFrame=function(...a){mark("raf");return raf.apply(this,a)};
for(const [n,k] of [["texImage2D","alloc"],["texStorage2D","alloc"],["texSubImage2D","upload"],["drawArrays","draw"],["drawArraysInstanced","draw"],["drawElements","draw"],["readPixels","pixelRead"]]){const p=WebGL2RenderingContext.prototype,f=p[n];p[n]=function(...a){mark(k);return f.apply(this,a)}}
Object.defineProperty(window,"__HOLD_PROOF",{value:()=>({...counts})});
})()"""
def main(root,out):
    out.mkdir();report={"scope":"Strict normal-only hardware gate on hosted software browser, no physical timing or deployment claim","hardwareHoldPass":False,"physicalDeviceVerified":False,"performanceMeasured":False,"releaseQualified":False,"cases":[],"errors":[]}
    server=Server(("127.0.0.1",0),functools.partial(Handler,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
    origin=f"http://127.0.0.1:{server.server_port}";route=origin+"/Site/g3/"
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True)
        for query in ("","?profile=1","?profile=1&softwareCorrectness=1&combinedFixture=1&combinedLifecycle=1&bootDiagnostic=1&decodeStrategy=stream"):
          c=browser.new_context(viewport={"width":1280,"height":720});p=c.new_page();p.add_init_script(PROBE);requests=[];errors=[];p.on("request",lambda req:requests.append(req.url));p.on("pageerror",lambda e:errors.append(str(e)))
          p.goto(route+query,wait_until="domcontentloaded")
          p.wait_for_function("document.querySelector('#status').dataset.state!=='loading'",timeout=90000)
          s=p.evaluate("""()=>({status:document.querySelector('#status').textContent,state:document.querySelector('#status').dataset.state,probe:__HOLD_PROOF(),ui:document.querySelectorAll('#daily-deep-dive').length,profileExport:!!window.__nativeWorldProfile,profileButton:!!document.querySelector('[aria-label="Download native world performance profile JSON"]'),canvases:document.querySelectorAll('canvas').length,diagnosticGlobals:['__MULTI','__MULTI_READY','__MULTI_ERROR'].filter(k=>k in window)})""")
          p.wait_for_timeout(250);later=p.evaluate("__HOLD_PROOF()")
          row={"query":query,"state":s,"later":later,"requests":requests,"pageErrors":errors};report["cases"].append(row);(out/"normal-hold-proof.json").write_text(json.dumps(report,indent=2)+"\n")
          require(s["state"]=="held" and re.search(r"HOLD: (no live WebGL2 context|GPU identity unavailable|software or virtual renderer:|unrecognized GPU:)",s["status"]),"Hosted strict hardware hold not witnessed")
          require(s["probe"]["webgl2"]==1 and all(v==0 for k,v in s["probe"].items() if k!="webgl2") and later==s["probe"],"Normal hardware hold caused art decode/context/RAF/upload/draw/read work")
          require(s["ui"]==0 and not s["profileExport"] and not s["profileButton"] and not s["diagnosticGlobals"] and s["canvases"]==1,"Normal hardware HOLD exposed runtime/diagnostic/duplicate canvas")
          require(set(requests)<={route+query,route+"entry.js",origin+"/favicon.ico"} and route+"entry.js" in requests,"Normal hardware hold fetched art or foreign assets")
          require(not errors,"Unhandled page error "+repr(errors));c.close()
        browser.close()
      report["hardwareHoldPass"]=True
    except Exception as e:report["errors"].append(repr(e));(out/"exception.txt").write_text(traceback.format_exc())
    finally:server.shutdown();server.server_close();(out/"normal-hold-proof.json").write_text(json.dumps(report,indent=2)+"\n")
    return 0 if report["hardwareHoldPass"] else 1
if __name__=="__main__":
    q=argparse.ArgumentParser();q.add_argument("root",type=Path);q.add_argument("out",type=Path);a=q.parse_args();raise SystemExit(main(a.root.resolve(),a.out.resolve()))
