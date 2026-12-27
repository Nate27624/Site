"""Regression: repeated tall touch startup used to permanently disable V2."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
root=Path(os.environ.get('REALM_BUILD_DIR',Path(__file__).resolve().parents[1])).resolve()
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
route='/try/' if (root/'build-info.json').is_file() else '/?view=full&render=light&kitchenPresent=direct&kitchenMasonry=baked&input=frame&kitchenRetired=lazy&batch=scene-v2-full-responsive-2d'
INIT="""(()=>{window.lifecycle=[];let active=false,last;
 function watch(){const s=document.querySelector('#layered-stage'),state=s?.dataset.sceneV2;
  if(state&&state!==last){if(state==='active')active=true;window.lifecycle.push({state,active,t:performance.now(),failure:s.sceneV2Stats?.().failure??null});last=state;}
 }
 new MutationObserver(watch).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['data-scene-v2']});
})()"""
try:
    with sync_playwright() as pw:
        b=pw.chromium.launch()
        for pair in range(3):
            context=b.new_context(viewport={'width':768,'height':1024},device_scale_factor=2,has_touch=True,is_mobile=True)
            context.add_init_script(INIT)
            page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            for mode in ('cold','warm'):
                page.goto(f'http://127.0.0.1:{server.server_port}{route}')
                page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active",timeout=90000)
                page.wait_for_timeout(2500)
                rect=page.locator('#layered-stage').bounding_box()
                page.touchscreen.tap(rect['x']+rect['width']*298/1344,rect['y']+rect['height']*574/756)
                page.wait_for_function("document.querySelector('#layered-stage').dataset.pondFeeding==='true'")
                tap=page.locator('#daily-deep-dive').locator('.trigger').bounding_box()
                page.touchscreen.tap(tap['x']+tap['width']/2,tap['y']+tap['height']/2)
                page.wait_for_function("document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open")
                page.touchscreen.tap(rect['x']+.76*rect['width'],rect['y']+.72*rect['height'])
                page.wait_for_function("!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open")
                page.wait_for_timeout(800)
                stats=page.evaluate("document.querySelector('#layered-stage').sceneV2Stats()")
                events=page.evaluate('window.lifecycle')
                assert stats['active'] and stats['graphPrepares']==1 and not stats['failure'],stats
                assert stats['internalWidth']*stats['internalHeight']<=360000,stats
                assert not [e for e in events if e['state']=='native-fallback' and e['active']],events
                assert not errors,errors
                print(f'Tablet {pair+1} {mode}: active, one graph preparation, no fallback, feed and menu passed.',flush=True)
            context.close()
        b.close()
finally:
    server.shutdown();server.server_close()
