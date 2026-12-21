"""The beanbag is retained and the mini TV loop stays in its screen."""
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
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for reduced in ('no-preference', 'reduce'):
            page = browser.new_page(viewport={'width': 1344, 'height': 756}, reduced_motion=reduced)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&v=215')
            screen = page.locator('#layered-mountain-screen')
            seat = page.locator('#layered-lounge-beanbag')
            expect(screen).to_be_visible()
            expect(seat).to_be_visible()
            page.wait_for_function("""() => {
                const art=(id,x,y)=>document.getElementById(id)
                    .getContext('2d').getImageData(x*2,y*2,1,1).data;
                const seat=art('layered-lounge-beanbag',43,27);
                const flame=art('layered-mountain-screen',20,30);
                const bezel=art('layered-mountain-screen',52,25);
                return seat[3]===255&&seat[0]<100&&seat[1]<100&&seat[2]<100
                    &&flame[3]===255&&flame[0]>140&&flame[0]>flame[2]*1.4&&bezel[3]===0;
            }""")
            chair_before = seat.evaluate('c=>c.toDataURL()')
            assert screen.bounding_box()['y'] < seat.bounding_box()['y']
            result = screen.evaluate("""async c=>{
                const frames=new Set();
                for(let i=0;i<10;i++){
                    frames.add(c.toDataURL());
                    await new Promise(r=>setTimeout(r,85));
                }
                return frames.size;
            }""")
            assert (result >= 4 if reduced == 'no-preference' else result == 1), result
            assert seat.evaluate('c=>c.toDataURL()') == chair_before
            assert not errors, errors
            page.close()
        browser.close()
finally:
    server.shutdown()
print('The beanbag stays grounded and the clipped fireside loop respects reduced motion')
