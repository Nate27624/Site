"""A click on open water feeds the koi, not any other part of the pond."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/?view=full&v=205'

try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for touch in [False, True]:
            viewport = {'width':390,'height':844} if touch else {'width':1344,'height':756}
            page = browser.new_page(viewport=viewport, has_touch=touch, is_mobile=touch)
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(url)
            stage=page.locator('#layered-stage')
            page.wait_for_function("document.querySelector('#layered-koi-pond').style.opacity==='0'")
            r=stage.bounding_box()
            def point(x,y):
                return r['x']+x*r['width']/1344,r['y']+y*r['height']/756
            tap=page.touchscreen.tap if touch else page.mouse.click
            # A tile beside the pond is not a feeding target.
            tap(*point(468,545))
            expect(stage).not_to_have_attribute('data-pond-feeds','1')
            if not touch:
                stage.evaluate("""el=>el.addEventListener('click',()=>{
                    window.playerThrewFood=[...document.querySelector('#layered-player').children]
                        .some(e=>e.tagName.toLowerCase()==='svg'&&e.getAnimations().length>0);
                })""")
                page.mouse.move(*point(298,574))
            tap(*point(298,574))
            expect(stage).to_have_attribute('data-pond-feeds','1')
            if not touch:
                assert page.evaluate('window.playerThrewFood'), 'The cursor should flick food into the pond.'
            expect(stage).to_have_attribute('data-pond-pellets','0',timeout=10000)
            bites=[int(n) for n in stage.get_attribute('data-koi-bites').split(',')]
            assert sum(bites)==5 and all(bites), bites
            assert not errors,errors
            page.close()
        browser.close()
finally:
    server.shutdown()
print('Pond feeding, the player gesture and both koi eating passed on desktop and touch')
