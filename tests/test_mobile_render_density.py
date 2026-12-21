"""Small touch screens should not carry the desktop canvas backing sizes."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


class Context:
    def __init__(self):
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), partial(
            Quiet, directory=str(Path(__file__).resolve().parents[1])))
    def __enter__(self):
        Thread(target=self.server.serve_forever, daemon=True).start()
        return f"http://127.0.0.1:{self.server.server_port}/?view=full"
    def __exit__(self, *_):
        self.server.shutdown()
        self.server.server_close()


with Context() as url, sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    for mobile in (True, False):
        page = browser.new_page(
            viewport={"width": 390 if mobile else 1366, "height": 844},
            is_mobile=mobile, has_touch=mobile, device_scale_factor=3 if mobile else 1,
            reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        page.wait_for_selector("#arched-kitchen [data-kitchen-part='refrigerator-door']")
        scale=1 if mobile else 2
        assert page.evaluate("""scale => {
            const $=s=>document.querySelector(s);
            return $('#layered-dome-crown').width===310*scale
                && $('#layered-spillway').width===560
                && $('[data-kitchen-part="refrigerator-door"]').width===106*scale
                && $('[data-motion="clock-face"]').width===34*scale;
        }""", scale)
        if mobile:
            page.evaluate("""() => {
                const stage=document.querySelector('#layered-stage');
                const kitchen=document.querySelector('#arched-kitchen');
                window.tapAtlas=(x,y)=>{
                    const r=kitchen.getBoundingClientRect();
                    stage.dispatchEvent(new MouseEvent('click',{bubbles:true,
                        clientX:r.left+(x-42)*r.width/488,clientY:r.top+(y-118)*r.height/388}));
                };
                window.fridgeOpen=()=>{
                    const c=kitchen.querySelector('[data-kitchen-part="refrigerator-door"]');
                    return c.getContext('2d').getImageData(24,34,1,1).data[3]>160;
                };
                window.portalFired=false;
                stage.addEventListener('portal-enter',()=>portalFired=true);
            }""")
            page.evaluate("tapAtlas(460,315)")
            page.wait_for_function("fridgeOpen()")
            page.evaluate("tapAtlas(513,327)")
            page.wait_for_function("!fridgeOpen()")
            page.evaluate("""() => {
                const stone=document.querySelector('#arched-kitchen [data-kitchen-part="gateway-stonework"]');
                const r=stone.getBoundingClientRect(),{x,y}=stone.pin;
                document.querySelector('#layered-stage').dispatchEvent(new MouseEvent('click',{
                    bubbles:true,clientX:r.left+x*r.width/stone.width,clientY:r.top+y*r.height/stone.height
                }));
            }""")
            assert page.evaluate("portalFired"), "Raster density must not move the portal hit target"
        assert not errors, errors
        page.close()
    browser.close()
print("Compact and desktop backing sizes, phone fridge, and portal click verified.")
