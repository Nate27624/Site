"""Check the clock-to-shelf floor line and the journal's idle/reduced-motion poses."""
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
            page.goto(f'http://127.0.0.1:{server.server_port}/?view=full')
            page.wait_for_function("""() => ['open-journal','observatory-library','library-east'].every(id=>{
                const c=document.getElementById('layered-'+id);
                return c && c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data[3]>100;
            })""")
            foot = page.evaluate("""() => {
                const world=document.getElementById('layered-stage').getBoundingClientRect();
                return ['observatory-library','library-east'].map(id=>{
                    const c=document.getElementById('layered-'+id),r=c.getBoundingClientRect();
                    const pixels=c.getContext('2d').getImageData(6,0,1,c.height).data;
                    let last=-1;
                    for(let i=0;i<c.height;i++)if(pixels[4*i+3]>150)last=i;
                    return (r.top+last*r.height/c.height-world.top)*756/world.height;
                });
            }""")
            assert 313 <= foot[0] <= 318 and abs(foot[0]-foot[1]-8) < .6, foot
            journal = page.locator('#layered-open-journal')
            frames = journal.evaluate("""async c=>{
                const g=c.getContext('2d'),left=()=>[...g.getImageData(31,66,20,24).data].join(',');
                const anchor=left(),frames=new Set();
                for(let i=0;i<22;i++){
                    frames.add(c.toDataURL());
                    if(left()!==anchor)return {anchor:false,frames:frames.size};
                    await new Promise(r=>setTimeout(r,190));
                }
                return {anchor:true,frames:frames.size};
            }""")
            assert frames['anchor'], frames
            if motion == 'reduce':
                assert frames['frames'] == 1, frames
            else:
                assert frames['frames'] > 3, frames
            page.close()
        browser.close()
finally:
    server.shutdown()
print('Library feet follow the clock plinth; the idle curl is local and honors reduced motion.')
