"""The frog carries its compressed pose into takeoff rather than snapping sprites."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(reduced_motion='reduce')
        code = (root / 'src/engine/render/layered-editor.js').read_text()
        code = code.replace("frogHit.addEventListener('click',event=>{",
                            "window.frogMotionTest=paintFrogFlight;frogHit.addEventListener('click',event=>{", 1)
        page.route('**/src/engine/render/layered-editor.js*', lambda route:
                   route.fulfill(body=code, content_type='text/javascript'))
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full')
        page.locator('#layered-pond-frog-hit').wait_for(state='visible')
        data = page.evaluate("""()=>{
            const canvas=document.getElementById('layered-pond-frog-flight');
            const g=canvas.getContext('2d');
            return [0,.03,.07,.105,.114,.12,.126,.134,.15,.20,.31,.48,.67].map(t=>{
                frogMotionTest(t);
                const {width:w,height:h}=canvas;
                const pixels=g.getImageData(0,0,w,h).data;
                let x=0,y=0,n=0;
                for(let i=3;i<pixels.length;i+=4){
                    if(pixels[i]<150)continue;
                    const k=(i-3)/4;
                    x+=k%w;y+=Math.floor(k/w);n++;
                }
                return {x:x/n/2,y:y/n/2,n};
            });
        }""")
        assert all(frame['n'] > 100 for frame in data), data
        for before, after in zip(data[3:8], data[4:9]):
            dx, dy = before['x'] - after['x'], before['y'] - after['y']
            assert dx * dx + dy * dy < 16, (before, after)
        assert data[-1]['x'] < data[0]['x'] - 35, data
        assert min(frame['y'] for frame in data[9:12]) < data[0]['y'] - 12, data
        browser.close()
finally:
    server.shutdown()
print('Frog crouches and launches with continuous position at the takeoff seam')
