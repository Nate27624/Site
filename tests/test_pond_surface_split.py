"""The pond's cropped animation surface preserves the original bank artwork."""
import base64,io
from datetime import datetime,timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
def opaque(url):
    image=Image.open(io.BytesIO(base64.b64decode(url.split(',',1)[1]))).convert('RGBA')
    background=Image.new('RGBA',image.size,'#11192e')
    return Image.alpha_composite(background,image).convert('RGB')
try:
    with sync_playwright() as p:
        browser=p.chromium.launch()
        frames={}
        for mode in ('full','split'):
            page=browser.new_page(viewport={'width':1344,'height':756},reduced_motion='reduce')
            page.clock.set_fixed_time(datetime(2026,12,21,19,tzinfo=timezone.utc))
            errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&pond={mode}',wait_until='domcontentloaded')
            page.wait_for_function("document.querySelector('#layered-stage').dataset.roomPainted==='true'",timeout=90000)
            result=page.evaluate("""()=>{
                const bank=document.querySelector('#layered-spillway'),surface=document.querySelector('#layered-pond-surface'),flight=document.querySelector('#layered-pond-flight');
                const output=document.createElement('canvas');output.width=560;output.height=340;
                const g=output.getContext('2d');g.drawImage(bank,0,0);
                if(surface)g.drawImage(surface,60,60);
                if(flight&&!flight.hidden)g.drawImage(flight,0,0);
                return {image:output.toDataURL(),bank:bank.toDataURL(),
                    split:!!surface,flightHidden:flight?.hidden??null,surfacePixels:surface?surface.width*surface.height:bank.width*bank.height};
            }""")
            assert result['split']==(mode=='split')
            if mode=='split':
                assert result['flightHidden'] and result['surfacePixels']<560*340*.35
                for width,height in [(1344,756),(1000,760),(390,844)]:
                    page.set_viewport_size({'width':width,'height':height})
                    page.wait_for_function("""()=>{const a=document.querySelector('#layered-spillway').getBoundingClientRect(),
                       b=document.querySelector('#layered-pond-surface').getBoundingClientRect();
                       return Math.abs(b.x-a.x-a.width*60/560)<.5&&Math.abs(b.y-a.y-a.height*60/340)<.5
                         &&Math.abs(b.width-a.width*470/560)<.5&&Math.abs(b.height-a.height*130/340)<.5;
                    }""",timeout=15000)
            frames[mode]=opaque(result['image'])
            assert not errors,errors
            page.close()
        browser.close()
    a,b=frames['full'].tobytes(),frames['split'].tobytes()
    errors=[abs(x-y) for x,y in zip(a,b)]
    avg=sum(errors)/len(errors)
    # Separate source-over compositing permits only rounding-level RGB
    # differences; this compares every 560 × 340 pixel over the same sky.
    assert avg<.12 and max(errors)<=4,(avg,max(errors))
    print(f'Pond surface: 68% less continuously painted backing area; RGB MAE {avg:.4f}/255, max {max(errors)}.')
finally:
    server.shutdown();server.server_close()
