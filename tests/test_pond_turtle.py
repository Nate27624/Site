"""The waterfall-facing turtle settles into a grounded meditation pose."""
from datetime import datetime, timezone, timedelta
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from browser_fixture import release_root, visit, reload_home, assert_release
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = release_root(Path(__file__).resolve().parents[1])
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/?view=full&v=213'
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for touch in [False, True]:
            viewport = {'width': 390, 'height': 844} if touch else {'width': 1344, 'height': 756}
            page = browser.new_page(viewport=viewport, is_mobile=touch, has_touch=touch,
                                    reduced_motion='reduce' if touch else 'no-preference')
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.clock.install(time=datetime(2026,12,21,12,tzinfo=timezone.utc))
            visit(page,url)
            stage = page.locator('#layered-stage')
            shore = page.locator('#layered-tree-roots')
            turtle = page.locator('#layered-pond-turtle')
            button = page.get_by_role('button', name='Toggle pond turtle meditation')
            raw_button = page.locator('#layered-pond-turtle-hit')
            expect(button).to_be_visible()
            page.wait_for_function("""()=>{
                const img=document.getElementById('layered-blossom-tree'),tree=img.swayCanvas||img;
                return img.naturalWidth>0&&!tree.hidden&&getComputedStyle(tree).visibility==='visible'
                   &&getComputedStyle(tree).display!=='none';
            }""")
            page.wait_for_function("""() => {
                const c=document.getElementById('layered-tree-roots'),g=c.getContext('2d');
                const d=c.width/94,a=(x,y)=>g.getImageData(Math.floor(x*d),Math.floor(y*d),1,1).data[3];
                return a(36,13)===0 && a(24,37)>160;
            }""")
            expect(shore).to_be_visible()
            expect(stage).to_have_attribute('data-pond-turtle', 'bank')
            expect(stage).to_have_attribute('data-pond-turtle-facing', 'waterfall')
            assert turtle.evaluate("""c=>{
                const g=c.getContext('2d'),a=(x,y)=>g.getImageData(Math.floor(x*c.width/40),Math.floor(y*c.height/29),1,1).data[3];
                return a(6,15)>150&&a(10,8)===0;
            }"""), 'The low head should be on the waterfall-facing left.'
            # Exercise the full pose transition on a controlled clock rather
            # than treating the headless machine's frame scheduling as the pose.
            if not touch:
                page.clock.pause_at(datetime.fromtimestamp(page.evaluate("Date.now()")/1000,tz=timezone.utc)+timedelta(seconds=2))
            before=turtle.evaluate('c=>c.toDataURL()')
            anchor=turtle.bounding_box()
            stage.evaluate("""s=>{
                window.turtleStates=[];
                window.turtleFrames=new Set();
                new MutationObserver(()=>{
                    window.turtleStates.push(s.dataset.pondTurtle);
                    if(['posing','resting'].includes(s.dataset.pondTurtle)){
                        const direction=s.dataset.pondTurtle;
                        const c=document.getElementById('layered-pond-turtle');
                        const sample=()=>{
                            if(s.dataset.pondTurtle!==direction)return;
                            window.turtleFrames.add(c.toDataURL());
                            requestAnimationFrame(sample);
                        };
                        requestAnimationFrame(sample);
                    }
                }).observe(s,{attributes:true,attributeFilter:['data-pond-turtle']});
            }""")
            if touch:
                button.tap()
            else:
                button.click()
                page.clock.run_for(1100)
            expect(stage).to_have_attribute('data-pond-turtle', 'posed')
            expect(raw_button).to_be_visible()
            expect(raw_button).to_have_attribute('aria-pressed', 'true')
            expect(turtle).to_be_visible()
            assert turtle.bounding_box()==anchor
            assert turtle.evaluate("""c=>{
                const g=c.getContext('2d'),p=(x,y)=>g.getImageData(Math.floor(x*c.width/40),Math.floor(y*c.height/29),1,1).data;
                const cane=p(5,12);
                return p(10,8)[3]>200&&p(18,22)[3]>200&&cane[3]>180&&cane[0]>cane[1];
            }"""), 'The turtle raises its head and keeps its feet on the bank.'
            assert turtle.evaluate('c=>c.toDataURL()')!=before
            assert page.locator('#layered-pond-turtle-flight').count()==0
            states=page.evaluate('window.turtleStates')
            if not touch:
                assert 'posing' in states and page.evaluate('window.turtleFrames.size')>=5
            page.evaluate('window.turtleFrames.clear()')
            if touch:
                button.tap()
            else:
                button.press('Enter')
                page.clock.run_for(1100)
            expect(stage).to_have_attribute('data-pond-turtle', 'bank')
            expect(raw_button).to_have_attribute('aria-pressed', 'false')
            assert turtle.evaluate('c=>c.toDataURL()')==before
            if not touch:
                assert 'resting' in page.evaluate('window.turtleStates')
                assert page.evaluate('window.turtleFrames.size')>=5
                # Interrupt a rise, then make sure the cancelled animation cannot
                # leave a queued frame that changes the turtle after it rests.
                raw_button.dispatch_event('click')
                page.clock.run_for(280)
                raw_button.dispatch_event('click')
                page.clock.run_for(1100)
                expect(stage).to_have_attribute('data-pond-turtle', 'bank')
                page.clock.run_for(850)
                assert turtle.evaluate('c=>c.toDataURL()')==before
            raw_button.dispatch_event('click')
            if not touch:page.clock.run_for(1100)
            expect(stage).to_have_attribute('data-pond-turtle', 'posed')
            expect(stage).to_have_attribute('data-pond-frog', 'perched')
            assert not errors,errors
            assert_release(page);page.close()
        browser.close()
finally:
    server.shutdown()
print('The turtle faces the waterfall and toggles meditation without jumping or losing its hit area')
