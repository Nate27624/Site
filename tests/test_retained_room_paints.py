"""Retained-idle art still paints actual finite activation and final states."""
from datetime import datetime,timezone,timedelta
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch()
        for profile in ('light','detail'):
            page=browser.new_page(viewport={'width':1344,'height':756})
            source=(ROOT/'src/engine/render/layered-editor.js').read_text()
            needle='const clock=createRoomClock();'
            assert needle in source
            source=source.replace(needle,needle+"window.testRoomTime=t=>{if(t!==undefined){clock.time=t;clock.invalidate();}return clock.time;};",1)
            page.route('**/src/engine/render/layered-editor.js*',lambda route:route.fulfill(body=source,content_type='text/javascript'))
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.clock.install(time=datetime(2026,12,21,12,tzinfo=timezone.utc))
            page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render={profile}&debug=1&paint=retain',wait_until='domcontentloaded')
            page.wait_for_function("document.querySelector('#layered-stage').dataset.roomPainted==='true' && !!window.kitchenRig",timeout=90000)
            page.clock.pause_at(datetime.fromtimestamp(page.evaluate('Date.now()')/1000,tz=timezone.utc)+timedelta(seconds=2))
            ids=['tree-roots','lectern','lab-vials','garden-glass','reading-chair','lab-bench','lab-gear','portal-return','mail-post','mail-garden','mailbox','mail-door','mail-flag','mail-letter']
            continuous=['water','lab-core','napping-cat','garden-vines']
            counts=lambda names:page.evaluate("ids=>Object.fromEntries(ids.map(id=>[id,document.querySelector('#layered-stage').roomProfile[id].n]))",names)
            snapshots=lambda names:page.evaluate("ids=>Object.fromEntries(ids.map(id=>[id,document.querySelector('#layered-'+id).toDataURL()]))",names)
            def advance(t,ms=180):
                page.evaluate('t=>testRoomTime(t)',t)
                page.clock.run_for(ms)
            advance(20)
            initial=counts(ids);motion=counts(continuous)
            advance(21)
            assert counts(ids)==initial,(initial,counts(ids))
            now=counts(continuous)
            assert all(now[id]>motion[id] for id in continuous),(motion,now)
            # The native portal and mailbox use a shared event clock rather than
            # each layer's click age. Sample the real authored middle and end.
            originals=snapshots(['portal-return','mail-door','mail-letter'])
            event_time=page.evaluate("""()=>{const s=document.querySelector('#layered-stage');s.dispatchEvent(new Event('portal-enter'));s.dispatchEvent(new Event('open-mailbox'));return testRoomTime()}""")
            advance(event_time+1)
            active=snapshots(list(originals))
            assert all(active[id]!=originals[id] for id in originals),[id for id in originals if active[id]==originals[id]]
            advance(event_time+3.5)
            assert snapshots(list(originals))==originals
            final=counts(list(originals))
            advance(event_time+4.5)
            assert counts(list(originals))==final
            # Physical flywheel clicks retain its actual intermediate rotation and
            # exact registered final pose, then cease unnecessary paints.
            gear_original=snapshots(['lab-gear'])
            event_time=page.evaluate("""()=>{const c=document.querySelector('#layered-lab-gear'),r=c.getBoundingClientRect();document.querySelector('#layered-stage').dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.x+r.width/2,clientY:r.y+r.height/2}));return testRoomTime()}""")
            advance(event_time+1)
            assert snapshots(['lab-gear'])!=gear_original
            advance(event_time+3.5)
            assert snapshots(['lab-gear'])==gear_original
            final=counts(['lab-gear'])
            advance(event_time+4.5)
            assert counts(['lab-gear'])==final and final['lab-gear']>initial['lab-gear']
            assert not errors,errors
            page.close()
        browser.close()
finally:
    server.shutdown();server.server_close()
print('Both profiles in the explicit retained route retain fourteen reviewed idle visuals; portal, mailbox and gear still animate and settle.')
