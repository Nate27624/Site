"""Capture the actual native-generated PNG bytes for optional warm startup."""
import base64,json,sys
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
from furniture_bake_integrity import ROOT,prepared_ids,FOLDER,make_provenance
from optimize_cache_png import recompress
from hit_alpha_integrity import generate as generate_hit_alpha,DEST as HIT_ALPHA_DEST

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass

def bake(root=ROOT):
    ids=prepared_ids(root)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch()
            page=browser.new_page(reduced_motion='reduce',viewport={'width':1344,'height':756})
            errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&perf=native&furniture=native',wait_until='domcontentloaded')
            page.wait_for_function("document.querySelector('#layered-stage').dataset.furnitureReady==='true'",timeout=120000)
            result=page.evaluate("""ids=>Object.fromEntries(ids.map(id=>[id,document.getElementById('layered-'+id).src]))""",list(ids))
            assert not errors,errors
            browser.close()
        folder=root/FOLDER;folder.mkdir(parents=True,exist_ok=True)
        for id,url in result.items():
            assert url.startswith('data:image/png;base64,'),id
            data=base64.b64decode(url.split(',',1)[1])
            assert data.startswith(b'\x89PNG\r\n\x1a\n')
            data,_=recompress(data)
            (folder/(id+'.png')).write_bytes(data)
            print(id,len(data))
        (folder/'provenance.json').write_text(json.dumps(make_provenance(root),indent=2,sort_keys=True)+'\n')
        manifest=root/'tools/runtime-files.json';files=set(json.loads(manifest.read_text()))
        files.update(f'{FOLDER}/{id}.png' for id in ids)
        manifest.write_text(json.dumps(sorted(files),indent=2)+'\n')
        (root/HIT_ALPHA_DEST).write_text(generate_hit_alpha(root))
    finally:
        server.shutdown();server.server_close()

if __name__=='__main__':bake(Path(sys.argv[1]).resolve() if len(sys.argv)>1 else ROOT)
