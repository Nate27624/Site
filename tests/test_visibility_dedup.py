"""Readiness/visibility changes must not repeatedly mutate unrelated art."""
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
        page=browser.new_page(viewport={'width':1344,'height':756},reduced_motion='reduce')
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full')
        page.wait_for_function("document.querySelector('#layered-stage').dataset.furnitureReady==='true'&&document.querySelector('#layered-stage').dataset.roomPainted==='true'&&!!document.querySelector('#arched-kitchen')",timeout=120000)
        result=page.evaluate("""async()=>{
            const ids=['sky','house','rails','dome','greenhouse','kitchen','rug','sofa','coffee-table','workstation',
              'desk-monitors','desk-chair','potted-plant','blossom-tree','koi-pond','stair-rail-left','stair-rail-right','terrace-fence','rocket'];
            const records=[],observer=new MutationObserver(entries=>records.push(...entries.map(e=>e.target.id+':'+e.attributeName)));
            for(const id of ids){const el=document.getElementById('layered-'+id);if(el)observer.observe(el,{attributes:true,attributeFilter:['hidden','class','style']})}
            const tick=()=>new Promise(r=>setTimeout(r,0)),toggle=document.getElementById('layered-sky-toggle');
            const send=()=>toggle.dispatchEvent(new Event('input',{bubbles:true}));
            send();await tick();const same=records.splice(0);
            toggle.checked=false;send();await tick();const actual=records.splice(0);
            toggle.checked=true;send();await tick();const restored=records.splice(0);observer.disconnect();
            return {same,actual,restored,visible:!document.querySelector('#layered-sky').hidden};
        }""")
        print(result,flush=True)
        assert result['same']==[] and result['actual']==['layered-sky:hidden'] and result['restored']==['layered-sky:hidden'] and result['visible'],result
        assert not errors,errors
        browser.close()
finally:
    server.shutdown();server.server_close()
print('Visibility updates only change the affected original element; a no-op control does not mutate unrelated layers.')
