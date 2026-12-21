"""The sky fills the window while the original art and inputs stay in frame."""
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
        page = browser.new_page(viewport={'width':1344,'height':756})
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&v=229')
        sky=page.locator('#layered-sky')
        page.wait_for_function("document.querySelector('#layered-sky').naturalWidth>0")
        for w,h in [(1344,756),(1920,540),(390,844),(844,390),(768,1024),(360,360)]:
            page.set_viewport_size({'width':w,'height':h})
            page.wait_for_function('''() => {
                const s=document.getElementById('layered-sky'),box=s.getBoundingClientRect();
                const stage=document.getElementById('layered-stage').getBoundingClientRect();
                const canvas=document.getElementById('layered-world').getBoundingClientRect();
                const near=(a,b)=>Math.abs(a-b)<1;
                return near(box.left,0)&&near(box.top,0)&&near(box.right,innerWidth)
                    &&near(box.bottom,innerHeight)&&getComputedStyle(s).objectFit==='cover'
                    &&near(canvas.width,innerWidth)&&near(canvas.height,innerHeight)
                    &&near(stage.width/1344,stage.height/756)
                    &&near(stage.left,Math.max(0,(innerWidth-stage.width)/2))
                    &&near(stage.top,Math.max(0,(innerHeight-stage.height)/2))
                    &&stage.right<=innerWidth+1&&stage.bottom<=innerHeight+1
                    &&document.documentElement.scrollWidth===innerWidth
                    &&document.documentElement.scrollHeight===innerHeight;
            }''')
            expect(page.get_by_role('button',name='Sit on beanbag')).to_be_in_viewport()
            expect(page.locator('#hud summary')).to_be_in_viewport()
            if w==390:
                page.mouse.move(220,83)
                expect(page.locator('#layered-player')).to_have_attribute('data-viewport-only','')
        browser.close()
finally:
    server.shutdown()
print('The sky covers portrait, square, standard and ultrawide windows without clipping the house')
