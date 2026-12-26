"""Check the clock-to-shelf floor line and the journal's idle/reduced-motion poses."""
from datetime import datetime, timezone, timedelta
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for motion in ('no-preference', 'reduce'):
            page = browser.new_page(viewport={'width': 1344, 'height': 756},
                                    reduced_motion=motion)
            source=(root/'src/engine/render/layered-editor.js').read_text()
            needle="const clock=createRoomClock();"
            assert needle in source
            source=source.replace(needle,needle+"window.testRoomTime=t=>{clock.time=t;clock.invalidate();};",1)
            page.route("**/src/engine/render/layered-editor.js*",lambda route:
                       route.fulfill(body=source,content_type="text/javascript"))
            page.clock.install(time=datetime(2026,12,21,12,tzinfo=timezone.utc))
            page.goto(f'http://127.0.0.1:{server.server_port}/?view=full')
            page.wait_for_function("""() => ['open-journal','observatory-library','library-east'].every(id=>{
                const c=document.getElementById('layered-'+id);
                return c && c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data[3]>100;
            })""")
            # Ensure the kitchen clock and the authored room are actually present,
            # then separate logical animation correctness from machine FPS.
            page.wait_for_function("document.querySelector('#layered-stage').dataset.roomPainted==='true' && !!document.querySelector('[data-kitchen-part=grandfather-clock]')",timeout=90000)
            page.clock.pause_at(datetime.fromtimestamp(page.evaluate("Date.now()")/1000,tz=timezone.utc)+timedelta(seconds=2))
            foot = page.evaluate("""() => {
                const world=document.getElementById('layered-stage').getBoundingClientRect();
                function bottom(c,x,alpha=176){
                    const r=c.getBoundingClientRect();
                    const px=Math.round((world.left+x*world.width/1344-r.left)*c.width/r.width);
                    const pixels=c.getContext('2d').getImageData(px,0,1,c.height).data;
                    let last=-1;
                    for(let i=0;i<c.height;i++)if(pixels[4*i+3]>alpha)last=i;
                    return (r.top+last*r.height/c.height-world.top)*756/world.height;
                }
                const clock=document.querySelector('[data-kitchen-part="grandfather-clock"]');
                const hinge=document.getElementById('layered-library-recess');
                const west=document.getElementById('layered-observatory-library');
                const east=document.getElementById('layered-library-east');
                return {
                    clock:bottom(clock,541),
                    datum:[548,562,585.5,605,622].map(x=>[x,bottom(hinge,x,248)]),
                    legPair:[bottom(west,549),bottom(east,588.25)],
                };
            }""")
            for x, y in foot['datum']:
                assert abs(y-(foot['clock']-(x-541)*.226)) < 1.25, foot
            assert abs(foot['legPair'][0]-foot['legPair'][1]-39.25*.226) < .6, foot
            journal = page.locator('#layered-open-journal')
            def anchor():
                return journal.evaluate("c=>[...c.getContext('2d').getImageData(31,66,20,24).data].join(',')")
            page.evaluate("testRoomTime(.1)")
            page.clock.run_for(100)
            first_anchor=anchor()
            samples=set()
            anchored=True
            # Sample the actual whole curl envelope rather than an arbitrary
            # 4-second window that may lie entirely inside the still portion.
            for t in (.2,.9,1.3,1.7,2.1,2.5,2.9,3.3,3.7,4.1,4.4,5.0):
                page.evaluate("t=>testRoomTime(t)",t)
                page.clock.run_for(100)
                samples.add(journal.evaluate("c=>c.toDataURL()"))
                if anchor()!=first_anchor:
                    anchored=False
                    break
            frames={"anchor":anchored,"frames":len(samples)}
            assert frames['anchor'], frames
            if motion == 'reduce':
                assert frames['frames'] == 1, frames
            else:
                assert frames['frames'] > 5, frames
                # A click in either library bay must still cascade both sets.
                before = page.evaluate("""()=>['layered-observatory-library','layered-library-east'].map(id=>document.getElementById(id).toDataURL())""")
                page.evaluate("""()=>{
                    const stage=document.getElementById('layered-stage');
                    const r=document.getElementById('layered-observatory-library').getBoundingClientRect();
                    stage.dispatchEvent(new MouseEvent('click',{bubbles:true,
                        clientX:r.left+r.width*.49,clientY:r.top+r.height*.34}));
                }""")
                page.clock.run_for(900)
                shelves = page.evaluate("""first=>['layered-observatory-library','layered-library-east'].map((id,i)=>document.getElementById(id).toDataURL()!==first[i])""",before)
                assert shelves == [True, True], shelves
            page.close()
        browser.close()
finally:
    server.shutdown()
print('Library feet follow the clock plinth; the idle curl is local and honors reduced motion.')
