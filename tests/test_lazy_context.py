"""Source 2D contexts may initialize on first native paint, not registration."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Event,Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1];release=Event()
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
    def do_GET(self):
        if '/realm-concept.webp' in self.path:release.wait(45)
        return super().do_GET()
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch()
        page=browser.new_page(viewport={'width':1344,'height':756},reduced_motion='reduce')
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.add_init_script("""(()=>{window.contextCalls={};const get=HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext=function(...args){if(this.id)contextCalls[this.id]=(contextCalls[this.id]||0)+1;return get.apply(this,args)}})()""")
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&prime=lazyvisible',wait_until='domcontentloaded')
        page.wait_for_function("document.querySelectorAll('[data-awaiting-paint]').length>=100")
        ids=['layered-dome-crown','layered-study-books','layered-lab-mat']
        assert page.evaluate("ids=>ids.every(id=>contextCalls[id]===undefined)",ids)
        release.set()
        page.wait_for_function("document.querySelector('#layered-stage').dataset.scenePainted==='true'",timeout=120000)
        assert page.evaluate("ids=>ids.every(id=>contextCalls[id]===1)",ids)
        assert page.evaluate("ids=>ids.every(id=>getComputedStyle(document.getElementById(id)).visibility==='visible')",ids)
        assert not errors,errors
        browser.close()
finally:
    release.set();server.shutdown();server.server_close()
print('Lazy context mode initializes original source contexts exactly once on first paint.')
