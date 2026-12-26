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
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&kitchenPresent=idle',wait_until='domcontentloaded')
        page.wait_for_function("!!document.querySelector('#layered-stage').kitchenPresentationProgress",timeout=120000)
        assert page.evaluate("document.querySelector('#layered-stage').dataset.roomPainted==='true'&&document.querySelector('#layered-stage').dataset.furnitureReady==='true'")
        # Keep real input events arriving while observing the conversion count.
        result=page.evaluate("""()=>new Promise(resolve=>{
            const s=document.querySelector('#layered-stage'),start=s.kitchenPresentationProgress.converted;
            let events=0;const timer=setInterval(()=>{const r=s.getBoundingClientRect();
              s.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',bubbles:true,
                clientX:r.left+r.width*.65,clientY:r.top+r.height*.5+Math.sin(events)*2}));events++;
            },60);
            setTimeout(()=>{clearInterval(timer);resolve({start,end:s.kitchenPresentationProgress.converted,events})},3200);
        })""")
        print(result,flush=True)
        assert result['events']>=5 and result['end']-result['start']<=1,result
        page.wait_for_function("n=>document.querySelector('#layered-stage').kitchenPresentationProgress.converted>n",arg=result['end'],timeout=45000)
        assert not errors,errors
        browser.close()
finally:
    server.shutdown();server.server_close()
print('Kitchen idle presentation waits for scene readiness, pauses during pointer activity, and resumes after silence.')
