"""Exercise the authored desk swivel including the reduced-motion fallback."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for reduced in ('no-preference', 'reduce'):
            page = browser.new_page(viewport={'width': 1344, 'height': 756}, reduced_motion=reduced)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            page.wait_for_function("document.getElementById('layered-desk-chair').naturalWidth > 0")
            stage = page.locator('#layered-stage').bounding_box()
            sx = stage['width'] / 1344
            sy = stage['height'] / 756

            def point(x, y):
                return stage['x'] + x * sx, stage['y'] + y * sy

            page.wait_for_function("""()=>{
                const c = document.getElementById('layered-desk-keys');
                if (!c || c.hidden) return false;
                const px=(x,y)=>c.getContext('2d').getImageData(
                    Math.floor((x-1254)*c.width/86), Math.floor((y-452)*c.height/24), 1, 1
                ).data;
                const deck=px(1269,469), edge=px(1310,475);
                return px(1288,462)[3] > 240 && edge[3] > 100 && deck[3] < edge[3];
            }""")
            idle = page.locator('#layered-desk-chair').evaluate('(e) => e.style.opacity')
            cursor = page.locator('[data-seat=seated]')
            page.mouse.click(*point(991, 427))
            assert cursor.count() == 1
            final_heading = -2 * 180 / 3.141592653589793
            swivel = page.locator('.desk-chair-swivel')

            if reduced == 'no-preference':
                assert swivel.count() == 1
                page.wait_for_function("""()=>{
                    const cursor = document.querySelector('[data-seat=seated]');
                    const chair = document.querySelector('.desk-chair-swivel');
                    if (Number(cursor?.dataset.heading) < 20 || Number(cursor?.dataset.heading)>140
                        || !chair || Number(chair.style.opacity)<.95) return false;
                    const g=chair.getContext('2d');
                    const cushion=g.getImageData(37,12,160,146).data;
                    let textured=0;
                    const shades=new Set();
                    for(let i=0;i<cushion.length;i+=4){
                        const [r,green,b,a]=[cushion[i],cushion[i+1],cushion[i+2],cushion[i+3]];
                        if(a>215 && r>120 && r>1.6*green && r>1.3*b){
                            textured++;
                            shades.add(r+' '+green+' '+b);
                        }
                    }
                    // A real material sample carries many close variations,
                    // unlike a flat fill or a couple of hand-painted bands.
                    return textured>170 && shades.size>80;
                }""")
                page.wait_for_function("Number(document.querySelector('[data-seat=seated]').dataset.heading) > 200")
                swivel.wait_for(state='detached')
                assert abs(float(cursor.get_attribute('data-heading')) - final_heading) < .01
                page.mouse.move(*point(920, 430))
                assert cursor.count() == 0
                page.mouse.click(*point(991, 427))
                assert swivel.count() == 1
                page.mouse.move(*point(920, 430))
                swivel.wait_for(state='detached')
            else:
                assert swivel.count() == 0
                assert abs(float(cursor.get_attribute('data-heading')) - final_heading) < .01
            assert page.locator('#layered-desk-chair').evaluate('(e) => e.style.opacity') == idle
            assert not errors, errors
        browser.close()
finally:
    server.shutdown()
