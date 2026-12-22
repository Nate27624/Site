"""Compare first render, frame times and canvas workload with actual artwork.
Use identical viewport, browser, machine and test path for each revision.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import argparse
import json
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

def run(root, output, profiles):
    output.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", 0),
                                 partial(Quiet, directory=str(root)))
    Thread(target=server.serve_forever, daemon=True).start()
    data = {}
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            for name in profiles:
                mobile = name == "phone"
                viewport = {"width": 390, "height": 844} if mobile else {"width":1366,"height":768}
                page = browser.new_page(viewport=viewport, device_scale_factor=2 if mobile else 1,
                                        is_mobile=mobile, has_touch=mobile)
                if name == "windows":
                    page.add_init_script("Object.defineProperty(navigator,'platform',{value:'Win32'})")
                errors = []
                page.on("pageerror", lambda e: errors.append(str(e)))
                # Measure actual frame gaps before navigation, including startup.
                page.add_init_script("""window.__realmTrace={gaps:[],last:0};function sample(t){
                    const s=window.__realmTrace;if(s.last)s.gaps.push(t-s.last);s.last=t;requestAnimationFrame(sample)}
                    requestAnimationFrame(sample);""")
                page.goto(f"http://127.0.0.1:{server.server_port}/?view=full")
                page.wait_for_function("document.querySelector('#layered-stage')?.dataset.roomPainted==='true'", timeout=90000)
                page.wait_for_function("!!window.kitchenRig", timeout=60000)
                page.wait_for_timeout(250)
                initial=page.evaluate("""()=>({start:performance.getEntriesByName('realm-room-painted')[0].startTime,
                    maxGap:Math.max(0,...window.__realmTrace.gaps), count:window.__realmTrace.gaps.length})""")
                page.evaluate("window.__realmTrace.gaps=[]")
                page.wait_for_timeout(1800)
                idle=page.evaluate("window.__realmTrace.gaps.slice()")
                page.evaluate("window.__realmTrace.gaps=[]")
                r = page.locator("#layered-stage").bounding_box()
                for i in range(30):
                    u=.32+(i%15)/15*.32
                    v=.58+(i%2)*.08
                    page.mouse.move(r["x"]+r["width"]*u,r["y"]+r["height"]*v)
                page.wait_for_timeout(500)
                moving=page.evaluate("window.__realmTrace.gaps.slice()")
                def stats(gaps):
                    if not gaps:return {"frames":0}
                    ordered=sorted(gaps)
                    return {"frames":len(gaps),"fps":round(1000*len(gaps)/sum(gaps),1),
                            "p95_ms":round(ordered[int(.95*(len(ordered)-1))],2),
                            "max_ms":round(max(gaps),2)}
                surfaces=page.evaluate("""()=>{const cs=[...document.querySelectorAll('#layered-stage canvas')].filter(
                    c=>!c.hidden&&getComputedStyle(c).visibility!=='hidden');
                    return {count:cs.length,pixels:cs.reduce((n,c)=>n+c.width*c.height,0),
                    profile:document.documentElement.dataset.sceneRender}}""")
                data[name]={"startup":initial,"idle":stats(idle),"pointer":stats(moving),"canvases":surfaces,"errors":errors}
                page.mouse.move(0,0)
                page.emulate_media(reduced_motion="reduce")
                page.wait_for_timeout(500)
                page.screenshot(path=str(output/f"{name}.png"))
                page.close()
                print(name,json.dumps(data[name]),flush=True)
                assert not errors, errors
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    (output/"metrics.json").write_text(json.dumps(data,indent=2)+"\n")

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1])
    p.add_argument("--output",type=Path,default=Path("test-results/benchmark"))
    p.add_argument("--profile",choices=["desktop","windows","phone"],action="append")
    args=p.parse_args()
    run(args.root.resolve(),args.output,args.profile or ["desktop","windows","phone"])
