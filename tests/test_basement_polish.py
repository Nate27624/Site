"""Check real-art basement dressing remains aligned and cached in the live renderer."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=root))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(f"http://127.0.0.1:{server.server_port}/?view=full")
        page.wait_for_function("document.querySelector('#layered-stage')?.dataset.roomPainted==='true' && document.querySelector('#layered-lab-core')?.dataset.printModel && ['lab-bench','server-rack','lab-shadow','lab-mat','lab-lining','lab-bin'].every(id=>document.querySelector('#layered-stage').realmVisualReady(id))",timeout=120000)
        result = page.evaluate("""async () => {
            const at = (id, x, y) => {
                const [left, top, w, h] = document.querySelector('#layered-stage').realmDefaults[id];
                const c = document.querySelector('#layered-' + id);
                return [...c.getContext('2d').getImageData(
                    Math.round((x-left)*c.width/w), Math.round((y-top)*c.height/h), 1, 1
                ).data];
            };
            const pixel = {
                mat: at('lab-bench',939.2,661),
                outsideMat: at('lab-bench',888,656),
                rack: at('server-rack',744,620),
                contact: at('lab-shadow',848,687),
                edge: at('lab-shadow',816,647)
            };
            const staticIds = ['lab-mat','lab-shadow','lab-lining','lab-bin'];
            const states = () => staticIds.map(id => document.querySelector('#layered-'+id).toDataURL());
            const first = states();
            await new Promise(resolve => setTimeout(resolve,400));
            return {pixel,stable:states().every((value,i) => value===first[i])};
        }""")
        px = result["pixel"]
        assert px["mat"][1] > px["mat"][0] and px["mat"][3] == 255, result
        assert px["outsideMat"][0] > px["outsideMat"][1] and px["outsideMat"][3] == 255, result
        assert px["rack"][3] == 255 and px["contact"][3] > px["edge"][3], result
        assert result["stable"] and not errors, (result, errors)
        browser.close()
        print("Warm oak, teal service mat, rack panel, contact shadow and cached workshop art verified.")
finally:
    server.shutdown()
    server.server_close()
