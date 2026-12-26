"""Opt-in art-space kitchen presentation retains interactive source ownership."""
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
        browser=p.chromium.launch()
        mode='flat'
        page=browser.new_page(viewport={'width':1366,'height':768})
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&kitchenPresent=canvas&kitchenComposite={mode}',wait_until='domcontentloaded')
        page.wait_for_function("document.querySelector('#arched-kitchen')?.bistroCompositeStats?.().members>=15",timeout=120000)
        kitchen=page.locator('#arched-kitchen');stage=page.locator('#layered-stage');surface=kitchen.locator('[data-bistro-composite]')
        stats=kitchen.evaluate('k=>k.bistroCompositeStats()');print(mode,stats,flush=True)
        assert stats['retainedRuns']>0 and stats['retainedMembers']>0
        assert kitchen.evaluate("k=>[...k.querySelectorAll('canvas[data-kitchen-part]')].filter(c=>getComputedStyle(c).visibility==='hidden').length") == stats['members']
        lantern=kitchen.locator('[data-kitchen-part=lantern-spill]')
        assert lantern.evaluate("c=>getComputedStyle(c).visibility") == 'hidden'
        before=surface.evaluate('c=>c.toDataURL()');page.wait_for_timeout(650);after=surface.evaluate('c=>c.toDataURL()')
        updated=kitchen.evaluate('k=>k.bistroCompositeStats()');assert before!=after and updated['paints']>stats['paints']
        # Original host placement and pixel sources remain usable by portal, pan and stool interactions.
        portal=kitchen.evaluate("""k=>{const c=k.querySelector('[data-kitchen-part=gateway-stonework]'),r=c.getBoundingClientRect(),s=document.querySelector('#layered-stage');let fired=false;s.addEventListener('portal-enter',()=>fired=true,{once:true});s.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.left+c.pin.x*r.width/c.width,clientY:r.top+c.pin.y*r.height/c.height}));return fired;}""")
        assert portal
        pan=kitchen.locator('[data-kitchen-part=hanging-pan-0]');r=pan.bounding_box();page.mouse.click(r['x']+r['width']*.5,r['y']+r['height']*.67)
        page.wait_for_function("Math.abs(parseFloat(document.querySelector('[data-kitchen-part=hanging-pan-0]').style.rotate))>2")
        anchor=stage.evaluate('s=>s.kitchenStoolSeat(0)');rect=stage.bounding_box();page.mouse.click(rect['x']+rect['width']*anchor['x']/1344,rect['y']+rect['height']*anchor['y']/756)
        expect(stage.locator('#layered-player')).to_have_attribute('data-seat','seated')
        stool=kitchen.locator('[data-kitchen-part=cherry-stool-0]');page.wait_for_function("Number(document.querySelector('[data-kitchen-part=cherry-stool-0]').dataset.compression)>.5")
        assert not stool.evaluate('c=>c.hidden');page.mouse.move(700,550);expect(stage.locator('#layered-player')).not_to_have_attribute('data-seat','seated')
        stage.evaluate("s=>s.classList.add('layout-editing')");expect(surface).to_have_count(0)
        assert kitchen.evaluate("k=>[...k.querySelectorAll('canvas[data-kitchen-part]')].every(c=>getComputedStyle(c).visibility==='visible')")
        assert not errors,errors;page.close()
        browser.close()
finally:server.shutdown();server.server_close()
print('Bistro source geometry, portal, swinging pans, seated compression and editor fallback survive art-space composition.')
