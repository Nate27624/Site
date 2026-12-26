"""Compact cached masonry preserves source pixels, registration and portal hit."""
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
        browser=p.chromium.launch();native=None
        for mode in ('native','baked','missing','detail'):
            page=browser.new_page(viewport={'width':1366,'height':768},reduced_motion='reduce')
            errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
            if mode=='missing':page.route('**/prepared-kitchen/masonry.png*',lambda route:route.abort())
            render='detail' if mode=='detail' else 'light'
            query='native' if mode=='native' else 'baked'
            page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render={render}&kitchenMasonry={query}',wait_until='domcontentloaded')
            page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
            result=page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),room=document.querySelector('#arched-kitchen'),c=room.querySelector('[data-kitchen-part=gateway-stonework]'),r=c.getBoundingClientRect();
              let fired=false;s.addEventListener('portal-enter',()=>fired=true,{once:true});
              s.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.left+c.pin.x*r.width/c.width,clientY:r.top+c.pin.y*r.height/c.height}));
              return {prep:room.dataset.masonryPreparation, png:c.toDataURL(),pin:c.pin,atlasBox:c.atlasBox,dimensions:[c.width,c.height],
                 geometry:[c.style.left,c.style.top,c.style.width,c.style.height],order:[...room.children].map(e=>e.dataset.kitchenPart),fired,
                 noRobot:!room.querySelector('[data-kitchen-part=pastry-chef]'),seat:!!s.kitchenStoolSeat(1)}; }""")
            png=result.pop('png');print(mode,result,flush=True)
            assert result['fired'] and result['seat'] and result['noRobot'],result
            assert result['prep']==('baked' if mode=='baked' else 'native'),result
            if mode=='native':native=(png,result)
            elif mode in ('baked','missing'):
                prior_png,prior=native;assert png==prior_png,(mode,'masonry pixels changed')
                assert {k:v for k,v in result.items() if k!='prep'}=={k:v for k,v in prior.items() if k!='prep'},(mode,result,prior)
            else:assert result['dimensions']==[1256,866],result
            assert not errors,(mode,errors);page.close()
        browser.close()
finally:
    server.shutdown();server.server_close()
print('Prepared compact masonry has exact native pixels, stable order, portal pin, seat and fallbacks.')
