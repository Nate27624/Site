"""Real context attributes, surface readiness, geometry and controls for
explicit source backing hints. Not a physical-device FPS test."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        b=p.chromium.launch();records={}
        for profile in ('light','detail'):
            for mode in ('native','scene','cpu'):
                page=b.new_page(viewport={'width':1344,'height':756},device_scale_factor=1,reduced_motion='reduce')
                errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
                page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render={profile}&canvas2d={mode}&kitchenPresent=canvas')
                page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
                page.wait_for_function("()=>{const s=document.querySelector('#layered-stage'),p=s.kitchenPresentationProgress;return ['settled','canvas','direct'].includes(s.dataset.kitchenPresentation)&&(!p||p.converted===p.total&&p.skipped===0)}",timeout=120000)
                result=page.evaluate("""()=>{const s=document.querySelector('#layered-stage');return {stats:s.canvasContextStats(),surfaces:[...s.querySelectorAll('canvas[id]')].filter(c=>!c.hidden).map(c=>[c.id,c.width,c.height,c.offsetLeft,c.offsetTop,c.offsetWidth,c.offsetHeight,getComputedStyle(c).zIndex]).sort((a,b)=>a[0].localeCompare(b[0]))};}""")
                t=result['stats'];assert t['mode']==mode and t['total']>100,t
                if mode=='cpu':assert t['requested']==t['total']==t['actual'],t
                elif mode=='scene':assert 0<t['requested']<t['total'] and t['actual']>=t['requested'],t
                else:assert t['requested']==0 and t['actual']<t['total'],t
                if mode=='native':records[profile]=result['surfaces']
                else:assert result['surfaces']==records[profile],(profile,mode)
                # The before/after cursor depth and real accessible menu
                # continue to be available with every backing choice.
                box=page.locator('#layered-stage').bounding_box()
                page.mouse.move(box['x']+box['width']*.52,box['y']+box['height']*.65)
                expect(page.locator('#layered-player')).to_be_visible()
                trigger=page.locator('#daily-deep-dive').locator('.trigger')
                trigger.press('Enter');menu=page.locator('#daily-deep-dive').locator('dialog');expect(menu).to_be_visible()
                page.keyboard.press('Escape');expect(menu).to_be_hidden()
                assert not errors,errors
                print(profile,mode,t,flush=True);page.close()
        # Default modern route does not allocate diagnostic reporting state.
        page=b.new_page(viewport={'width':1344,'height':756},reduced_motion='reduce')
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light')
        page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
        assert page.evaluate("typeof document.querySelector('#layered-stage').canvasContextStats==='undefined'")
        page.close();b.close()
finally:server.shutdown();server.server_close()
print('Explicit canvas backing hints preserve registered visible geometry and accessible pointer/menu; default remains native.')
