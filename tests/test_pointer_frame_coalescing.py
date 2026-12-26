"""The optional input-frame path consumes the newest event before depth paint."""
from datetime import datetime,timezone,timedelta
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
        browser=p.chromium.launch(); results={}
        for mode in ('native','frame'):
            page=browser.new_page(viewport={'width':1344,'height':756})
            errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            page.clock.install(time=datetime(2026,12,21,12,tzinfo=timezone.utc))
            page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&debug=1&input={mode}',wait_until='domcontentloaded')
            page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
            page.clock.pause_at(datetime.fromtimestamp(page.evaluate('Date.now()')/1000,tz=timezone.utc)+timedelta(seconds=2))
            page.evaluate("""()=>{window.sendBurst=(x,y)=>{const s=document.querySelector('#layered-stage'),r=s.getBoundingClientRect();
              for(let i=2;i>=0;i--)s.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'mouse',clientX:r.left+(x-i*3)*r.width/1344,clientY:r.top+(y-i*2)*r.height/756}));
            };}""")
            before=page.evaluate("document.querySelector('#layered-stage').playerPerformance()")
            for i in range(60):
                x=520+i*2.1;y=478+(i%15)*.6
                page.evaluate('p=>sendBurst(...p)',[x,y]);page.clock.run_for(17)
            page.clock.run_for(1000)
            after=page.evaluate("document.querySelector('#layered-stage').playerPerformance()")
            info=page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),p=document.querySelector('#layered-player'),r=s.getBoundingClientRect();
              return {location:s.playerMenuFacing.location(),cx:r.left+643.9*r.width/1344,cy:r.top+486.4*r.height/756,
               hidden:p.hidden,drive:p.dataset.drive,ground:p.dataset.groundSupport,heading:Number(p.dataset.heading)};}""")
            print(mode,before,after,info,flush=True)
            assert not info['hidden'] and abs(info['location']['x']-info['cx'])<1 and abs(info['location']['y']-info['cy'])<1,info
            results[mode]={k:after[k]-before[k] for k in ['placementsTotal','movesTotal','queuedMovesTotal','framesTotal']}
            # Queued but cancelled input must not resurrect the hidden pointer.
            page.evaluate("""()=>{sendBurst(700,500);document.documentElement.dispatchEvent(new PointerEvent('pointerleave',{pointerType:'mouse'}));}""")
            page.clock.run_for(100)
            assert page.locator('#layered-player').evaluate('e=>e.hidden')
            page.evaluate('sendBurst(505,500)');page.clock.run_for(100)
            assert not page.locator('#layered-player').evaluate('e=>e.hidden')
            # Opening the ordinary interaction still moves directly into its pose.
            page.get_by_role('button',name='Drink from the left coffee mug').press('Enter')
            page.clock.run_for(500)
            expect(page.locator('#layered-player')).to_have_attribute('data-lounge-drink','left')
            page.evaluate('sendBurst(780,474)');page.clock.run_for(80)
            expect(page.locator('#layered-player')).not_to_have_attribute('data-lounge-drink','left')
            page.get_by_role('button',name='Sit beside and pet the cat').press('Enter')
            page.clock.run_for(950)
            expect(page.locator('#layered-stage')).to_have_attribute('data-lounge-pet','left')
            page.evaluate('sendBurst(605,487)');page.clock.run_for(550)
            expect(page.locator('#layered-stage')).not_to_have_attribute('data-lounge-pet','left')
            page.evaluate('sendBurst(647,387)');page.clock.run_for(80)
            page.evaluate('sendBurst(647,447)');page.clock.run_for(1100)
            assert page.evaluate("getComputedStyle(document.querySelector('#layered-player')).maskImage.includes('pointer-depth')"),mode
            assert not errors,errors;page.close()
        browser.close()
    print('Placement counts',results,flush=True)
    assert results['frame']['queuedMovesTotal']==results['native']['queuedMovesTotal']==180,results
    assert abs(results['frame']['movesTotal']-results['native']['movesTotal'])<=2,results
    assert results['frame']['placementsTotal']<results['native']['placementsTotal'],results
finally:
    server.shutdown();server.server_close()
print('One input frame preserves latest pointer, cancellation, and mug interaction while removing duplicate placements.')
