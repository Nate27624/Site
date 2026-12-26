"""Exercise the authored desk swivel including the reduced-motion fallback."""
from datetime import datetime, timezone, timedelta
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
            if reduced=='no-preference':
                # Expose the actual renderer to sample fixed angles without
                # adding a test hook to the published bundle.
                player_js = (root / 'src/player/interactions/desk.js').read_text()
                source = player_js.replace('function stopDeskSwivel(){',
                    'window.testRenderDesk=deskPose;function stopDeskSwivel(){',1)
                page.route('**/src/player/interactions/desk.js*',lambda route:
                    route.fulfill(body=source,content_type='text/javascript'))
            page.clock.install(time=datetime(2026,12,21,12,tzinfo=timezone.utc))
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
            fit = model.evaluate("""art=>{
                const source=document.getElementById('layered-desk-chair');
                const sample=document.createElement('canvas');
                sample.width=240;sample.height=276;
                const g=sample.getContext('2d');g.drawImage(source,0,0,240,276);
                const original=g.getImageData(0,0,240,276).data;
                const projection=document.createElement('canvas');projection.width=318;projection.height=321;
                const projected=projection.getContext('2d');projected.drawImage(art,0,0,318,321);
                const rendered=projected.getImageData(39,45,240,276).data;
                let both=0,either=0;
                for(let i=3;i<original.length;i+=4){
                    const a=original[i]>110,b=rendered[i]>110;
                    both+=a&&b;either+=a||b;
                }
                return both/either;
            }""")
            assert fit>.83, fit
            if reduced=='no-preference':
                sweep=page.evaluate("""()=>{
                    const c=document.getElementById('desk-chair-pose'),g=c.getContext('2d'),{width,height}=c;
                    let prior=null,minOverlap=1,maxColorStep=0,touchesEdge=false;
                    for(let angle=0;angle<=360;angle+=2){
                        testRenderDesk(angle*Math.PI/180);
                        const pixels=g.getImageData(0,0,width,height).data;
                        let both=0,either=0,surface=0,delta=0;
                        for(let i=3;i<pixels.length;i+=4){
                            const offset=(i-3)/4,x=offset%width,y=Math.floor(offset/width);
                            const visible=pixels[i]>110,p=prior?.[i]>110;
                            if(visible&&(x<2||x>width-3||y<2||y>height-3))touchesEdge=true;
                            both+=visible&&p;either+=visible||p;
                            if(visible&&p&&y<height*.73){
                                surface++;
                                for(let c=1;c<=3;c++)delta+=Math.abs(pixels[i-c]-prior[i-c]);
                            }
                        }
                        if(prior){
                            minOverlap=Math.min(minOverlap,both/either);
                            maxColorStep=Math.max(maxColorStep,delta/(surface*3));
                        }
                        prior=pixels;
                    }
                    testRenderDesk(0);
                    return {minOverlap,maxColorStep,touchesEdge};
                }""")
                assert sweep['minOverlap']>.944 and sweep['maxColorStep']<16, sweep
                assert not sweep['touchesEdge'], sweep
            # Sample authored motion at deterministic virtual frame times;
            # frame-rate measurement is handled by the benchmark, not this test.
            if reduced=='no-preference':
                page.clock.pause_at(datetime.fromtimestamp(page.evaluate("Date.now()")/1000,tz=timezone.utc)+timedelta(seconds=2))
            def wait_virtual(script, arg=None, limit=5000):
                for _ in range(limit//50+1):
                    value=page.evaluate(script) if arg is None else page.evaluate(script,arg)
                    if value:return
                    page.clock.run_for(50)
                raise AssertionError("Condition did not settle within virtual duration: "+script[:200])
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
                          opacity:chair.hasAttribute('data-scene-v2-source')?(chair.style.opacity||'1'):getComputedStyle(chair).opacity,hidden:p.hidden,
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
                wait_virtual("""()=>{
                    const cursor = document.querySelector('#layered-player');
                    if (cursor.dataset.deskMotion !== 'swivel') return false;
                    const h=Number(cursor.dataset.heading);
                    if(Math.cos(h*Math.PI/180)<0.15)return false;
                    const layers=['desk-chair-pose','desk-chair-foreground'];
                    const shades=new Set();
                    let paintedHighlights=0;
                    for(const id of layers){
                        const g=document.getElementById(id).getContext('2d');
                        const d=g.canvas.width/318;
                        const pixels=g.getImageData(Math.floor(69*d),Math.floor(39*d),Math.ceil(210*d),Math.ceil(188*d)).data;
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
                wait_virtual("!document.querySelector('.desk-chair-swivel')")
                assert abs(float(cursor.get_attribute('data-heading')) - final_heading) < .01
                page.mouse.move(*point(920, 450))
                wait_virtual("document.querySelector('#layered-player').dataset.deskMotion==='depart'")
                wait_virtual("!document.querySelector('#layered-player').dataset.deskMotion")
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
                wait_virtual("document.querySelector('#layered-player').dataset.deskMotion==='swivel'&&Number(document.querySelector('#layered-player').dataset.heading)>25")
                page.mouse.move(*point(925, 458))
                wait_virtual("document.querySelector('#layered-player').dataset.deskMotion==='push'")
                wait_virtual("!document.querySelector('#layered-player').dataset.deskMotion")
                wait_virtual("(idle)=>document.querySelector('#desk-chair-pose').toDataURL()===idle", arg=idle)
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
