"""Drink both table mugs and pet the cat without moving its nap spot."""
import re
import os
from datetime import datetime,timezone,timedelta
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from browser_fixture import release_root, visit, reload_home, assert_release
from threading import Thread
from playwright.sync_api import expect, sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = release_root(Path(__file__).resolve().parents[1])
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()

try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for motion, width, height in [('no-preference', 1344, 756), ('reduce', 1180, 850), ('no-preference', 1600, 750)]:
            page = browser.new_page(viewport={'width': width, 'height': height}, reduced_motion=motion)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.clock.install(time=datetime(2026,12,21,12,tzinfo=timezone.utc))
            visit(page,f'http://127.0.0.1:{server.server_port}/?view=full'+os.environ.get('SITE_QUERY',''))
            stage = page.locator('#layered-stage')
            player = stage.locator('#layered-player')
            cup_table = stage.locator('#layered-coffee-table')
            cat = stage.locator('#layered-napping-cat')
            page.wait_for_function("""()=> {
                const cat=document.getElementById('layered-napping-cat');
                return !cat.hidden&&cat.getContext('2d').getImageData(Math.floor(35*cat.width/58),Math.floor(15.5*cat.height/30),1,1).data[3]>80
                 &&document.getElementById('layered-coffee-table').naturalWidth>0;
            }""")
            page.wait_for_function("document.querySelector('#layered-stage').dataset.roomPainted==='true'",timeout=90000)
            page.clock.pause_at(datetime.fromtimestamp(page.evaluate("Date.now()")/1000,tz=timezone.utc)+timedelta(seconds=2))
            box = stage.bounding_box()
            def point(x, y):
                return box['x'] + x * box['width'] / 1344, box['y'] + y * box['height'] / 756

            cat_before = cat.bounding_box()
            page.evaluate("""()=>{
                window.tableArtReads=0;
                const read=CanvasRenderingContext2D.prototype.getImageData;
                CanvasRenderingContext2D.prototype.getImageData=function(...args){
                    const table=document.getElementById('layered-coffee-table'),c=this.canvas;
                    if(!c.id&&c.width===table.naturalWidth&&c.height===table.naturalHeight
                      &&args[0]===0&&args[1]===0&&args[2]===c.width&&args[3]===c.height)window.tableArtReads++;
                    return read.apply(this,args);
                };
            }""")
            for side, x in [('left', 464), ('right', 550)]:
                player.evaluate('''(cursor,side)=>{
                    const table=document.getElementById('layered-coffee-table');
                    window.drinkFrames=[];window.drinkRim=null;
                    const started=performance.now();
                    function sample(){
                        if(cursor.dataset.loungeDrink===side){
                            const a=cursor.getBoundingClientRect(),b=table.getBoundingClientRect();
                            const s=table.parentElement;
                            if(s.dataset.loungeLiftedMug===side&&!window.drinkRim){
                                const c=document.getElementById('realm-coffee-table-clear');
                                const image=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
                                window.drinkRim=Array.from({length:c.width},(_,i)=>{
                                    for(let j=0;j<c.height;j++)if(image[(j*c.width+i)*4+3]>=96)return j*b.height/c.height;
                                    return b.height;
                                });
                            }
                            const x0=Math.max(0,Math.floor((a.left-b.left)*table.naturalWidth/b.width));
                            const x1=Math.min(table.naturalWidth,Math.ceil((a.right-b.left)*table.naturalWidth/b.width));
                            const mugX=b.left+(side==='left'?73.5:240)*b.width/table.naturalWidth;
                            drinkFrames.push([x0,x1,a.bottom-b.top,Math.abs(mugX-(a.left+15))]);
                        }else if(drinkFrames.length||performance.now()-started>4000)return;
                    requestAnimationFrame(sample);
                    }
                    requestAnimationFrame(sample);
                }''',side)
                page.mouse.click(*point(x, 448))
                page.clock.run_for(420)
                expect(player).to_have_attribute('data-lounge-drink', side)
                assert cup_table.evaluate("c=>c.style.opacity==='0'")
                expect(stage).to_have_attribute('data-lounge-lifted-mug', side)
                assert stage.evaluate("s=>!s.sceneV2Stats||s.sceneV2Stats().active"), "A sip must not restore the legacy stack"
                assert page.locator('#realm-coffee-table-clear').is_visible()
                expect(player.locator('.sip-mug image')).to_have_attribute('href', re.compile('^data:image/png'))
                # Lifting the mug must not leave any isolated strokes above the
                # reconstructed rear rim or an alpha hole in the tabletop.
                rim = cup_table.evaluate('''(table,x)=>{
                    const c=document.getElementById('realm-coffee-table-clear'),g=c.getContext('2d');
                    return [...g.getImageData(x,55,1,59).data].filter((_,i)=>i%4===3);
                }''', 74 if side=='left' else 239)
                assert max(rim[:10])<30 and min(rim[40:])>246, rim
                page.clock.run_for(1800 if motion=='no-preference' else 560)
                page.wait_for_function("document.getElementById('layered-coffee-table').style.opacity!=='0'",timeout=3500)
                expect(stage).not_to_have_attribute('data-lounge-lifted-mug', side)
                expect(player).not_to_have_attribute('data-lounge-drink', side)
                frames=page.evaluate('''()=>drinkFrames.map(([l,r,bottom,d])=>
                    [Math.min(...drinkRim.slice(l,r))-bottom,d])''')
                assert len(frames)>6 and min(f[0] for f in frames)>=1.15,(side,width,height,frames)
                assert max(f[1] for f in frames)<=22,(side,width,height,frames)

            assert page.evaluate('window.tableArtReads')==1, 'Both mugs must share one original-table pixel readback.'
            page.get_by_role('button', name='Drink from the left coffee mug').press('Enter')
            expect(player).to_have_attribute('data-lounge-drink', 'left')
            page.mouse.move(*point(780, 474))
            page.clock.run_for(80)
            expect(player).not_to_have_attribute('data-lounge-drink', 'left')
            assert cup_table.evaluate("c=>c.style.opacity!=='0'")

            page.mouse.click(*point(416, 397))
            page.clock.run_for(950)
            expect(player).to_have_attribute('data-seat', 'seated')
            expect(stage).to_have_attribute('data-lounge-pet', 'left')
            assert cat.bounding_box() == cat_before
            assert cat.evaluate("(node)=>node.style.translate===''"), 'the cat must not switch cushions'
            pose_a = player.locator('.pet-glove').get_attribute('transform')
            page.clock.run_for(230)
            pose_b = player.locator('.pet-glove').get_attribute('transform')
            assert (pose_a == pose_b) == (motion == 'reduce')
            page.mouse.move(*point(605, 487))
            page.clock.run_for(80)
            expect(stage).not_to_have_attribute('data-lounge-pet', 'left')
            assert cat.bounding_box() == cat_before

            page.get_by_role('button', name='Sit beside and pet the cat').press('Enter')
            page.clock.run_for(950)
            expect(stage).to_have_attribute('data-lounge-pet', 'left')
            assert not errors, errors
            assert stage.evaluate("s=>!s.sceneV2Stats||s.sceneV2Stats().active")
            assert_release(page);page.close()
        browser.close()
finally:
    server.shutdown()
print('Both original cups can be lifted and replaced, and the cat stays put during petting')
