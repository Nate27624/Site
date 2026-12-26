"""Check connected optics and pendant anchors on the shipped layered scene."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=root))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1344, "height": 756}, reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(f"http://127.0.0.1:{server.server_port}/?view=full")
        page.wait_for_function("""()=>document.querySelector('#layered-water-flow')?.dataset.ready==='true'
            && document.querySelector('#layered-stage')?.accentAtlas.complete && document.querySelector('#layered-stage').dataset.roomPainted==='true'
            && !document.querySelector('#layered-greenhouse').hidden && ['star-beam','garden-lamps','reading-chair'].every(id=>document.querySelector('#layered-stage').realmVisualReady(id))""",timeout=120000)
        assert page.evaluate("""()=>{
            const c=document.querySelector('#layered-star-beam');
            const ctx=c.getContext('2d');
            const row=y=>{
                const d=ctx.getImageData(50,y*2,68,1).data;
                return d.filter((v,i)=>i%4===3&&v>30).length;
            };
            // A narrow, connected warm-to-cold source, not a rectangular fill.
            return row(7)===0&&row(10)>0&&row(10)<row(45)&&row(45)<row(106);
        }""")
        assert page.evaluate("""()=>{
            const c=document.querySelector('#layered-garden-lamps'),ctx=c.getContext('2d');
            const p=(x,y)=>ctx.getImageData(Math.round((x-1338)*c.width/146),
                Math.round((y-151)*c.height/105),1,1).data;
            return p(1394,164)[3]>140&&p(1440.5,188)[3]>140&&p(1371,201)[3]<20;
        }""")
        lamps = page.locator("#layered-garden-lamps")
        still = lamps.evaluate("c=>c.toDataURL()")
        page.wait_for_timeout(350)
        assert still == lamps.evaluate("c=>c.toDataURL()")
        page.emulate_media(reduced_motion="no-preference")
        # Both chain roots remain painted while the active lantern body changes.
        b = lamps.bounding_box()
        page.mouse.click(b["x"] + (1395-1338)*b["width"]/146, b["y"] + (215-151)*b["height"]/105)
        page.wait_for_function("still=>document.querySelector('#layered-garden-lamps').toDataURL()!==still", arg=still)
        assert page.evaluate("""()=>{
            const c=document.querySelector('#layered-garden-lamps'),ctx=c.getContext('2d');
            return [[1394,164],[1440.5,188]].every(([x,y])=>ctx.getImageData(
                Math.round((x-1338)*c.width/146),Math.round((y-151)*c.height/105),1,1).data[3]>140);
        }""")
        scope = page.locator("#layered-brass-scope")
        page.evaluate("""window.upperScope=()=>{
            const c=document.getElementById('layered-brass-scope');
            const p=c.getContext('2d').getImageData(124,22,45,29).data;
            return p.reduce((count,a,i)=>count+(i%4===3&&a>160),0);
        }""")
        top = page.evaluate("upperScope()")
        b = scope.bounding_box()
        page.mouse.click(b["x"]+87/148*b["width"], b["y"]+56/178*b["height"])
        page.wait_for_function("old=>upperScope()>old+10", arg=top, timeout=5000)
        assert not errors, errors
        browser.close()
finally:
    server.shutdown()
    server.server_close()

print("Tapered observatory optics, telescope focus, and fixed greenhouse pendant anchors verified.")
