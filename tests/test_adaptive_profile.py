"""The optional workload selector boots the same scene on different OS strings."""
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
        for platform,width,height,dpr,expected,pixels in [
            ('Win32',1536,791,2.5,'light',7593600),('MacIntel',1536,791,2.5,'light',7593600),
            ('Win32',1280,720,2,'detail',3686400),('MacIntel',1280,720,2,'detail',3686400),
        ]:
            page=browser.new_page(viewport={'width':width,'height':height},device_scale_factor=dpr)
            page.add_init_script(f"Object.defineProperty(Navigator.prototype,'platform',{{get:()=>{platform!r}}});")
            errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=adaptive',wait_until='domcontentloaded')
            page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
            result=page.evaluate("""()=>{const root=document.documentElement,s=document.querySelector('#layered-stage'),r=s.getBoundingClientRect(),sky=document.querySelector('#layered-sky').getBoundingClientRect();window.originalStage=s;
             return {profile:root.dataset.sceneRender,pixels:Number(root.dataset.sceneRenderPixels),reason:root.dataset.sceneRenderReason,full:Math.abs(sky.width-innerWidth)<1&&Math.abs(sky.height-innerHeight)<1&&r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1};}""")
            print(platform,result,flush=True)
            assert result['profile']==expected and result['pixels']==pixels and result['full'],result
            page.mouse.move(width*.45,height*.55)
            page.wait_for_function("!document.querySelector('#layered-player').hidden",timeout=10000)
            page.set_viewport_size({'width':900,'height':700})
            assert page.evaluate("document.querySelector('#layered-stage')===window.originalStage")
            assert page.locator('html').get_attribute('data-scene-render')==expected
            assert not errors,errors
            page.close()
        browser.close()
finally:
    server.shutdown();server.server_close()
print('Adaptive rendering boots one shared scene across OS strings and retains profile and stage through resize.')
