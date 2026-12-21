"""The restored kitchen seats use natural registration and reduced motion."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch()
        for mode in ['no-preference','reduce']:
            page=browser.new_page(viewport={'width':1344,'height':756},reduced_motion=mode)
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&v=234')
            room=page.locator('#arched-kitchen')
            expect(room).to_be_visible()
            expect(room.locator('[data-kitchen-part="pastry-chef"]')).to_have_count(0)
            expect(room.locator('[data-kitchen-part="corner-utensil-crock"]')).to_be_visible()
            player=page.locator('#layered-player')
            stage=page.locator('#layered-stage')
            def point(x,y):
                r=stage.bounding_box()
                return r['x']+x*r['width']/1344,r['y']+y*r['height']/756
            for i in range(3):
                anchor=stage.evaluate('(s,i)=>s.kitchenStoolSeat(i)',i)
                if i==1:
                    page.get_by_role('button',name='Sit on kitchen stool 2').press('Enter')
                else:
                    page.mouse.click(*point(anchor['x'],anchor['y']))
                expect(player).to_have_attribute('data-seat','seated')
                assert abs(player.evaluate("p=>(parseFloat(getComputedStyle(p).left)+15)*1344/p.parentElement.getBoundingClientRect().width")-anchor['x'])<1
                if mode=='no-preference':
                    stool=room.locator(f'[data-kitchen-part="cherry-stool-{i}"]')
                    page.wait_for_function('''i=>Math.abs(parseFloat(document.querySelector(
                      '[data-kitchen-part="cherry-stool-'+i+'"]').style.rotate))>.1''',arg=i)
                else:
                    assert not player.evaluate('p=>p.getAnimations().some(a=>a.effect?.target===p)')
                if mode=='no-preference':
                    page.wait_for_function('''i=>{
                        const s=document.querySelector('[data-kitchen-part="cherry-stool-'+i+'"]');
                        return Math.abs(parseFloat(s.style.rotate))<.12 && s.style.scale!=='';
                    }''',arg=i)
                page.mouse.move(*point(480,382))
                expect(player).not_to_have_attribute('data-seat','seated')
                if mode=='no-preference':
                    expect(stool).to_have_css('scale','none')
            assert not errors,errors
            page.close()
        browser.close()
finally:
    server.shutdown()
print('Chef absent; all three kitchen stools sit, settle and release smoothly')
