"""The shore frog changes location exactly once per page visit."""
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
url = f'http://127.0.0.1:{server.server_port}/?view=full&v=204'

try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for reduced, via in [('no-preference', 'mouse'), ('reduce', 'keyboard'), ('reduce', 'touch')]:
            touch = via == 'touch'
            viewport = {'width': 390, 'height': 844} if touch else {'width': 1344, 'height': 756}
            page = browser.new_page(viewport=viewport, reduced_motion=reduced, has_touch=touch, is_mobile=touch)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(url)
            stage = page.locator('#layered-stage')
            raw_hit = page.locator('#layered-pond-frog-hit')
            button = page.get_by_role('button', name='Make the pond frog jump into the water')
            flight = page.locator('#layered-pond-frog-flight')
            perch = page.locator('#layered-pond-frog')
            expect(button).to_be_visible()
            expect(stage).to_have_attribute('data-pond-frog', 'perched')
            expect(flight).to_be_hidden()

            # Watch the state changes so fast machines and reduced motion can
            # reach the pond without tests relying on exact screenshot timing.
            stage.evaluate("""s=>{
                window.frogStates=[];
                const o=new MutationObserver(()=>window.frogStates.push(s.dataset.pondFrog));
                o.observe(s,{attributes:true,attributeFilter:['data-pond-frog']});
            }""")
            if via == 'mouse':
                button.click()
            elif touch:
                button.tap()
            else:
                button.press('Enter')
            expect(stage).to_have_attribute('data-pond-frog', 'water')
            expect(raw_hit).to_be_hidden()
            expect(flight).to_be_visible()
            if reduced != 'reduce':
                assert 'jumping' in page.evaluate('window.frogStates')
                page.wait_for_timeout(700)  # The landing ripples settle after the hop.
            assert perch.evaluate("""c=>{
                const g=c.getContext('2d');
                return g.getImageData(30,20,1,1).data[3]===0&&g.getImageData(28,64,1,1).data[3]>180;
            }"""), 'Frog leaves the rock, not the other way around.'
            assert flight.evaluate("""c=>{
                const g=c.getContext('2d');
                return g.getImageData((378-349)*2,(572-526)*2,1,1).data[3]>150;
            }"""), 'The submerged frog is visible at the waterline.'

            before = flight.evaluate('c=>c.toDataURL()')
            n = len(page.evaluate('window.frogStates'))
            raw_hit.dispatch_event('click')
            b = perch.bounding_box()
            page.mouse.click(b['x'] + b['width']*.5, b['y'] + b['height']*.56)
            assert len(page.evaluate('window.frogStates')) == n
            assert flight.evaluate('c=>c.toDataURL()') == before
            if via == 'mouse':
                page.reload()
                expect(stage).to_have_attribute('data-pond-frog', 'perched')
                expect(button).to_be_visible()
            assert not errors, errors
            page.close()
        browser.close()
finally:
    server.shutdown()
print('Frog hops only once with mouse, keyboard, and touch; reduced motion also passes')
