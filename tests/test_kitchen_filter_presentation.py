"""Check the authored kitchen color grade when distributed to child surfaces."""
from datetime import datetime,timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from io import BytesIO
import os
from pathlib import Path
from threading import Thread
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch()
        for viewport,dpr in [({'width':1366,'height':768},1),({'width':1536,'height':791},2.5)]:
            page=browser.new_page(viewport=viewport,device_scale_factor=dpr,reduced_motion='reduce')
            errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
            page.clock.set_fixed_time(datetime(2026,12,21,12,tzinfo=timezone.utc))
            page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&kitchenPresent=canvas',wait_until='domcontentloaded')
            page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
            page.evaluate("()=>document.getAnimations().forEach(a=>{a.currentTime=0;a.pause()})")
            clip=page.locator('#arched-kitchen').bounding_box()
            def snap():
                page.wait_for_timeout(100)
                return Image.open(BytesIO(page.screenshot(clip=clip,scale='device'))).convert('RGB')
            native=snap()
            assert page.evaluate("""async()=>{const {splitKitchenFilter}=await import('/src/rooms/kitchen/kitchen-sprites.js');return splitKitchenFilter(document.getElementById('kitchen-sprites'));}""")
            split=snap()
            diff=ImageChops.difference(native,split);maximum=ImageChops.lighter(ImageChops.lighter(diff.getchannel('R'),diff.getchannel('G')),diff.getchannel('B'))
            if os.environ.get('REALM_FILTER_SCREENSHOTS'):
                out=Path(os.environ['REALM_FILTER_SCREENSHOTS']);out.mkdir(parents=True,exist_ok=True)
                label=f"{viewport['width']}x{viewport['height']}-dpr{dpr}"
                native.save(out/f'{label}-native.png');split.save(out/f'{label}-split.png');diff.save(out/f'{label}-diff.png')
            hist=maximum.histogram();pixels=split.width*split.height;mean=max(ImageStat.Stat(diff).mean);fraction=sum(hist[11:])/pixels
            print('Kitchen grade',viewport,dpr,'mean',mean,'fraction >10',fraction,flush=True)
            assert mean<.75 and fraction<.01,(viewport,dpr,mean,fraction)
            assert not errors,errors;page.close()
        browser.close()
finally:
    server.shutdown();server.server_close()
print('Distributed kitchen grade matches native at standard and high DPI within the visual gate.')
