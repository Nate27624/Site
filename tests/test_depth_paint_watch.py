"""Retain the same silhouette at rest without repainting unchanged masks."""
from functools import partial
from datetime import datetime,timezone,timedelta
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
samples={}
try:
    with sync_playwright() as p:
        browser=p.chromium.launch()
        for mode in ('poll','watch'):
            page=browser.new_page(viewport={'width':1344,'height':756})
            errors=[]
            page.on('pageerror',lambda error:errors.append(str(error)))
            route=f'?view=full&render=light&debug=1&depth={mode}'
            page.clock.install(time=datetime(2026,12,21,12,tzinfo=timezone.utc))
            page.goto(f'http://127.0.0.1:{server.server_port}/{route}',wait_until='domcontentloaded')
            page.wait_for_function("document.querySelector('#layered-stage').dataset.roomPainted==='true' && !!window.kitchenRig",timeout=90000)
            page.clock.pause_at(datetime.fromtimestamp(page.evaluate('Date.now()')/1000,tz=timezone.utc)+timedelta(seconds=2))
            box=page.locator('#layered-stage').bounding_box()
            def point(x,y):return box['x']+x*box['width']/1344,box['y']+y*box['height']/756
            mask="getComputedStyle(document.querySelector('#layered-player')).maskImage.includes('pointer-depth')"
            def move_behind(x,y):
                page.mouse.move(*point(x,y-60));page.clock.run_for(80)
                page.mouse.move(*point(x,y));page.clock.run_for(1100)
                assert page.evaluate(mask),(mode,x,y,page.evaluate("document.querySelector('#layered-stage').playerDepthProfile()"))
            move_behind(647,447) # original painted lounge books, away from other animated objects
            page.clock.run_for(500)
            assert page.evaluate(mask)
            before=page.evaluate("document.querySelector('#layered-stage').playerPerformance().framesTotal")
            paths=page.evaluate("[...document.querySelectorAll('#pointer-depth path')].map(p=>p.getAttribute('d'))")
            assert any(paths)
            page.clock.run_for(1000)
            after=page.evaluate("document.querySelector('#layered-stage').playerPerformance().framesTotal")
            print('before/after mask state',mode,page.evaluate("document.querySelector('#layered-stage').playerDepthProfile()"),page.evaluate("document.querySelector('#layered-player').dataset.heading"),[len(p or '') for p in paths],flush=True)
            assert page.evaluate(mask) and paths==page.evaluate("[...document.querySelectorAll('#pointer-depth path')].map(p=>p.getAttribute('d'))"),mode
            samples[mode]=after-before
            print(mode,'static books mask frames:',samples[mode],flush=True)
            # The actual moving tree remains correctly occluding after the
            # player stops; the regular sway-frame notification is preserved.
            move_behind(122,398)
            for _ in range(10):
                page.clock.run_for(34);assert page.evaluate(mask)
            # A genuine foreground rail window is retained at rest.
            page.mouse.move(*point(560,570));page.clock.run_for(80);page.mouse.move(*point(560,625));page.clock.run_for(1100)
            rail="(()=>{const c=[...document.querySelectorAll('#layered-stage canvas')].find(c=>c.width===96&&c.height===136&&c.style.zIndex==='2147483647');return c&&!c.hidden&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((a,i)=>i%4===3&&a>100)})()"
            assert page.evaluate(rail),mode
            page.clock.run_for(800)
            assert page.evaluate(rail)
            page.mouse.move(*point(753,398))
            page.clock.run_for(1000)
            assert page.evaluate("!("+rail+")"),mode
            assert not errors,errors
            page.close()
        browser.close()
    assert samples['poll']>0 and samples['watch']<samples['poll'],samples
finally:
    server.shutdown();server.server_close()
print('Paint-driven depth retains static, moving tree and foreground rail silhouettes.')
