"""A click on open water feeds the koi, not any other part of the pond."""
import os
from datetime import datetime, timezone, timedelta
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from browser_fixture import RELEASE, release_root, visit, reload_home, assert_release
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = release_root(Path(__file__).resolve().parents[1])
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/?view=full&v=207&debug=1'+os.environ.get('SITE_QUERY','')

try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for touch in [False, True]:
            viewport = {'width':390,'height':844} if touch else {'width':1344,'height':756}
            page = browser.new_page(viewport=viewport, has_touch=touch, is_mobile=touch)
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.clock.install(time=datetime(2026,12,21,12,tzinfo=timezone.utc))
            visit(page,url)
            stage=page.locator('#layered-stage')
            page.wait_for_function("document.querySelector('#layered-koi-pond').style.opacity==='0'")
            page.clock.pause_at(datetime.fromtimestamp(page.evaluate("Date.now()")/1000,tz=timezone.utc)+timedelta(seconds=2))
            def wait_sim(script,arg=None,limit=5000,step=50):
                for _ in range(limit//step+1):
                    result=page.evaluate(script) if arg is None else page.evaluate(script,arg)
                    if result:return result
                    page.clock.run_for(step)
                raise AssertionError("Pond condition not met in simulation: "+script[:180])
            page.evaluate("""()=>{
                window.bankHitReads=0;
                const read=CanvasRenderingContext2D.prototype.getImageData;
                CanvasRenderingContext2D.prototype.getImageData=function(...args){
                    if(this.canvas.width===560&&this.canvas.height===320&&args[2]===1&&args[3]===1)window.bankHitReads++;
                    return read.apply(this,args);
                };
            }""")
            r=stage.bounding_box()
            def point(x,y):
                return r['x']+x*r['width']/1344,r['y']+y*r['height']/756
            tap=page.touchscreen.tap if touch else page.mouse.click
            # A tile beside the pond is not a feeding target.
            tap(*point(468,545))
            expect(stage).not_to_have_attribute('data-pond-feeds','1')
            if not touch:
                stage.evaluate("""el=>el.addEventListener('click',()=>{
                    window.playerThrewFood=[...document.querySelector('#layered-player').children]
                        .some(e=>e.tagName.toLowerCase()==='svg'&&e.getAnimations().length>0);
                })""")
                page.mouse.move(*point(298,574))
            page.locator('#layered-spillway, #layered-pond-surface').evaluate_all("""canvases=>{
                for(const canvas of canvases){
                const ctx=canvas.getContext('2d'),ellipse=ctx.ellipse.bind(ctx);
                window.largestPondRing=0;
                ctx.ellipse=(x,y,rx,ry,...rest)=>{
                    if(x>=76&&x<=520&&y>=670&&y<=780){
                        window.largestPondRing=Math.max(window.largestPondRing,rx);
                    }
                    return ellipse(x,y,rx,ry,...rest);
                };
                }
            }""")
            tap(*point(298,574))
            expect(stage).to_have_attribute('data-pond-feeds','1')
            if not touch:
                assert page.evaluate('window.playerThrewFood'), 'The cursor should flick food into the pond.'
            page.clock.run_for(1700)
            assert int(stage.get_attribute('data-pond-pellets'))>0, 'Feeding should not be over at once.'
            wait_sim("document.querySelector('#layered-stage').dataset.pondPellets==='0'",limit=18000,step=100)
            assert 0<page.evaluate('window.largestPondRing')<=35, 'Clicks must not create a pond-wide ring.'
            bites=[int(n) for n in stage.get_attribute('data-koi-bites').split(',')]
            assert sum(bites)==5 and all(bites), bites
            if RELEASE:
                # The exact production URL deliberately does not expose
                # the debug-only typed koi state. Production assertions
                # above still cover the throw, minimum feeding duration,
                # all five bites, and bounded ripples, and this waits for
                # feeding to finish. Source-mode below retains the
                # precise linger, launch position and cruise assertions.
                wait_sim("document.querySelector('#layered-stage').dataset.pondFeeding!=='true'",limit=18000,step=100)
            else:
                wait_sim("document.querySelector('#layered-stage').koiSwimState().some(s=>s.mode==='linger'&&s.restRemaining>.9)")
                resting=stage.evaluate("s=>s.koiSwimState().map((p,i)=>({...p,i})).filter(p=>p.mode==='linger').sort((a,b)=>b.restRemaining-a.restRemaining)[0]")
                page.clock.run_for(460)
                same=stage.evaluate("(s,i)=>s.koiSwimState()[i]",resting['i'])
                assert same['mode']=='linger' and abs(resting['x']-same['x'])<.1 and abs(resting['y']-same['y'])<.1
                # The first cruising frame begins at the feeding location, not an authored orbit.
                first=wait_sim("""i=>{
                    const p=document.querySelector('#layered-stage').koiSwimState()[i];
                    return p.mode==='cruise'&&p;
                }""",arg=resting['i'],limit=5000)
                assert (resting['x']-first['x'])**2+(resting['y']-first['y'])**2<16,(resting,first)
                wait_sim("""a=>{
                    const p=document.querySelector('#layered-stage').koiSwimState()[a.i];
                    const d=(p.x-a.x)**2+(p.y-a.y)**2;
                    return p.mode==='cruise'&&d>20&&d<420;
                }""",arg=resting,limit=3000)
            assert page.evaluate('window.bankHitReads')==0, 'Pond hits must use the cached water mask.'
            assert not errors,errors
            assert_release(page);page.close()
        browser.close()
finally:
    server.shutdown()
print('Pond feeding, the player gesture and both koi eating passed on desktop and touch')
