"""Direct opaque cat clicks land on the adjacent cushions, with sleepy marks."""
from datetime import datetime,timezone,timedelta
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch()
        for motion in ('no-preference','reduce'):
            page=browser.new_page(viewport={'width':1344,'height':756},reduced_motion=motion)
            errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            page.clock.install(time=datetime(2026,12,26,1,tzinfo=timezone.utc));page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light')
            stage=page.locator('#layered-stage');cat=stage.locator('#layered-napping-cat');dream=stage.locator('#layered-cat-dreams');player=stage.locator('#layered-player')
            page.wait_for_function("document.querySelector('#layered-stage').dataset.scenePainted==='true'",timeout=120000)
            page.clock.pause_at(datetime.fromtimestamp(page.evaluate('Date.now()')/1000,tz=timezone.utc)+timedelta(seconds=2))
            before=cat.bounding_box();orig_z=cat.evaluate('c=>getComputedStyle(c).zIndex');
            assert dream.evaluate('c=>c.width*c.height<=2640');assert dream.bounding_box()['y']<before['y']
            frame=lambda: dream.evaluate('c=>c.toDataURL()')
            samples=[frame()]
            for _ in range(4):page.clock.run_for(360);samples.append(frame())
            assert (len(set(samples))>1)==(motion!='reduce'),(motion,len(set(samples)))
            assert dream.evaluate("c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>12)")
            for side in ('left','right'):
                q=cat.evaluate('''(c,side)=>{const g=c.getContext('2d'),im=g.getImageData(0,0,c.width,c.height).data,r=c.getBoundingClientRect();
                  const x0=side==='left'?3:Math.floor(c.width/2)+2,x1=side==='left'?Math.floor(c.width/2)-2:c.width-3;
                  for(let y=Math.floor(c.height*.55);y<c.height-4;y++)for(let x=x0;x<x1;x++){
                   if([[0,0],[1,0],[-1,0],[0,1],[0,-1]].every(([dx,dy])=>im[((y+dy)*c.width+x+dx)*4+3]>175))return [r.left+(x+.5)*r.width/c.width,r.top+(y+.5)*r.height/c.height];
                  }return null;}''',side)
                assert q,(motion,side)
                page.mouse.click(*q);page.clock.run_for(1000)
                expect(player).to_have_attribute('data-seat','seated');expect(stage).to_have_attribute('data-lounge-pet',side)
                assert cat.bounding_box()==before
                pos=player.bounding_box();assert (pos['x']+pos['width']/2<before['x'] if side=='left' else pos['x']+pos['width']/2>before['x']+before['width']),pos
                if side=='right':assert int(cat.evaluate('c=>getComputedStyle(c).zIndex'))>int(player.evaluate('c=>getComputedStyle(c).zIndex'))
                box=stage.bounding_box();page.mouse.move(box['x']+box['width']*.7,box['y']+box['height']*.65);page.clock.run_for(950)
                expect(stage).not_to_have_attribute('data-lounge-pet',side);expect(cat).to_have_css('z-index',orig_z)
            assert not errors,errors;page.close()
        browser.close()
finally:server.shutdown();server.server_close()
print('Click either opaque side of the cat to sit adjacent and pet it; marks animate or remain still in reduced motion.')
