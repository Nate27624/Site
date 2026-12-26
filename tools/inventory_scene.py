"""Snapshot the visible stage, accessible controls and backing surfaces.

Use a real-art production build or the development root. The inventory is
diagnostic metadata, not a substitute for interaction or visual regression
tests. No private browser data is read.
"""
from datetime import datetime, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import argparse
import json
from playwright.sync_api import sync_playwright
from benchmark_scene import complete_scene

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

def inventory(root, output, query="", width=1344, height=756, render="detail", freeze_css=False, dpr=1):
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(root)))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch()
            page=browser.new_page(viewport={"width":width,"height":height},device_scale_factor=dpr,reduced_motion="reduce")
            page.clock.set_fixed_time(datetime(2026,12,21,19,0,tzinfo=timezone.utc))
            page.add_init_script("(()=>{let s=20261221;Math.random=()=>{s=(1664525*s+1013904223)>>>0;return s/4294967296}})()")
            errors=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            editor=root/"src/engine/render/layered-editor.js"
            if editor.is_file():
                # Expose a read-only snapshot for this diagnostic browser
                # only; do not add an introspection hook to the live scene.
                source=editor.read_text()
                needle="const visuals=createVisualRegistry(),objects=visuals.ordered;"
                if needle in source:
                    source=source.replace(needle,needle+"stage.inventoryDefinitions=()=>objects.map(o=>o.definition);",1)
                    page.route("**/src/engine/render/layered-editor.js*",lambda route:
                               route.fulfill(body=source,content_type="text/javascript"))
            page.goto(f"http://127.0.0.1:{server.server_port}/?view=full&render={render}"+("&"+query.lstrip("&?") if query else ""))
            page.wait_for_function("document.querySelector('#layered-stage')?.dataset.roomPainted==='true'",timeout=90000)
            page.wait_for_function("!!window.kitchenRig",timeout=90000)
            # Wait for bistro artwork and actual controls, not an arbitrary load timer.
            page.wait_for_function("!!document.querySelector('#arched-kitchen [data-kitchen-part=gateway-stonework]') && !!document.querySelector('#layered-stage').kitchenStoolSeat",timeout=90000)
            page.wait_for_function("""()=>['kitchen','rug','sofa','coffee-table','workstation','desk-monitors',
                'desk-chair','potted-plant','blossom-tree','koi-pond','stair-rail-left','stair-rail-right',
                'terrace-fence','rocket'].every(id=>{const im=document.getElementById('layered-'+id);
                return !im||im.complete&&im.naturalWidth>0&&!im.hidden;})""",timeout=90000)
            # Fixed-clock visual fixtures need the readiness signal, not
            # a wall-clock PerformanceEntry (the virtual clock may omit it).
            complete_scene(page,timestamp=False)
            if 'batch=live' in query or 'batch=gpu-screen' in query or 'batch=gpu-snap' in query:
                page.wait_for_function("document.querySelector('#layered-stage').liveBatchStats?.().planned===true",timeout=90000)
            if 'batch=dom' in query:
                page.wait_for_function("document.querySelector('#layered-stage').domBatchStats?.().planned===true",timeout=90000)
            if freeze_css:
                page.evaluate("()=>document.getAnimations().forEach(a=>{a.currentTime=0;a.pause()})")
            data=page.evaluate("""()=>{const stage=document.querySelector('#layered-stage');
                const r=stage.getBoundingClientRect();
                const record=e=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e);
                    return {id:e.id||null,tag:e.tagName.toLowerCase(),name:e.getAttribute('aria-label')||e.getAttribute('alt')||e.dataset.layoutId||e.dataset.kitchenPart||e.dataset.sprite||null,
                    bounds:[b.x-r.x,b.y-r.y,b.width,b.height].map(n=>Math.round(n*100)/100),
                    visible:!e.hidden&&s.display!=='none'&&s.visibility!=='hidden'&&b.width>0&&b.height>0,
                    depth:s.zIndex, backing:e instanceof HTMLCanvasElement?[e.width,e.height]:null,
                    parent:e.parentElement.id||null};};
                return {stage:[r.width,r.height],profile:document.documentElement.dataset.sceneRender,
                  authoredBounds:stage.realmDefaults,
                  definitions:stage.inventoryDefinitions?.()||[],
                  visuals:[...stage.querySelectorAll('canvas,img')].map(record),
                  controls:[...stage.querySelectorAll('button,[role=button]')].map(record),
                  kitchenParts:Array.from(window.kitchenRig?.parts||[]).map(p=>({id:p.id,group:p.group,x:p.x,y:p.y,visible:p.visible}))||[]};
            }""")
            assert not errors,errors
            data["fixture"]={"query":query,"width":width,"height":height,"dpr":dpr,"render":render,"cssNormalized":freeze_css}
            output.parent.mkdir(parents=True,exist_ok=True)
            output.write_text(json.dumps(data,indent=2)+"\n")
            print(f"Recorded {len(data['visuals'])} visuals, {len(data['controls'])} stage controls, {len(data['kitchenParts'])} kitchen parts")
            page.screenshot(path=str(output.with_suffix(".png")))
            browser.close()
    finally:
        server.shutdown()
        server.server_close()

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1])
    parser.add_argument("--output",type=Path,default=Path("test-results/scene-inventory.json"))
    parser.add_argument("--query",default="")
    parser.add_argument("--width",type=int,default=1344)
    parser.add_argument("--height",type=int,default=756)
    parser.add_argument("--dpr",type=float,default=1)
    parser.add_argument("--render",choices=["light","detail"],default="detail")
    parser.add_argument("--freeze-css",action="store_true",help="Normalize CSS animations at capture, never in live runtime")
    args=parser.parse_args()
    if not 0<args.dpr<float('inf'):parser.error('DPR must be finite and positive')
    inventory(args.root.resolve(),args.output,args.query,args.width,args.height,args.render,args.freeze_css,args.dpr)
