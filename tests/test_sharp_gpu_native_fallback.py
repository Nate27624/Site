"""Opt-in sharp GPU must preserve native art and receivers if GL is absent."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        page=browser.new_page(viewport={'width':1280,'height':720});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.add_init_script("""const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:original.call(this,type,...args)}""")
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu',wait_until='domcontentloaded')
        page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='native-fallback'",timeout=90000)
        scene=page.evaluate("""()=>{const s=document.querySelector('#layered-stage');return {stats:s.sceneV2Stats(),hidden:s.querySelectorAll('[data-scene-v2-source]').length,world:!!document.querySelector('#realm-v2-scene'),flow:document.querySelector('#layered-water-flow')?.tagName,receivers:s.querySelectorAll('.layered-object-shadow').length};}""")
        assert scene['stats']['graphPrepares']==0 and scene['stats']['failure']=='Accelerated WebGL2 context unavailable',scene
        assert scene['stats']['active'] is False and scene['stats']['backend'] is None and scene['hidden']==0 and not scene['world'] and scene['flow']=='DIV' and scene['receivers']>0 and not errors,(scene,errors)
        rect=page.locator('#layered-stage').bounding_box();page.mouse.move(rect['x']+rect['width']*.50,rect['y']+rect['height']*.66)
        page.wait_for_function("!document.querySelector('#layered-player').hidden")
        page.mouse.click(rect['x']+rect['width']*298/1344,rect['y']+rect['height']*574/756)
        page.wait_for_function("document.querySelector('#layered-stage').dataset.pondFeeding==='true'")
        assert not errors,errors;browser.close();print('Sharp GPU unavailable: native full house, waterfall ribbons, shadow receivers, player and pond interaction restored.')
finally:server.shutdown();server.server_close()
