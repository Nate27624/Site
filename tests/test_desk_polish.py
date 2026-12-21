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
            model = page.locator('#desk-chair-pose')
            model.wait_for(state='visible')
            idle = model.evaluate('(e) => e.toDataURL()')
            assert model.evaluate("""art=>{
                const source = document.getElementById('layered-desk-chair');
                const sample=document.createElement('canvas');
                sample.width=art.width;sample.height=art.height;
                sample.getContext('2d').drawImage(source,0,0,art.width,art.height);
                return art.toDataURL()===sample.toDataURL();
            }"""), 'The resting canvas must preserve the original painted chair exactly'
            cursor = page.locator('#layered-player')
            page.mouse.move(*point(952, 443))
            page.evaluate("""()=>{
                window.deskFrames=[];
                function sample(){
                    const p=document.querySelector('#layered-player'), b=p.getBoundingClientRect();
                    if(p.dataset.deskMotion){
                        const old=document.getElementById('layered-desk-chair');
                        const chair=document.getElementById('desk-chair-pose');
                        deskFrames.push({phase:p.dataset.deskMotion,x:b.x,y:b.y,time:performance.now(),
                          heading:Number(p.dataset.heading),oldOpacity:old.style.opacity,
                          opacity:getComputedStyle(chair).opacity,hidden:p.hidden,
                          anchor:p.style.left,mask:p.style.maskImage});
                    }
                    requestAnimationFrame(sample);
                }
                requestAnimationFrame(sample);
            }""")
            page.mouse.click(*point(970, 442))
            final_heading = -2 * 180 / 3.141592653589793
            swivel = page.locator('.desk-chair-swivel')

            if reduced == 'no-preference':
                assert swivel.count() == 1
                page.wait_for_function("""()=>{
                    const cursor = document.querySelector('#layered-player');
                    if (cursor.dataset.deskMotion !== 'swivel') return false;
                    const h=Number(cursor.dataset.heading);
                    if(Math.cos(h*Math.PI/180)<0.15)return false;
                    const layers=['desk-chair-pose','desk-chair-foreground'];
                    const shades=new Set();
                    let paintedHighlights=0;
                    for(const id of layers){
                        const g=document.getElementById(id).getContext('2d');
                        const pixels=g.getImageData(30,8,185,160).data;
                        for(let i=0;i<pixels.length;i+=4){
                            const [r,g,b,a]=[pixels[i],pixels[i+1],pixels[i+2],pixels[i+3]];
                            if(a>215 && r>110 && r>1.5*g && r>1.2*b){
                                shades.add(r+' '+g+' '+b);
                                if(r>211)paintedHighlights++;
                            }
                        }
                    }
                    // The original leather's warm highlights must survive
                    // in painted turns, not just in the home pose.
                    return shades.size>80 && paintedHighlights>=25;
                }""")
                swivel.wait_for(state='detached')
                assert abs(float(cursor.get_attribute('data-heading')) - final_heading) < .01
                page.mouse.move(*point(920, 450))
                page.wait_for_function("document.querySelector('#layered-player').dataset.deskMotion==='depart'")
                page.wait_for_function("!document.querySelector('#layered-player').dataset.deskMotion")
                for required in ('approach','contact','swivel','settled','push','depart'):
                    assert page.evaluate("(phase)=>deskFrames.some(f=>f.phase===phase)", required), required
                turn = page.evaluate("deskFrames.filter(f=>['contact','swivel','settled'].includes(f.phase))")
                turn = [f['heading'] for f in turn]
                total = sum((b-a+180) % 360-180 for a,b in zip(turn,turn[1:]))
                assert 352 < total < 362, total
                frames = page.evaluate("deskFrames")
                assert all(f['oldOpacity']=='0' and f['opacity']=='1' and not f['hidden'] for f in frames)
                for a,b in zip(frames, frames[1:]):
                    # Bound displacement by elapsed time so a throttled CI
                    # frame doesn't look like an animation discontinuity.
                    assert abs(a['y']-b['y']) < 5+.45*(b['time']-a['time']), (a,b)
                assert not any(f['mask'] for f in frames if f['phase'] in ('push','depart'))
                # Exit halfway through the turn: take the current pose, keep
                # the same model mounted, and let it coast to its home angle.
                page.mouse.click(*point(991, 427))
                page.wait_for_function("document.querySelector('#layered-player').dataset.deskMotion==='swivel'&&Number(document.querySelector('#layered-player').dataset.heading)>25")
                page.mouse.move(*point(925, 458))
                page.wait_for_function("document.querySelector('#layered-player').dataset.deskMotion==='push'")
                page.wait_for_function("!document.querySelector('#layered-player').dataset.deskMotion")
                page.wait_for_function("(idle)=>document.querySelector('#desk-chair-pose').toDataURL()===idle", arg=idle)
            else:
                assert swivel.count() == 0
                assert abs(float(cursor.get_attribute('data-heading')) - final_heading) < .01
                page.mouse.move(*point(920, 450))
                page.wait_for_function("!document.querySelector('#layered-player').dataset.deskMotion")
            assert model.evaluate('(e) => e.toDataURL()') == idle
            assert not errors, errors
        browser.close()
finally:
    server.shutdown()
