"""Distinguish first room paint from complete registered-scene paint."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread,Event
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
requested=Event(); release=Event()
class DelayedRocket(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
    def do_GET(self):
        if urlsplit(self.path).path=='/assets/layered/rocket.webp':
            requested.set()
            if not release.wait(120):
                self.send_error(504);return
        super().do_GET()

server=ThreadingHTTPServer(('127.0.0.1',0),partial(DelayedRocket,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch()
        page=browser.new_page(viewport={'width':1366,'height':768})
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light',wait_until='domcontentloaded')
        assert requested.wait(10),'Expected real rocket artwork request'
        page.wait_for_function("document.querySelector('#layered-stage')?.dataset.roomPainted==='true'",timeout=90000)
        early=page.evaluate("""()=>{const s=document.querySelector('#layered-stage');return {
           room:s.dataset.roomPainted,scene:s.dataset.scenePainted??null,rocket:document.querySelector('#layered-rocket').hidden,
           thruster:s.realmVisualReady('thruster')} }""")
        assert early=={'room':'true','scene':None,'rocket':True,'thruster':False},early
        release.set()
        page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
        final=page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),mark=n=>performance.getEntriesByName(n)[0]?.startTime;
           return {ready:s.realmVisualReady('thruster'),visible:!document.querySelector('#layered-rocket + canvas').hidden,
             scene:mark('realm-scene-painted'),room:mark('realm-room-painted'),
             furniture:mark('realm-furniture-ready'),kitchen:mark('realm-kitchen-ready'),
             markCount:performance.getEntriesByName('realm-scene-painted').length}}""")
        print(early,final,flush=True)
        assert final['ready'] and final['visible'],final
        assert final['scene']>=max(final['room'],final['furniture'],final['kitchen']) and final['markCount']==1,final
        assert not errors,errors
        browser.close()
finally:
    release.set();server.shutdown();server.server_close()
print('First room paint can precede delayed furniture; full-scene mark waits for its registered visual.')
