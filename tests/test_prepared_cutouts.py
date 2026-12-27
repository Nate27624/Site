"""Prepared atlas: actual room pixels, all eight source tiles and safe fallback."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright

root=Path(os.environ.get("REALM_BUILD_DIR",Path(__file__).resolve().parents[1])).resolve()
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
baseline_path=os.environ.get("REALM_BASELINE_DIR")
baseline=None
if baseline_path:
    baseline=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(Path(baseline_path).resolve())))
    Thread(target=baseline.serve_forever,daemon=True).start()
keys=["chart","canopy","garden-trail","garden-middle","garden-corner","media-console","rail-strip","rail-posts"]
INIT="""(()=>{
 window.cutoutReads=[];
 const signatures=new Set(['114,54:0,0,114,54','350,240:0,0,350,240','124,91:0,0,124,91','101,71:0,0,101,71','68,90:0,40,68,50','181,171:0,128,70,43','46,8:0,0,46,8']);
 const get=CanvasRenderingContext2D.prototype.getImageData;
 CanvasRenderingContext2D.prototype.getImageData=function(...args){
  const signature=[this.canvas.width,this.canvas.height].join(',')+':'+args.slice(0,4).join(',');
  if(signatures.has(signature))cutoutReads.push(signature);
  return get.apply(this,args);
 };
})()"""
try:
    with sync_playwright() as pw:
        b=pw.chromium.launch()
        for profile in ("light","detail"):
            rows={}
            for mode in ("prepared","missing","native"):
                page=b.new_page(viewport={"width":1280,"height":720},reduced_motion="reduce")
                errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
                page.add_init_script(INIT)
                if mode=="missing":page.route("**/prepared-cutouts/atlas.png*",lambda route:route.abort())
                page.goto(f"http://127.0.0.1:{server.server_port}/?view=full&render={profile}&input=frame&debug=1"+("&perf=native" if mode=="native" else ""),wait_until="domcontentloaded",timeout=120000)
                page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true' && document.querySelector('#layered-stage').dataset.furnitureReady==='true' && Object.keys(document.querySelector('#layered-stage').preparedCutoutStats?.()??{}).length===8", timeout=120000)
                page.wait_for_timeout(350)
                data=page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),ids=['garden-trail','garden-vines','garden-glass','media-console','observatory-rail'];return {modes:s.preparedCutoutStats(),reads:cutoutReads,pixels:Object.fromEntries(ids.map(id=>[id,document.querySelector('#layered-'+id).toDataURL('image/png')]))}}""")
                assert not errors,errors;rows[mode]=data;page.close()
            expected={k:"prepared-png" for k in keys}
            if profile=="detail":expected.update({"rail-strip":"native-fallback","rail-posts":"native-fallback"})
            assert rows["prepared"]["modes"]==expected,{k:rows[k]["modes"] for k in rows}
            assert set(rows["missing"]["modes"].values())=={"native-fallback"}
            assert set(rows["native"]["modes"].values())=={"native"}
            assert len(rows["prepared"]["reads"])==(1 if profile=="detail" else 0),rows["prepared"]["reads"]
            assert len(set(rows["missing"]["reads"]))==7,rows["missing"]["reads"]
            # Prepared versus deliberate missing atlas: same density, scene,
            # original reduced-motion poses and rail source, exact pixels.
            assert rows["prepared"]["pixels"]==rows["missing"]["pixels"],[(k,rows["prepared"]["pixels"][k]==v) for k,v in rows["missing"]["pixels"].items()]
            if baseline:
                page=b.new_page(viewport={"width":1280,"height":720},reduced_motion="reduce")
                page.goto(f"http://127.0.0.1:{baseline.server_port}/?view=full&render={profile}&input=frame&debug=1",wait_until="domcontentloaded",timeout=120000)
                page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true' && document.querySelector('#layered-stage').dataset.furnitureReady==='true' && ['garden-trail','garden-vines','garden-glass','media-console','observatory-rail'].every(id=>document.querySelector('#layered-stage').realmVisualReady(id))",timeout=120000)
                page.wait_for_timeout(350)
                original=page.evaluate("()=>Object.fromEntries(['garden-trail','garden-vines','garden-glass','media-console','observatory-rail'].map(id=>[id,document.querySelector('#layered-'+id).toDataURL('image/png')]))")
                if rows["prepared"]["pixels"]!=original:
                    import base64
                    output=Path(os.environ.get("REALM_CUTOUT_DEBUG_DIR","/tmp/cutout-pixel-diff"));output.mkdir(parents=True,exist_ok=True)
                    for k,v in original.items():
                        if rows["prepared"]["pixels"][k]!=v:
                            (output/f"{profile}-{k}-baseline.png").write_bytes(base64.b64decode(v.split(",",1)[1]))
                            (output/f"{profile}-{k}-candidate.png").write_bytes(base64.b64decode(rows["prepared"]["pixels"][k].split(",",1)[1]))
                assert rows["prepared"]["pixels"]==original,[(k,rows["prepared"]["pixels"][k]==v) for k,v in original.items()]
                page.close()
            print(profile,"exact room parity; original missing/native fallback; readbacks", {k:len(v["reads"]) for k,v in rows.items()},flush=True)
        b.close()
finally:
    server.shutdown();server.server_close()
    if baseline:baseline.shutdown();baseline.server_close()
