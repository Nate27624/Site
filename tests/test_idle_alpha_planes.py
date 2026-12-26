"""Idle alpha warming must never hide a pointer or preempt active movement."""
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
        page=browser.new_page(viewport={'width':1344,'height':756})
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        # Input starts over the sofa (an actual fixed depth receiver) as soon
        # as the stage exists, before source preparation.
        page.add_init_script("""(()=>{
          window.idlePlaneEvents=0;const tick=()=>{
            const s=document.querySelector('#layered-stage');
            if(!s)return;
            const r=s.getBoundingClientRect();
            s.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',bubbles:true,
              clientX:r.left+r.width*.32,clientY:r.top+r.height*.47+Math.sin(window.idlePlaneEvents)*2}));
            window.idlePlaneEvents++;
          };window.idlePlaneTimer=setInterval(tick,50);
        })()""")
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&debug=1&depth=watch-idle&kitchenPresent=canvas',wait_until='domcontentloaded')
        page.wait_for_function("""()=>{const s=document.querySelector('#layered-stage');
            return s?.alphaPlaneStats&&s.dataset.scenePainted==='true'&&s.dataset.kitchenPresentation==='canvas'&&s.alphaPlaneStats().pending>0}""",timeout=120000)
        result=page.evaluate("""()=>new Promise(resolve=>{
            const s=document.querySelector('#layered-stage'),before=s.alphaPlaneStats(),start=window.idlePlaneEvents;
            setTimeout(()=>{const after=s.alphaPlaneStats();clearInterval(window.idlePlaneTimer);
                resolve({before,after,events:window.idlePlaneEvents-start})},2400);
        })""")
        print(result,flush=True)
        assert result['events']>=5,result
        assert result['after']['built']==result['before']['built']==0,result
        assert result['after']['deferred']>0,result
        page.wait_for_function("document.querySelector('#layered-stage').alphaPlaneStats().built>0",timeout=45000)
        assert page.evaluate("!document.querySelector('#layered-player').hidden")
        assert not errors,errors
        # No pointer activity: asynchronous furniture must be warmed after
        # actual readiness, not only by window.load or later cursor movement.
        page.close()
        idle=browser.new_page(viewport={'width':1344,'height':756})
        idle.on('pageerror',lambda e:errors.append(str(e)))
        idle.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&debug=1&depth=watch-idle&kitchenPresent=canvas',wait_until='domcontentloaded')
        idle.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
        idle.wait_for_function("document.querySelector('#layered-stage')?.alphaPlaneStats?.().built>0",timeout=45000)
        assert not errors,errors
        browser.close()
finally:
    server.shutdown();server.server_close()
print('Static alpha planes defer during startup and real input, then build in idle time.')
