"""The citadel ripples spread continuously; the telescope reacts at its new location."""
from functools import partial
from datetime import datetime,timedelta,timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for reduced in ("no-preference", "reduce"):
            page = browser.new_page(viewport={"width": 1344, "height": 756}, reduced_motion=reduced)
            page.clock.install()
            source=(root/'src/engine/render/layered-editor.js').read_text()
            needle='const clock=createRoomClock();'
            assert source.count(needle)==1
            source=source.replace(needle,needle+"window.testRoomTime=t=>{clock.time=t;clock.invalidate();};",1)
            page.route('**/src/engine/render/layered-editor.js*',lambda route:route.fulfill(body=source,content_type='text/javascript'))
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(f"http://127.0.0.1:{server.server_port}/?view=full")
            page.wait_for_function("document.querySelector('#layered-stage')?.dataset.roomPainted==='true' && ['sky-city','brass-scope'].every(id=>document.querySelector('#layered-stage').realmVisualReady(id)) && document.querySelector('#layered-water-flow')?.dataset.ready==='true'",timeout=120000)
            page.clock.pause_at(datetime.fromtimestamp(page.evaluate('Date.now()')/1000,tz=timezone.utc)+timedelta(seconds=2))
            page.evaluate('testRoomTime(0)');page.clock.run_for(160)
            assert page.evaluate("document.querySelector('#layered-stage').realmDefaults['brass-scope']") == [607, 177, 105, 135]
            city = page.locator("#layered-sky-city")
            # Scan the far-left wing, outside the whole painted island. Its
            # changing silhouette must be an outward ripple, not city bob.
            page.evaluate("""window.rippleEdge=()=>{
                const c=document.getElementById('layered-sky-city');
                const p=c.getContext('2d').getImageData(0,66,178,45).data;
                for(let x=0;x<178;x++)for(let y=0;y<45;y++)
                    if(p[(y*178+x)*4+3]>7)return x;
                return 178;
            }""")
            edge = page.evaluate("rippleEdge()")
            assert edge < 178, edge
            frame = city.evaluate("c=>c.toDataURL()")
            page.clock.run_for(850)
            current = page.evaluate("rippleEdge()")
            if reduced == "reduce":
                assert frame == city.evaluate("c=>c.toDataURL()")
                assert edge == current
            else:
                assert current < edge, (edge, current)
                page.clock.resume()
                scope = page.locator("#layered-brass-scope")
                # Click a brass pixel on the new barrel. The projected
                # pivot lifts the objective noticeably, not just its glow.
                page.evaluate("""window.upperScope=()=>{
                    const c=document.getElementById('layered-brass-scope');
                    const p=c.getContext('2d').getImageData(124,22,45,29).data;
                    return p.reduce((count,a,i)=>count+(i%4===3&&a>160),0)
                }""")
                old_top = page.evaluate("upperScope()")
                b = scope.bounding_box()
                page.mouse.click(b["x"] + 87 / 148 * b["width"], b["y"] + 56 / 178 * b["height"])
                page.wait_for_function("old=>upperScope()>old+10", arg=old_top, timeout=2500)
            assert not errors, errors
            page.close()
        browser.close()
finally:
    server.shutdown()
    server.server_close()

print("Citadel outward motion, reduced-motion stillness, and relocated telescope hit verified.")
