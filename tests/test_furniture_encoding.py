"""Async PNG preparation preserves the authored furniture and alpha sources."""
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
        for mode in ('native','async'):
            page=browser.new_page(viewport={'width':1344,'height':756},reduced_motion='reduce')
            errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
            page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&furniture={mode}',wait_until='domcontentloaded')
            page.wait_for_function("document.querySelector('#layered-stage').dataset.furnitureReady==='true'",timeout=90000)
            result=page.evaluate("""ids=>{
                const s=document.querySelector('#layered-stage');
                const sprites=Object.fromEntries(ids.map(id=>{
                    const im=document.querySelector('#layered-'+id);
                    const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;
                    c.getContext('2d').drawImage(im,0,0);
                    return [id,{image:c.toDataURL(),source:im.src.split(':')[0],dimensions:[c.width,c.height]}];
                }));
                return {sprites,bay:document.querySelector('#layered-kitchen-foundation').toDataURL(),
                    encoding:s.dataset.furnitureEncoding,
                    readyMs:performance.getEntriesByName('realm-furniture-ready')[0].startTime};
            }""",ids)
            assert result['encoding']==mode
            expected='blob' if mode=='async' else 'data'
            assert all(v['source']==expected for v in result['sprites'].values()),result['sprites'].keys()
            # Confirm the decoded alpha source remains usable for a later
            # receiver mask rather than revoking the URL right after decode.
            assert page.evaluate("""async ids=>{
                for(const id of ids){
                    const source=document.querySelector('#layered-'+id),im=new Image();
                    im.src=source.src;await im.decode();
                    if(im.naturalWidth!==source.naturalWidth||!im.naturalHeight)return false;
                }return true;
            }""",ids)
            print(mode,'all furniture ready at',result['readyMs'],flush=True)
            results[mode]=result
            assert not errors,errors
            page.close()
        browser.close()
    assert results['native']['bay']==results['async']['bay']
    for id in ids:
        a,b=results['native']['sprites'][id],results['async']['sprites'][id]
        assert a['dimensions']==b['dimensions'] and a['image']==b['image'],id
finally:
    server.shutdown();server.server_close()
print('All five generated furniture sprites and the kitchen tile bay match pixel-for-pixel.')
