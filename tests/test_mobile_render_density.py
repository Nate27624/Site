"""Phone and Windows profiles use lighter backing stores without changing hit geometry."""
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
    for device,scale in (("phone",1),("desktop",2),("windows",1),("windows-detail",2)):
        mobile=device=="phone"
        page = browser.new_page(
            viewport={"width": 390 if mobile else 1366, "height": 844},
            is_mobile=mobile, has_touch=mobile, device_scale_factor=3 if mobile else 1,
            reduced_motion="reduce")
        if device.startswith("windows"):
            page.add_init_script("""Object.defineProperty(navigator,'platform',{value:'Win32'});
                if(navigator.userAgentData)Object.defineProperty(navigator.userAgentData,'platform',{value:'Windows'});""")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url+("&render=detail" if device=="windows-detail" else ""))
        page.wait_for_selector("#arched-kitchen [data-kitchen-part='refrigerator-door']")
        page.wait_for_function("document.querySelector('#layered-stage').dataset.scenePainted==='true'",timeout=120000)
        assert page.locator("html").get_attribute("data-scene-render")==("light" if scale==1 else "detail")
        assert page.locator("#layered-stage").get_attribute("data-kitchen-preparation")==("prepared-atlas" if scale==1 else "native")
        assert page.locator("#layered-stage").get_attribute("data-furniture-encoding")==("baked" if scale==1 else "native")
        assert page.evaluate("""scale => {
            const $=s=>document.querySelector(s);
            return $('#layered-dome-crown').width===310*scale
                && $('#layered-spillway').width===560
                && $('[data-kitchen-part="refrigerator-door"]').width===106*scale
                && $('[data-motion="clock-face"]').width===34*scale;
        }""", scale)
        if scale==1:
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
        if scale==1:
            page.wait_for_function("""() => [...document.querySelectorAll(
                '#kitchen-sprites img[data-kitchen-part]')].some(img=>img.complete&&img.naturalWidth>0)""")
        if device=="windows":
            stage=page.locator("#layered-stage").bounding_box()
            x,y=stage["x"]+stage["width"]*.54,stage["y"]+stage["height"]*.63
            page.mouse.move(x,y)
            page.wait_for_selector("#layered-player[data-composited-flight]")
            b=page.locator("#layered-player").bounding_box()
            assert abs(b["x"]+15-x)<22 and abs(b["y"]+14-y)<22,b
            page.mouse.move(1,1)
            page.wait_for_selector("body > #layered-player[data-viewport-only]")
            assert page.locator("#layered-player").get_attribute("data-composited-flight") is None
        assert not errors, errors
        page.close()
    browser.close()
print("Phone, Windows, and detail backing sizes; lighter-profile fridge and portal clicks verified.")
