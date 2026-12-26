"""Blank canvas surfaces stay out of composition until their original draw."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread,Event
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1];release=Event()
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
    def do_GET(self):
        if '/realm-concept.webp' in self.path:release.wait(40)
        return super().do_GET()
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch()
        page=browser.new_page(viewport={'width':1344,'height':756})
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&prime=visible',wait_until='domcontentloaded')
        page.wait_for_function("document.querySelectorAll('[data-awaiting-paint]').length>=100")
        assert page.evaluate("[...document.querySelectorAll('[data-awaiting-paint]')].every(c=>getComputedStyle(c).visibility==='hidden')")
        assert not page.evaluate("document.querySelector('#layered-stage').hasAttribute('data-room-painted')")
        release.set()
        page.wait_for_function("document.querySelector('#layered-stage').dataset.roomPainted==='true'",timeout=120000)
        assert page.evaluate("[...document.querySelectorAll('[data-awaiting-paint]')].every(c=>c.hidden)")
        assert page.evaluate("getComputedStyle(document.querySelector('#layered-windmill')).visibility==='visible'&&getComputedStyle(document.querySelector('#layered-spillway')).visibility==='visible'")
        assert not errors,errors
        browser.close()
finally:
    release.set();server.shutdown();server.server_close()
print('Blank canvas layer resources held until native paint; visible scene reveals with original order.')
