"""Do not allocate a giant transient waterfall while the pond image is hidden."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
import os

root=Path(os.environ.get('REALM_BUILD_DIR',Path(__file__).resolve().parents[1]))
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch()
        for width,height,dpr,mode in [(1366,768,1,'light'),(1536,791,2.5,'light'),(1366,768,2,'detail'),(390,844,3,'light'),(2048,768,1,'detail')]:
            page=browser.new_page(viewport={'width':width,'height':height},device_scale_factor=dpr,reduced_motion='reduce')
            errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
            page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render={mode}',wait_until='domcontentloaded')
            page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
            data=page.evaluate("""()=>{const c=document.querySelector('#layered-water-body'),f=document.querySelector('#layered-water-flow');
              return {initial:Number(c.dataset.initialWaterBottom),final:Number(c.dataset.ready),height:c.height,bottom:f.getBoundingClientRect().bottom};}""")
            print(width,height,dpr,mode,data,flush=True)
            assert abs(data['initial']-data['final'])<=2,(width,height,data)
            assert data['bottom']>=height-1,(width,height,data)
            assert data['height']>0
            page.set_viewport_size({'width':900,'height':900})
            page.wait_for_function("document.querySelector('#layered-water-flow').getBoundingClientRect().bottom>=innerHeight-1")
            assert not errors,errors;page.close()
        browser.close()
finally:server.shutdown();server.server_close()
print('First waterfall allocation matches the final stage at all tested aspect ratios and densities.')
