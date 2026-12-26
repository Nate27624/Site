"""Real artwork: restrained exhaust, steady rotor hub, and reduced motion."""
from datetime import datetime, timedelta
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for reduced in ("no-preference", "reduce"):
            page = browser.new_page(viewport={"width": 1344, "height": 756}, reduced_motion=reduced)
            errors = []
            page.on("pageerror", lambda err: errors.append(str(err)))
            now = datetime(2025, 1, 1, 12)
            page.clock.install(time=now)
            page.goto(f"http://127.0.0.1:{server.server_port}/?view=full")
            page.wait_for_function("document.querySelector('#layered-stage')?.dataset.roomPainted==='true'&&document.querySelector('#layered-stage').dataset.furnitureReady==='true'&&['windmill','sky-city','west-isle','thruster'].every(id=>document.querySelector(id==='thruster'?'#layered-rocket + canvas':'#layered-'+id)?.hidden||document.querySelector('#layered-stage').realmVisualReady(id))&&document.querySelector('#layered-water-flow')?.dataset.ready==='true'",timeout=120000)
            page.clock.pause_at(datetime.fromtimestamp(page.evaluate('Date.now()')/1000)+timedelta(seconds=1))
            page.clock.run_for(100)
            page.evaluate("""window.exteriorFrame = () => {
                const rotor=document.querySelector('#layered-windmill');
                const hub=[(181-126)*rotor.width/110,(51+4)*rotor.height/144];
                const mast=[(182-126)*rotor.width/110,(100+4)*rotor.height/144];
                const plumeMask=getComputedStyle(document.querySelector('#layered-rocket')).maskImage;
                const plume=document.querySelector('#layered-rocket + canvas');
                const pixels=plume.getContext('2d').getImageData(0,0,plume.width,plume.height).data;
                let left=plume.width,right=-1;
                for(let y=0;y<plume.height;y++)for(let x=0;x<plume.width;x++){
                    if(pixels[(y*plume.width+x)*4+3]>3){left=Math.min(left,x);right=Math.max(right,x)}
                }
                const rgba=(x,y)=>Array.from(rotor.getContext('2d').getImageData(x,y,1,1).data);
                return {rotor:rotor.toDataURL(), hub:rgba(...hub), mast:rgba(...mast),
                    city:document.querySelector('#layered-sky-city').toDataURL(),
                    island:document.querySelector('#layered-west-isle').toDataURL(),
                    plume:plume.toDataURL(), plumeHidden:plume.hidden,plumeMask,left,right};
            }""")
            frames = [page.evaluate("exteriorFrame()")]
            for delta in (230, 380, 720, 1080):
                page.clock.run_for(delta)
                frames.append(page.evaluate("exteriorFrame()"))
            assert all(f["hub"] == frames[0]["hub"] and f["hub"][3] == 255 for f in frames)
            assert all(f["mast"] == frames[0]["mast"] and f["mast"][3] == 255 for f in frames)
            assert all("18%" in f["plumeMask"] and "34%" in f["plumeMask"] for f in frames)
            if reduced == "reduce":
                assert all(f["plumeHidden"] for f in frames)
                assert all(f == frames[0] for f in frames)
            else:
                assert all(not f["plumeHidden"] and 225 < f["left"] < 500 and 540 < f["right"] < 580 for f in frames)
                for sprite in ("rotor", "city", "island", "plume"):
                    assert len({f[sprite] for f in frames}) == len(frames), sprite
            assert not errors, errors
            page.close()
        browser.close()
finally:
    server.shutdown()
    server.server_close()
print("Exterior rotor registration, exhaust bounds, moving cascades and reduced motion verified.")
