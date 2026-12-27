"""Prepared visitor does not decode editable ownership and room art."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
source=Path(__file__).resolve().parents[1]
root=Path(os.environ.get('REALM_BUILD_DIR',source))
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        page=browser.new_page(viewport={'width':1344,'height':756})
        requests=[];errors=[]
        page.on('request',lambda r:requests.append(r.url))
        page.on('pageerror',lambda e:errors.append(str(e)))
        route='/try/' if (root/'build-info.json').is_file() else '/?view=full&render=light&kitchenPresent=direct&kitchenMasonry=baked&kitchenRetired=lazy&batch=scene-v2-full-responsive-2d'
        page.goto(f'http://127.0.0.1:{server.server_port}{route}')
        page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active",timeout=90000)
        assert not any('kitchen-rig-owner.png' in u for u in requests),requests
        assert page.evaluate("""()=>!!window.kitchenRig.loadAuthoring&&!window.kitchenRig.room&&
          window.kitchenRig.parts.length>100&&document.querySelector('#layered-stage').dataset.kitchenPreparation==='prepared-atlas'""")
        page.evaluate("document.querySelector('#layered-stage').classList.add('layout-editing')")
        page.wait_for_function("document.querySelector('#layered-stage').dataset.kitchenAuthoring==='ready'",timeout=30000)
        assert sum('kitchen-rig-owner.png' in u for u in requests)==1
        assert page.evaluate("""()=>{const r=window.kitchenRig;
          if(r.room.width!==900||r.room.height!==730||typeof r.hit!=='function'||typeof r.render!=='function')return false;
          const p=r.parts.find(p=>p.visible&&p.w>10);
          const c=document.createElement('canvas');c.width=900;c.height=730;
          r.render(c);
          return !!p&&c.getContext('2d').getImageData(0,0,900,730).data.some((n,i)=>i%4===3&&n>0);
        }""")
        page.evaluate("document.querySelector('#layered-stage').classList.remove('layout-editing')")
        page.wait_for_function("document.querySelector('#layered-stage').sceneV2Stats().active",timeout=90000)
        assert not errors,errors
        print('Prepared visitor skipped authoring owner/room; editor loaded both on demand and restored renderer.')
        browser.close()
finally:
    server.shutdown();server.server_close()
