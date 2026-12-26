"""Stationary object and rail surfaces invalidate independently."""
from datetime import datetime,timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright

ROOT=Path(os.getenv('REALM_BUILD_DIR',str(Path(__file__).resolve().parents[1])))
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass

server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        b=p.chromium.launch()
        page=b.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5,reduced_motion='no-preference')
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.clock.install(time=datetime(2026,12,26,12,tzinfo=timezone.utc))
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&debug=1&canvas2d=native&kitchenPresent=canvas',wait_until='domcontentloaded')
        page.wait_for_function("document.querySelector('#layered-stage').dataset.scenePainted==='true'",timeout=120000)
        page.clock.pause_at(datetime(2026,12,26,12,1,tzinfo=timezone.utc))
        box=page.locator('#layered-stage').bounding_box()
        def move(x,y):page.mouse.move(box['x']+x*box['width']/1344,box['y']+y*box['height']/756)
        def park(x,y):
            move(x,y-45);page.clock.run_for(80);move(x,y);page.clock.run_for(1800)
        def state():
            return page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),c=document.querySelector('#layered-player'),
              rail=[...s.querySelectorAll('canvas')].find(c=>c.width===96&&c.height===136&&c.style.zIndex==='2147483647');
              return {profile:s.playerDepthProfile(),mask:c.style.maskImage,paths:[...document.querySelectorAll('#pointer-depth path')].map(p=>p.getAttribute('d')),
                      overlap:c.hasAttribute('data-object-overlap'),railHidden:rail.hidden};
            }""")
        def advance():
            a=state();page.clock.run_for(1000);c=state()
            return a,c,{k:c['profile'][k]-a['profile'][k] for k in ('depthPasses','railPasses','depthSkipped','railSkipped')}
        park(647,447) # stationary books + independently flickering foreground lamp
        a,c,d=advance()
        assert d['depthSkipped']>0 and d['depthPasses']==0 and d['railPasses']>0,d
        assert a['mask'] and a['paths']==c['paths'] and a['overlap']==c['overlap'] and not c['railHidden'],(a,c)
        page.evaluate("document.dispatchEvent(new Event('input'))");page.clock.run_for(34)
        fresh=state()
        assert fresh['profile']['depthPasses']>c['profile']['depthPasses'] and fresh['paths']==c['paths']
        # Restore source visibility without moving the player. A style or
        # image-source notification must invalidate the stationary pose.
        page.evaluate("document.querySelector('#layered-lounge-books').hidden=true");page.clock.run_for(50)
        assert state()['profile']['depthPasses']>fresh['profile']['depthPasses']
        page.evaluate("document.querySelector('#layered-lounge-books').hidden=false");page.clock.run_for(50)
        assert state()['paths']==fresh['paths']
        park(122,398) # moving blossoms, no foreground rail
        a,c,d=advance()
        assert d['depthPasses']>0 and d['railSkipped']>0 and d['railPasses']==0,d
        assert a['railHidden'] and c['railHidden'],(a,c)
        page.evaluate("document.dispatchEvent(new Event('input'))");page.clock.run_for(34)
        assert state()['profile']['railPasses']>c['profile']['railPasses'] and state()['railHidden']
        assert not errors,errors
        b.close()
finally:
    server.shutdown();server.server_close()
print('Independent depth and rail retention preserves active motion and invalidates on unchanged-pose source and input updates.')
