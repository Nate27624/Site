"""Compare native vs GPU presentation on the same settled painted page."""
from datetime import datetime,timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from io import BytesIO
import os
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch();page=browser.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5,reduced_motion='reduce')
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.clock.set_fixed_time(datetime(2026,12,21,19,tzinfo=timezone.utc))
        mode=os.environ.get('REALM_GPU_BATCH_MODE','gpu-screen')
        assert mode in ('gpu-screen','gpu-snap','dom')
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&kitchenPresent=canvas&batch={mode}',wait_until='domcontentloaded')
        page.wait_for_function("document.querySelector('#layered-stage').domBatchStats?.().planned===true" if mode=='dom' else "document.querySelector('#layered-stage').liveBatchStats?.().planned===true",timeout=120000)
        page.evaluate("()=>document.getAnimations().forEach(a=>{a.currentTime=0;a.pause()})")
        groups=page.evaluate("""selector=>[...document.querySelectorAll(selector)].map(c=>({ids:c.dataset.members,rect:[c.getBoundingClientRect().x,c.getBoundingClientRect().y,c.getBoundingClientRect().right,c.getBoundingClientRect().bottom]}))""",'[data-dom-batch]' if mode=='dom' else 'canvas[data-gpu-batch]')
        if not groups:print('No GPU groups available; no visual claim.');browser.close()
        else:
            def shot():return Image.open(BytesIO(page.screenshot(scale='device'))).convert('RGB')
            gpu=shot()
            if mode=='dom':page.evaluate("document.querySelector('#layered-stage').domBatchInspectNative()")
            else:page.evaluate("""()=>{for(const c of document.querySelectorAll('canvas[data-gpu-batch]')){c.style.visibility='hidden';for(const id of c.dataset.members.split(' '))document.getElementById('layered-'+id).style.visibility='visible';}}""")
            native=shot()
            # Same page and sources, with the original canvases revealed, no re-decode.
            difference=ImageChops.difference(native,gpu);maximum=ImageChops.lighter(ImageChops.lighter(difference.getchannel('R'),difference.getchannel('G')),difference.getchannel('B'))
            n=native.width*native.height;hist=maximum.histogram();rows=[]
            for group in groups:
                rect=tuple(round(v*2.5) for v in group['rect']);d=difference.crop(rect);m=maximum.crop(rect);h=m.histogram();rows.append({'ids':group['ids'],'rect':rect,'mean':ImageStat.Stat(d).mean,'fractionAbove10':sum(h[11:])/(d.width*d.height)})
            print('Same page diff',ImageStat.Stat(difference).mean,sum(hist[11:])/n,rows,flush=True)
            out=os.environ.get('REALM_GPU_CAPTURES')
            if out:
                folder=Path(out);folder.mkdir(parents=True,exist_ok=True);native.save(folder/'native.png');gpu.save(folder/'gpu.png');difference.save(folder/'diff.png')
            assert not errors,errors
            browser.close()
finally:
    server.shutdown();server.server_close()
