"""Production kitchen close-up: fridge continuity, cookware pivots, and controls."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for reduced in ("no-preference", "reduce"):
            page = browser.new_page(viewport={"width": 1365, "height": 900}, reduced_motion=reduced)
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(f"http://127.0.0.1:{server.server_port}/?view=full")
            page.wait_for_selector("#arched-kitchen [data-kitchen-part='refrigerator-door']")
            page.evaluate("""() => {
                window.hitKitchen = (x,y) => {
                    const room=document.querySelector('#arched-kitchen').getBoundingClientRect();
                    document.querySelector('#layered-stage').dispatchEvent(new MouseEvent('click',{
                        bubbles:true,clientX:room.left+(x-42)*room.width/488,
                        clientY:room.top+(y-118)*room.height/388
                    }));
                };
                window.fridgePixels = () => {
                    const c=document.querySelector('#arched-kitchen [data-kitchen-part="refrigerator-door"]');
                    const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
                    return pixels.some((v,i)=>i%4===3&&v>128);
                };
                window.kitchenFrame = id => document.querySelector(
                    '#arched-kitchen [data-kitchen-part="'+id+'"]'
                ).toDataURL();
            }""")
            page.evaluate("hitKitchen(443,417)")
            page.wait_for_timeout(180)
            assert not page.evaluate("fridgePixels()")
            page.evaluate("hitKitchen(460,315)")
            page.wait_for_function("fridgePixels()")
            if reduced == "no-preference":
                page.wait_for_timeout(760)
            # The fully open liner is on the far side of the unchanged hinge.
            result = page.evaluate("""() => {
                const c=document.querySelector('[data-kitchen-part="refrigerator-door"]');
                const g=c.getContext('2d');
                const px=(x,y)=>[...g.getImageData(2*(x-426),2*(y-264),1,1).data];
                return {cavity:px(450,298),liner:px(507,322),past:px(526,315)};
            }""")
            assert result["cavity"][3] == 255 and result["liner"][3] == 255, result
            assert result["past"][3] == 0, result
            # Clicking the open door folds it shut instead of restarting the
            # original snap-open sequence.
            page.evaluate("hitKitchen(513,327)")
            page.wait_for_function("!fridgePixels()", timeout=1600)
            page.evaluate("hitKitchen(359,293)")
            pan = page.locator('[data-kitchen-part="hanging-pan-1"]')
            if reduced == "no-preference":
                page.wait_for_function("Math.abs(parseFloat(document.querySelector('[data-kitchen-part=hanging-pan-1]').style.rotate))>2")
                page.wait_for_function("document.querySelector('[data-kitchen-part=hanging-pan-1]').style.rotate==='0deg'", timeout=4100)
            else:
                assert pan.evaluate("el=>el.style.rotate==='0deg'")
            before = page.evaluate("kitchenFrame('lantern-spill')")
            page.evaluate("hitKitchen(366,220)")
            page.wait_for_function("before=>kitchenFrame('lantern-spill')!==before", arg=before)
            fired = page.evaluate("""() => {
                const stage=document.querySelector('#layered-stage');
                const arch=document.querySelector('#arched-kitchen [data-kitchen-part="gateway-stonework"]');
                const r=arch.getBoundingClientRect();
                let fired=false;
                stage.addEventListener('portal-enter',()=>{fired=true},{once:true});
                stage.dispatchEvent(new MouseEvent('click',{bubbles:true,
                    clientX:r.left+arch.pin.x*r.width/arch.width,
                    clientY:r.top+arch.pin.y*r.height/arch.height
                }));
                return fired;
            }""")
            assert fired, "The brass inlay on the portal pier must remain clickable."
            assert not errors, errors
            page.close()
        browser.close()
finally:
    server.shutdown()
    server.server_close()
print("Fridge front/liner, click-to-close, cookware rest and lantern controls passed in both motion settings.")
