"""The restored kitchen seats use natural registration and reduced motion."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from browser_fixture import release_root, visit, reload_home, assert_release
from threading import Thread

from playwright.sync_api import expect, sync_playwright

root=release_root(Path(__file__).resolve().parents[1])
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
            visit(page,f'http://127.0.0.1:{server.server_port}/?view=full&v=234')
            room=page.locator('#arched-kitchen')
            expect(room).to_be_visible()
            expect(room.locator('[data-kitchen-part="pastry-chef"]')).to_have_count(0)
            expect(room.locator('[data-kitchen-part="corner-utensil-crock"]')).to_have_count(0)
            wall=room.locator('[data-kitchen-part="gateway-stonework"]')
            expect(wall).to_be_visible()
            # The robot-free plate contains warm masonry behind both the
            # chef's former head and the layered pans, not baked duplicates.
            samples=wall.evaluate('''c=>{
                const g=c.getContext('2d');
                return [[275,322],[329,292],[359,293]].map(([x,y])=>
                    [...g.getImageData(Math.floor((x-42)*c.width/628),Math.floor((y-118)*c.height/433),1,1).data]);
            }''')
            assert all(r>150 and r>g+30 and g>b+18 and a>230 for r,g,b,a in samples), samples
            if mode=='no-preference':
                pan=room.locator('[data-kitchen-part="hanging-pan-0"]')
                rr=pan.bounding_box()
                page.mouse.click(rr['x']+rr['width']*.5,rr['y']+rr['height']*.67)
                page.wait_for_function('''()=>Math.abs(parseFloat(document.querySelector(
                    '[data-kitchen-part="hanging-pan-0"]').style.rotate))>2''')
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
                    feet_before=stool.evaluate("c=>[...c.getContext('2d').getImageData(0,Math.floor(52.5*c.height/78),c.width,Math.ceil(10*c.height/78)).data].join()")
                    page.wait_for_function('''i=>Number(document.querySelector(
                      '[data-kitchen-part="cherry-stool-'+i+'"]').dataset.compression)>.5''',arg=i)
                    assert stool.evaluate("c=>[...c.getContext('2d').getImageData(0,Math.floor(52.5*c.height/78),c.width,Math.ceil(10*c.height/78)).data].join()")==feet_before
                else:
                    assert not player.evaluate('p=>p.getAnimations().some(a=>a.effect?.target===p)')
                page.mouse.move(*point(480,382))
                expect(player).not_to_have_attribute('data-seat','seated')
                if mode=='no-preference':
                    expect(stool).to_have_attribute('data-compression','0')
            assert not errors,errors
            assert_release(page);page.close()
        browser.close()
finally:
    server.shutdown()
print('Chef absent; all three kitchen stools sit, settle and release smoothly')
