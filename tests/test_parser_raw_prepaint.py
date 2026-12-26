"""Optional parser raw art does not disappear during its own pending decode."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Event,Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1];release=Event()
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
    def do_GET(self):
        if '/layered/raw.webp' in self.path:release.wait(45)
        return super().do_GET()
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch()
        page=browser.new_page(viewport={'width':1344,'height':756},reduced_motion='reduce')
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&prime=parserraw',wait_until='domcontentloaded')
        page.wait_for_function("!!document.querySelector('#layered-stage').dataset.furnitureEncoding")
        result=page.evaluate("""()=>({hidden:document.querySelector('#layered-house').hidden,
          foundation:document.querySelector('#layered-stage').dataset.foundation,
          playerHidden:document.querySelector('#layered-player').hidden})""")
        assert result['hidden'] is False and result.get('foundation') != 'raw' and result['playerHidden'],result
        release.set()
        page.wait_for_function("document.querySelector('#layered-stage').dataset.roomPainted==='true'&&document.querySelector('#layered-stage').dataset.furnitureReady==='true'",timeout=120000)
        assert page.evaluate("!document.querySelector('#layered-house').hidden&&document.querySelector('#layered-stage').dataset.foundation==='raw'")
        assert not errors,errors
        browser.close()
finally:
    release.set();server.shutdown();server.server_close()
print('Parser-prepaint keeps raw graphics present without prematurely enabling scene interaction.')
