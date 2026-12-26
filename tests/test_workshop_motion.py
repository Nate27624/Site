"""Repeated taps must not snap the workshop's authored physical motion."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=root))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1280, "height": 800})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(f"http://127.0.0.1:{server.server_port}/?view=full")
        page.wait_for_function("document.querySelector('#layered-stage')?.dataset.roomPainted==='true' && document.querySelector('#layered-lab-core')?.dataset.printModel",timeout=120000)
        stage = page.locator("#layered-stage").bounding_box()

        def point(x, y):
            return (
                stage["x"] + stage["width"] * x / 1344,
                stage["y"] + stage["height"] * y / 756,
            )

        page.evaluate("""() => {
            window.dogTop = function () {
                const c = document.getElementById('layered-lab-puppy');
                const g = c.getContext('2d');
                const scale=c.width/64,rows=Math.floor(31*scale);
                const p = g.getImageData(0, 0, c.width, rows).data;
                for (let y=0;y<rows;y++) {
                    let solid = 0;
                    for (let x=Math.floor(6*scale);x<Math.floor(56*scale);x++) {
                        const i=(y*c.width+x)*4;
                        if (p[i+3]>190 && p[i]+p[i+1]+p[i+2]>250) solid++;
                    }
                    if (solid>4*scale) return y / scale;
                }
                return -1;
            };
        }""")
        page.wait_for_function("dogTop() >= 0")
        idle = page.evaluate("dogTop()")
        page.mouse.click(*point(892, 625))
        page.wait_for_function("y=>dogTop() < y-4.5", arg=idle)
        peak = page.evaluate("dogTop()")
        page.mouse.click(*point(892, 625))
        page.wait_for_timeout(45)
        assert page.evaluate("dogTop()") < peak + 3.3, "repeat click snapped the dog to the table"
        page.wait_for_function("y=>Math.abs(dogTop()-y)<1.5", arg=idle)
        page.wait_for_timeout(300)

        gear = page.locator("#layered-lab-gear")
        wheel = gear.bounding_box()
        page.mouse.click(wheel["x"] + wheel["width"] * .5, wheel["y"] + wheel["height"] * .5)
        # A rotated tooth must not meet the clip boundary. Read every
        # fourth display frame, rather than timing exact animation angles.
        edges = gear.evaluate("""async c => {
            const g = c.getContext('2d');
            const solid = d => d.some((v,i)=> i%4===3 && v>175);
            const poses = new Set();
            for(let i=0;i<27;i++){
                const texels=g.getImageData(0,0,c.width,c.height).data;
                let fingerprint=0;
                for(let k=3;k<texels.length;k+=52)fingerprint=(fingerprint*31+texels[k])|0;
                poses.add(fingerprint);
                if(solid(g.getImageData(0,0,c.width,1).data) ||
                   solid(g.getImageData(0,c.height-1,c.width,1).data) ||
                   solid(g.getImageData(0,0,1,c.height).data) ||
                   solid(g.getImageData(c.width-1,0,1,c.height).data))return false;
                await new Promise(r=>setTimeout(r,48));
            }
            return poses.size>3;
        }""")
        assert edges, "gear did not rotate freely within its raster boundary"
        page.emulate_media(reduced_motion="reduce")
        page.wait_for_timeout(350)
        still = page.evaluate("dogTop()")
        page.mouse.click(*point(892, 625))
        page.wait_for_timeout(330)
        assert page.evaluate("dogTop()") == still, "reduced-motion click moved the dog"
        assert not errors, errors
        browser.close()
    print("Dog returns without repeat-click snapping; flywheel has rotation clearance; reduced motion is still.")
finally:
    server.shutdown()
    server.server_close()
