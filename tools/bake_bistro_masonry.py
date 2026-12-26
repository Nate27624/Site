"""Bake exact compact kitchen masonry from the original live canvas renderer."""
import argparse,base64,json
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
from kitchen_bake_integrity import bistro_sources,sha,verify_bistro_masonry
from optimize_cache_png import recompress

ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass

def bake(output):
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch();samples=[]
            for motion in ('reduce','no-preference'):
                page=browser.new_page(viewport={'width':1344,'height':756},reduced_motion=motion)
                errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
                page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&kitchen=prepared&kitchenPresent=canvas',wait_until='domcontentloaded')
                page.wait_for_function("document.querySelector('#layered-stage')?.dataset.kitchenReady==='true'",timeout=120000)
                sample=page.evaluate("""()=>{const room=document.querySelector('#arched-kitchen'),c=room.querySelector('[data-kitchen-part=gateway-stonework]');
                  return {source:room.dataset.masonryPreparation,width:c.width,height:c.height,pin:c.pin,png:c.toDataURL('image/png')};}""")
                assert sample['source']=='native' and (sample['width'],sample['height'])==(628,433),sample.keys()
                assert not errors,errors;samples.append(sample);page.close()
            assert samples[0]==samples[1], 'Native masonry unexpectedly varies by motion mode'
            browser.close()
    finally:
        server.shutdown();server.server_close()
    sample=samples[0]
    raw=base64.b64decode(sample['png'].split(',',1)[1]);png,_=recompress(raw)
    folder=output/'prepared-kitchen';folder.mkdir(parents=True,exist_ok=True)
    meta={'version':1,'width':sample['width'],'height':sample['height'],'pin':sample['pin'],'source':bistro_sources(),'png_sha256':sha(png)}
    (folder/'masonry.png').write_bytes(png)
    (folder/'masonry.json').write_text(json.dumps(meta,indent=2,sort_keys=True)+'\n')
    verify_bistro_masonry(output)
    print('Baked exact stable masonry:',len(raw),'→',len(png),'bytes')
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,default=ROOT/'assets/layered')
    bake(parser.parse_args().output)
