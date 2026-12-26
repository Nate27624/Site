"""An unchanged floor shadow survives live depth refresh without repaint."""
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
        page.add_init_script("""(()=>{let paints=0;const c=CanvasRenderingContext2D.prototype,original=c.clearRect;
          c.clearRect=function(...args){if(this.canvas.id==='layered-player-fx')paints++;return original.apply(this,args)};
          window.resetFloorPaints=()=>{paints=0};window.floorPaints=()=>paints;
        })()""")
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&debug=1&canvas2d=native&kitchenPresent=canvas',wait_until='domcontentloaded')
        page.wait_for_function("document.querySelector('#layered-stage').dataset.scenePainted==='true'",timeout=120000)
        page.clock.pause_at(datetime(2026,12,26,12,1,tzinfo=timezone.utc))
        box=page.locator('#layered-stage').bounding_box()
        def move(x,y):page.mouse.move(box['x']+x*box['width']/1344,box['y']+y*box['height']/756)
        def park():
            move(647,402);page.clock.run_for(80);move(647,447);page.clock.run_for(1800)
        def state():
            return page.evaluate("""()=>{const fx=document.querySelector('#layered-player-fx'),c=document.querySelector('#layered-player');
              return {hidden:fx.hidden,style:fx.style.cssText,w:fx.width,h:fx.height,shadow:c.dataset.shadowSurface,
                      png:fx.hidden?null:fx.toDataURL(),playerHidden:c.hidden};
            }""")
        park()
        first=state()
        assert not first['hidden'] and not first['playerHidden'] and first['shadow']=='upper'
        page.evaluate('resetFloorPaints()')
        before=page.evaluate("document.querySelector('#layered-stage').playerPerformance().framesTotal")
        page.clock.run_for(1000)
        after=page.evaluate("document.querySelector('#layered-stage').playerPerformance().framesTotal")
        assert after>before, 'Live foreground must keep refreshing'
        assert page.evaluate('floorPaints()')==0
        assert state()==first, 'Retaining must not change any floor-shadow pixels or placement'
        # Restoring a context invalidates its backing pixels, even if the pose is unchanged.
        page.evaluate("document.querySelector('#layered-player-fx').dispatchEvent(new Event('contextrestored'))")
        page.clock.run_for(34)
        assert page.evaluate('floorPaints()')>=1 and state()==first
        # A genuine fast floor route emits exhaust; it must not be retained.
        page.evaluate('resetFloorPaints()')
        particle_frames=0
        for i in range(32):
            move(380+i*6,559);page.clock.run_for(17)
            particle_frames+=page.evaluate("""()=>{const c=document.querySelector('#layered-player-fx');
                return Number(c.dataset.fire||0)+Number(c.dataset.smoke||0)>0;
            }""")
        assert particle_frames>0 and page.evaluate('floorPaints()')>0
        page.evaluate("window.dispatchEvent(new Event('blur'))");page.clock.run_for(50)
        assert state()['hidden']
        park()
        assert not state()['hidden'] and not state()['playerHidden']
        assert not errors,errors
        b.close()
finally:
    server.shutdown();server.server_close()
print('Live depth refresh leaves unchanged shadows intact; context restore, real exhaust and reveal still repaint.')
