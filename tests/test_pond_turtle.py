"""The clipped root is gone, and the turtle can dive once per visit."""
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
url = f'http://127.0.0.1:{server.server_port}/?view=full&v=209'
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for touch in [False, True]:
            viewport = {'width': 390, 'height': 844} if touch else {'width': 1344, 'height': 756}
            page = browser.new_page(viewport=viewport, is_mobile=touch, has_touch=touch,
                                    reduced_motion='reduce' if touch else 'no-preference')
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(url)
            stage = page.locator('#layered-stage')
            shore = page.locator('#layered-tree-roots')
            turtle = page.locator('#layered-pond-turtle')
            flight = page.locator('#layered-pond-turtle-flight')
            button = page.get_by_role('button', name='Make the pond turtle dive')
            raw_button = page.locator('#layered-pond-turtle-hit')
            expect(button).to_be_visible()
            page.wait_for_function("""()=>{
                const img=document.getElementById('layered-blossom-tree'),tree=img.swayCanvas||img;
                return img.naturalWidth>0&&!tree.hidden&&getComputedStyle(tree).visibility==='visible'
                   &&getComputedStyle(tree).display!=='none';
            }""")
            page.wait_for_function("""() => {
                const c=document.getElementById('layered-tree-roots'),g=c.getContext('2d');
                return g.getImageData(72,26,1,1).data[3]===0 &&
                       g.getImageData(48,74,1,1).data[3]>160;
            }""")
            before = turtle.evaluate("c=>c.getContext('2d').getImageData(36,24,1,1).data[3]")
            assert before>200
            expect(shore).to_be_visible()
            expect(stage).to_have_attribute('data-pond-turtle', 'bank')
            expect(flight).to_be_hidden()
            stage.evaluate("""s=>{
                window.turtleStates=[];
                new MutationObserver(()=>window.turtleStates.push(s.dataset.pondTurtle))
                    .observe(s,{attributes:true,attributeFilter:['data-pond-turtle']});
            }""")
            if touch:
                button.tap()
            else:
                button.click()
            expect(stage).to_have_attribute('data-pond-turtle', 'water')
            expect(flight).to_be_hidden()
            expect(raw_button).to_be_hidden()
            assert turtle.evaluate("c=>c.getContext('2d').getImageData(36,24,1,1).data[3]")==0
            assert flight.evaluate("""c=>!c.getContext('2d').getImageData(0,0,c.width,c.height)
                   .data.some((n,i)=>i%4===3&&n>0)""")
            if not touch:
                assert page.evaluate('window.turtleStates.includes("diving")')
            states=page.evaluate('window.turtleStates')
            raw_button.dispatch_event('click')
            assert page.evaluate('window.turtleStates')==states
            expect(stage).to_have_attribute('data-pond-turtle', 'water')
            expect(stage).to_have_attribute('data-pond-frog', 'perched')
            assert not errors,errors
            page.close()
        browser.close()
finally:
    server.shutdown()
print('The clipped root is gone and the turtle dives once with mouse or touch')
