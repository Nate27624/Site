"""Module imports define services without implicitly mounting the active scene."""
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
        browser=p.chromium.launch();page=browser.new_page(viewport={'width':1366,'height':768});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('**/module-fixture.html',lambda route:route.fulfill(content_type='text/html',body='<!doctype html><html class="layered-home" data-scene-render="light"><body></body></html>'))
        page.goto(f'http://127.0.0.1:{server.server_port}/module-fixture.html')
        result=page.evaluate('''async()=>{const modules=[['/src/engine/scene/house.js','initializeHouse'],['/src/player/layered-player.js','initializePlayer'],['/src/engine/render/layered-editor.js','initializeRoomRenderer'],['/src/app/layout.js','initializeLayout'],['/src/ui/mailbox.js','initializeMailbox'],['/src/rooms/kitchen/kitchen-sprites.js','initializeKitchen'],['/src/ui/daily-deep-dive.js','initializeDailyDive']];
          const exports=await Promise.all(modules.map(async ([file,name])=>typeof (await import(file))[name]));return {exports,children:document.body.children.length,gpuGlobal:typeof window.createRealmPetalGPU};}''')
        assert result=={'exports':['function']*7,'children':0,'gpuGlobal':'undefined'},result
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light',wait_until='domcontentloaded')
        page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
        result=page.evaluate("""()=>{const s=document.querySelector('#layered-stage');return {avatar:document.querySelectorAll('#layered-player').length,menu:document.querySelectorAll('#daily-deep-dive').length,room:s.dataset.roomPainted,kitchen:s.dataset.kitchenReady,layout:Object.keys(s.realmDefaults).length};}""")
        print(result,flush=True);assert result['avatar']==result['menu']==1 and result['room']==result['kitchen']=='true' and result['layout']>90,result
        assert not errors,errors;browser.close()
finally:server.shutdown();server.server_close()
print('Explicit scene bootstrap initializes exactly one player, UI and room, without import-time mounting.')
