"""The beanbag is retained and the mini TV loop stays in its screen."""
from datetime import datetime, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for reduced in ('no-preference', 'reduce'):
            page = browser.new_page(viewport={'width': 1344, 'height': 756}, reduced_motion=reduced)
            page.clock.install()
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&v=222&debug=1')
            screen = page.locator('#layered-mountain-screen')
            seat = page.locator('#layered-lounge-beanbag')
            expect(screen).to_be_visible()
            expect(seat).to_be_visible()
            page.wait_for_function("""() => {
                const art=(id,x,y)=>{
                    const c=document.getElementById(id),d=c.width/(id==='layered-lounge-beanbag'?81:55);
                    return c.getContext('2d').getImageData(Math.floor(x*d),Math.floor(y*d),1,1).data;
                };
                const seat=art('layered-lounge-beanbag',43,27);
                const flame=art('layered-mountain-screen',20,30);
                const bezel=art('layered-mountain-screen',52,25);
                return seat[3]===255&&seat[0]<100&&seat[1]<100&&seat[2]<100
                    &&flame[3]===255&&flame[0]>140&&flame[0]>flame[2]*1.4&&bezel[3]===0;
            }""")
            assert seat.evaluate('''c=>{
                const g=c.getContext('2d');
                for(let y=23;y<=31;y+=2)for(let x=25;x<=46;x+=2){
                    const [r,gc,b,a]=g.getImageData(Math.floor(x*c.width/81),Math.floor(y*c.height/59),1,1).data;
                    if(a!==255||Math.min(r,gc,b)<44)return false;
                }
                return true;
            }'''), 'The seat is softly shaded fabric, not a dark cutout.'
            assert screen.evaluate('''c=>{
                const g=c.getContext('2d'),lit=(x,y)=>{
                    const [r,gg,b,a]=g.getImageData(Math.floor((4+x)*c.width/55),Math.floor((10+y-.21*x)*c.height/50),1,1).data;
                    return r>120&&r>b*1.5&&a===255;
                };
                return [11,16,20,25,30,35].filter(x=>lit(x,24)).length>=5
                    && [14,20,25,31].some(x=>lit(x,13));
            }'''), 'The close-up fire fills a wide area of the TV.'
            chair_before = seat.evaluate('c=>c.toDataURL()')
            assert screen.bounding_box()['y'] < seat.bounding_box()['y']
            now=page.evaluate("Date.now()")
            page.clock.pause_at(datetime.fromtimestamp((now+3000)/1000,timezone.utc))
            tv_frames=set()
            for _ in range(10):
                tv_frames.add(screen.evaluate("c=>c.toDataURL()"))
                page.clock.run_for(85)
            result=len(tv_frames)
            page.clock.resume()
            assert (result >= 4 if reduced == 'no-preference' else result == 1), result
            assert seat.evaluate('c=>c.toDataURL()') == chair_before
            stage=page.locator('#layered-stage')
            def point(x,y):
                box=stage.bounding_box()
                return box['x']+box['width']*x/1344,box['y']+box['height']*y/756
            player=page.locator('#layered-player')
            remote=player.locator('.wii-remote')
            for name in ('lounge-wii-console','lounge-snes-console'):
                expect(page.locator('#layered-'+name)).to_be_visible()
            assert stage.evaluate('''s=>{
                // Both consoles have opaque faces on the same recessed shelf,
                // not outside the uprights or across the exposed front lip.
                const alpha=(id,x,y)=>{
                  const c=document.getElementById('layered-'+id);
                  return c.getContext('2d').getImageData(Math.floor((x-236)*c.width/73),Math.floor((y-437)*c.height/42),1,1).data[3];
                };
                return alpha('lounge-wii-console',250,465)>240
                    && alpha('lounge-snes-console',283,455)>240
                    && ['lounge-wii-console','lounge-snes-console','lounge-media-bay']
                        .every(id=>alpha(id,237,469)===0&&alpha(id,262,472)===0);
            }''')
            if reduced=='reduce':
                page.get_by_role('button',name='Sit on beanbag').press('Enter')
            else:
                page.mouse.click(*point(328,466))
            expect(player).to_have_attribute('data-seat','seated')
            expect(stage).not_to_have_attribute('data-lounge-wii','playing')
            expect(player.locator('.wii-disc')).to_be_hidden()
            expect(remote).to_be_hidden()
            # Follow the same short push-off as the sofa, rather than snapping
            # from the cushion to the mouse, and keep following a moving target.
            # Step the same animation timestamps deterministically: a loaded
            # host can supply fewer physical frames even when the path is sound.
            now=page.evaluate('Date.now()')
            page.clock.pause_at(datetime.fromtimestamp((now+3000)/1000,timezone.utc))
            player.evaluate('''p=>{
                const frames=window.beanbagFrames=[],start=performance.now(),box=p.parentElement.getBoundingClientRect();
                const move=(x,y)=>window.dispatchEvent(new PointerEvent('pointermove',{
                    clientX:box.left+x*box.width/1344,clientY:box.top+y*box.height/756,pointerType:'mouse'
                }));
                move(453,488);
                let retarget=false;
                function sample(now){
                    const r=p.getBoundingClientRect();
                    frames.push({x:r.x,y:r.y,visible:!p.hidden,exiting:p.style.scale!==''});
                    if(!retarget&&now-start>170){move(547,490);retarget=true}
                    if(now-start<800)requestAnimationFrame(sample);
                }
                requestAnimationFrame(sample);
            }''')
            page.clock.run_for(830)
            frames=page.evaluate('window.beanbagFrames')
            page.clock.resume()
            assert all(frame['visible'] for frame in frames)
            assert frames[-1]['x']>480 and not frames[-1]['exiting']
            if reduced=='reduce':
                assert not any(frame['exiting'] for frame in frames)
            else:
                flight=[frame for frame in frames if frame['exiting']]
                assert len(flight)>=7 and any(340<frame['x']<435 for frame in flight)
            expect(player).not_to_have_attribute('data-seat','seated')
            if reduced=='reduce':
                page.get_by_role('button',name='Load Wii disc and play bowling').press('Enter')
                expect(stage).not_to_have_attribute('data-wii-loading','approach')
            else:
                # Tapping the neighboring SNES must not start the Wii.
                page.mouse.click(*point(286,454))
                expect(stage).not_to_have_attribute('data-wii-loading','approach')
                stage.evaluate('''s=>{
                    window.loadSteps=[];
                    window.sawBoot=false;
                    const tv=document.getElementById('layered-mountain-screen').getContext('2d');
                    new MutationObserver(()=>{
                        const phase=s.dataset.wiiLoading;
                        if(phase)window.loadSteps.push(phase);
                        if(phase==='return'){
                            const [r,g,b]=tv.getImageData(Math.floor(29*tv.canvas.width/110),Math.floor(43*tv.canvas.height/100),1,1).data;
                            window.sawBoot=performance.now()<s.wiiStartedAt&&b>r+25&&g>r+15;
                        }
                    }).observe(s,{attributes:true,attributeFilter:['data-wii-loading']});
                }''')
                disc=player.locator('.wii-disc')
                now=page.evaluate("Date.now()")
                page.clock.pause_at(datetime.fromtimestamp((now+3000)/1000,timezone.utc))
                page.mouse.click(*point(255,463))
                page.mouse.move(*point(257,464))
                expect(disc).to_be_visible()
                expect(player).to_have_attribute('data-seat','loading')
                expect(remote).to_be_hidden()
                page.clock.run_for(650)
                expect(stage).to_have_attribute('data-wii-loading','insert')
                assert disc.evaluate('''d=>{
                    const m=d.querySelector('.disc-platter').getScreenCTM();
                    const point=new DOMPoint(0,0).matrixTransform(m);
                    const room=document.getElementById('layered-stage').getBoundingClientRect();
                    return Math.abs(point.x-(room.left+259*room.width/1344))<8
                        && Math.abs(point.y-(room.top+462*room.height/756))<6;
                }''')
                expect(stage).not_to_have_attribute('data-lounge-wii','playing')
                page.clock.run_for(1100)
                page.clock.resume()
            expect(stage).to_have_attribute('data-lounge-wii','playing')
            expect(player).to_have_attribute('data-seat','seated')
            expect(remote).to_be_visible()
            if reduced!='reduce':
                assert page.evaluate('window.loadSteps')==['approach','insert','return']
                assert page.evaluate('window.sawBoot'), 'The TV shows its boot screen on the way back.'
                assert stage.evaluate('''s=>{
                    const plays=Array.from({length:8},(_,i)=>s.wiiShot(s.wiiStartedAt+4400*i+3600).shot);
                    const todo=plays.slice(0,7),labels=todo.map(p=>p.label);
                    const spare=labels.indexOf('SPARE!'),gutter=labels.indexOf('GUTTER');
                    return new Set(labels).size===7&&todo.some(p=>p.label==='STRIKE!'&&p.down===1023)
                        &&todo[spare].before===(1023^todo[spare-1].down)
                        &&todo[spare].down===todo[spare].before
                        &&todo[gutter].down===0&&todo[gutter+1].label==='6 PINS'
                        &&plays[0]===plays[7];
                }''')
                expect(player.locator('.wii-disc')).to_be_hidden()

            assert player.evaluate('''p=>{
                const arrow=p.querySelector('.pointer-arrow');
                const m=arrow.getScreenCTM();
                const tip=new DOMPoint(15,-5).matrixTransform(m);
                const base=new DOMPoint(15,14).matrixTransform(m);
                const tv=document.getElementById('layered-mountain-screen').getBoundingClientRect();
                const dx=tv.x+tv.width/2-base.x, dy=tv.y+tv.height/2-base.y;
                const ax=tip.x-base.x, ay=tip.y-base.y;
                return (dx*ax+dy*ay)/(Math.hypot(dx,dy)*Math.hypot(ax,ay))>.95;
            }'''), 'The seated avatar should aim toward the TV'

            expect(remote.locator('.wii-swing')).to_have_css('animation-name',
                'none' if reduced=='reduce' else 'wiiBowl')
            page.wait_for_function('''() => {
                const c=document.getElementById('layered-mountain-screen').getContext('2d');
                const [r,g,b]=c.getImageData(Math.floor(63*c.canvas.width/110),Math.floor(22*c.canvas.height/100),1,1).data;
                return b>r+35 && g>r+12 && performance.now()>=document.querySelector('#layered-stage').wiiStartedAt;
            }''')
            page.mouse.move(*point(568,503))
            expect(stage).to_have_attribute('data-lounge-wii','idle')
            expect(remote).to_be_hidden()
            page.wait_for_function('''() => {
                const c=document.getElementById('layered-mountain-screen').getContext('2d');
                const [r,g,b]=c.getImageData(Math.floor(63*c.canvas.width/110),Math.floor(22*c.canvas.height/100),1,1).data;
                return r>b*.7;
            }''')
            if reduced!='reduce':
                page.mouse.click(*point(255,463))
                expect(player).to_have_attribute('data-seat','loading')
                page.mouse.move(*point(567,505))
                expect(player.locator('.wii-disc')).to_be_hidden()
                page.wait_for_timeout(1650)
                expect(stage).to_have_attribute('data-lounge-wii','idle')
                expect(remote).to_be_hidden()
            page.get_by_role('button',name='Sit on sofa').press('Enter')
            expect(stage).to_have_attribute('data-lounge-wii','idle')
            expect(player).to_have_attribute('data-lounge','true')
            assert not errors, errors
            page.close()
        # Use actual touch events on a letterboxed mobile scene.
        phone=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion='reduce')
        phone.goto(f'http://127.0.0.1:{server.server_port}/?view=full&v=222')
        stage=phone.locator('#layered-stage')
        expect(phone.locator('#layered-lounge-wii-console')).to_be_visible()
        phone.wait_for_function('''() => {
            const c=document.getElementById('layered-lounge-wii-console');
            return c.getContext('2d').getImageData(Math.floor(38*c.width/146),Math.floor(52*c.height/84),1,1).data[3]===255;
        }''')
        def tap(x,y):
            bounds=stage.bounding_box()
            phone.touchscreen.tap(bounds['x']+bounds['width']*x/1344,
                                  bounds['y']+bounds['height']*y/756)
        tap(328,466)
        expect(phone.locator('#layered-player')).to_have_attribute('data-seat','seated')
        expect(stage).not_to_have_attribute('data-lounge-wii','playing')
        tap(255,463)
        expect(stage).to_have_attribute('data-lounge-wii','playing')
        phone.close()
        browser.close()
finally:
    server.shutdown()
print('The close-up hearth, separate Wii and beanbag controls, disc loading, and touch all pass')
