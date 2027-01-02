"""Actual native room ownership cleanup and TV persistence audit.
Exact G6 history stage; real trusted TV click and real cross-document unload.
"""
import base64,functools,hashlib,http.server,json,pathlib,sys,threading,traceback
from playwright.sync_api import sync_playwright
from PIL import Image
from io import BytesIO
P=pathlib.Path
BASE="607ee5a03b0454346e5adce69d3cf59b968f63d5"
TREE="4eb9d0fb0820eb7d36d478295e0e3e1c5750be8c"
def need(ok,msg):
    if not ok:raise AssertionError(msg)
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
    def do_GET(self):
        if self.path=="/control":
            self.send_response(200);self.send_header("Content-Type","text/html");self.end_headers();self.wfile.write(b'<!doctype html><title>Control</title>')
        else:super().do_GET()
def main(root,out):
    out.mkdir();prov=json.loads((root/"provenance.json").read_text())
    need(prov["normalBuildCommit"]==BASE and prov["normalBuildTree"]==TREE,"Exact staged commit")
    inv={f.relative_to(root/"world").as_posix():hashlib.sha256(f.read_bytes()).hexdigest() for f in (root/"world").rglob("*") if f.is_file()}
    need(inv==prov["world"]["files"],"Exact stage files")
    result={"build":BASE,"passed":False,"physicalVerified":False,"cases":{}}
    def save():(out/"report.json").write_text(json.dumps(result,indent=2)+"\n")
    srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
    origin=f"http://127.0.0.1:{srv.server_port}";url=origin+"/world/test/cursor.html?softwareCorrectness=1&profile=1"
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx=browser.new_context(viewport={"width":1280,"height":800},device_scale_factor=1)
        page=ctx.new_page();errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        page.add_init_script("""(()=>{const active=new Map(),add=document.addEventListener.bind(document),remove=document.removeEventListener.bind(document);let added=0,removed=0;
document.addEventListener=function(type,fn,opts){if(type==='visibilitychange'&&typeof fn==='function'){const src=String(fn);if(/activeRiff/.test(src)&&/onHidden/.test(src)&&!active.has(fn)){active.set(fn,src.slice(0,240));added++;}}return add(type,fn,opts)};
document.removeEventListener=function(type,fn,opts){if(type==='visibilitychange'&&active.delete(fn))removed++;return remove(type,fn,opts)};
window.__mediaLifecycleWitness=()=>({active:active.size,added,removed});})()""")
        def ready():
            page.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
            need(page.evaluate("window.__NATIVE_READY===true"),"Actual native boot error")
            s=page.evaluate("__EXTRA.snapshot()");seal=page.evaluate("__nativeWorldProfile().sourceSeal")
            need(s["runtime"]["status"]=="ready" and s["witness"]["correctnessOnly"] and seal["buildCommit"]==BASE and seal["buildTree"]==TREE,"Exact native scene ready");return s
        def move(p):
            s=page.evaluate("__EXTRA.snapshot()");v=s["view"];page.mouse.move(v["left"]+p[0]*v["unit"],v["top"]+p[1]*v["unit"])
            page.wait_for_function("p=>{const q=__EXTRA.snapshot(),a=q.rooms['player-room']?.player;return q.runtime.status==='ready'&&a&&Math.hypot(a[0]-p[0],a[1]-p[1])<4;}",arg=p,timeout=10000)
        def capture(name):
            row=page.evaluate("()=>__EXTRA.capture([239,386,55,50])")
            b=base64.b64decode(row["png"].split(",",1)[1]);(out/(name+".png")).write_bytes(b)
            return Image.open(BytesIO(b)).convert("RGB").tobytes()
        try:
          page.goto(url,wait_until="domcontentloaded");ready()
          row=result["cases"]["first"]={"before":page.evaluate("__mediaLifecycleWitness()")};save()
          need(row["before"]=={"active":1,"added":1,"removed":0},"Expected exact one original TV controller listener")
          move([560,340]);on=capture("on")
          s=page.evaluate("__EXTRA.snapshot()");n=s["runtime"]["hitActions"];move([260,403]);page.mouse.down();page.mouse.up()
          page.wait_for_function("n=>localStorage.getItem('personalRealm.loungeTvPower')==='off'&&__EXTRA.snapshot().runtime.hitActions===n+1",arg=n,timeout=10000)
          move([560,340]);off=capture("off");need(on!=off,"Visible TV power action not reflected in actual framebuffer")
          row["offSaved"]=page.evaluate("localStorage.getItem('personalRealm.loungeTvPower')");save()
          # Register after the actual world entry's pagehide listener. Save only
          # aggregate ownership evidence on a genuine non-persisted page exit.
          page.evaluate("""()=>window.addEventListener('pagehide',e=>sessionStorage.setItem('media-proof',JSON.stringify({persisted:e.persisted,...__mediaLifecycleWitness()})),{once:true})""")
          page.goto(origin+"/control",wait_until="load")
          row["after"]=page.evaluate("JSON.parse(sessionStorage.getItem('media-proof'))")
          need(row["after"] and row["after"]["persisted"] is False,"Need genuine non-persisted pagehide")
          row["listenerLeakReproduced"]=row["after"]["active"]==1 and row["after"]["removed"]==0
          page.goto(url,wait_until="domcontentloaded");ready();move([560,340]);reloaded=capture("reloaded-off")
          result["cases"]["reloaded"]={"savedPower":page.evaluate("localStorage.getItem('personalRealm.loungeTvPower')"),"exactOffCrop":off==reloaded,"listener":page.evaluate("__mediaLifecycleWitness()")}
          need(result["cases"]["reloaded"]["savedPower"]=="off" and off==reloaded,"TV setting or exact displayed off crop failed on reload")
          need(not errors,"Page errors");result["passed"]=True
        finally:save();ctx.close();browser.close()
    except Exception as e:result["error"]=str(e);result["trace"]=traceback.format_exc();save()
    finally:srv.shutdown();srv.server_close()
    print(json.dumps(result,indent=2))
    if not result["passed"]:raise SystemExit(1)
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
