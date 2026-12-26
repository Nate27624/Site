"""Prepared furniture PNGs reproduce the native silhouette and support fallback."""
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
        results={}
        ids=['sofa','workstation','desk-chair','stair-rail-left','coffee-table']
        for label,mode in [('native','native'),('baked','baked'),('fallback','baked')]:
            page=browser.new_page(viewport={'width':1344,'height':756},reduced_motion='reduce')
            errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
            if label=='fallback':page.route('**/prepared-furniture/desk-chair.png*',lambda route:route.abort())
            page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&furniture={mode}')
            page.wait_for_function("document.querySelector('#layered-stage').dataset.furnitureReady==='true'",timeout=90000)
            result=page.evaluate("""ids=>{
                const s=document.querySelector('#layered-stage');
                return {sprites:Object.fromEntries(ids.map(id=>{
                    const im=document.querySelector('#layered-'+id),c=document.createElement('canvas');
                    c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext('2d').drawImage(im,0,0);
                    return [id,{image:c.toDataURL(),source:im.src.split(':')[0]}];
                })),encoding:s.dataset.furnitureEncoding,
                readyMs:performance.getEntriesByName('realm-furniture-ready')[0].startTime};
            }""",ids)
            expected='baked-fallback' if label=='fallback' else label
            assert result['encoding']==expected,(label,result['encoding'])
            assert not errors,errors
            for id,sprite in result['sprites'].items():
                scheme='data' if label=='native' else 'blob' if label=='fallback' and id=='desk-chair' else 'http'
                assert sprite['source']==scheme,(label,id,sprite['source'])
                if label!='native':assert sprite['image']==results['native']['sprites'][id]['image'],(label,id)
            results[label]=result
            print(label,result['readyMs'],flush=True)
            page.close()
        browser.close()
finally:
    server.shutdown();server.server_close()
print('All five prepared PNGs and missing-file fallback match native generated pixels.')
