"""Real-art main-scene regression for authored basement machines."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT)))
Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/?view=full&lab=independent&detail=2&worldDebug=1"
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for suffix in ("", "&objects=world&stairs=independent"):
            page = browser.new_page(viewport={"width": 1440, "height": 1000}, reduced_motion="reduce")
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(url + suffix)
            page.wait_for_function("document.querySelector('#scene').dataset.labArtwork === 'ready'", timeout=30000)
            page.wait_for_function("document.querySelector('#scene').dataset.depthRefined === 'true'")
            result = page.evaluate("""() => {
                const objects = {};
                for(const c of document.querySelectorAll('canvas[data-lab-object]')){
                    const id=c.dataset.labObject;
                    const entry=objects[id] ||= {opaque:0,transparent:0,source:c.dataset.worldSource,scale:c.dataset.rasterScale};
                    const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
                    for(let k=3;k<data.length;k+=4){if(data[k])entry.opaque++;else entry.transparent++;}
                }
                return objects;
            }""")
            assert len(result) == 6, result
            assert all(x["opaque"] and x["transparent"] and x["source"] == "authored-sprite" and x["scale"] == "2" for x in result.values()), result
            assert page.evaluate("worldObjectRecords.get('lab-reactor-core').parent === 'lab-reactor' && worldObjectRecords.get('lab-instrument').tier === 'lower'")
            select=page.locator("#world-object-isolate")
            select.focus()
            select.select_option("lab-reactor-core")
            assert page.evaluate("""() => [...document.querySelectorAll('canvas[data-world-object]')].every(c=>c.hidden===(c.dataset.worldObject!=='lab-reactor-core'))""")
            toggle=page.locator("#world-visibility-toggle")
            toggle.click()
            assert page.evaluate("""() => [...document.querySelectorAll('canvas[data-lab-object]')].every(c=>c.hidden)""")
            toggle.click()
            assert page.evaluate("""() => [...document.querySelectorAll('canvas[data-lab-object]')].every(c=>!c.hidden)""")
            if not suffix:
                assert page.locator("#lab-clean-backing").count() == 1
                assert page.locator("#lab-clean-backing").is_visible()
            assert not errors, errors
            page.close()
        failed = browser.new_page(reduced_motion="reduce")
        failed.route("**/lab-parts/reactor-core.svg", lambda route: route.abort())
        failed.goto(url)
        failed.wait_for_function("document.querySelector('#scene').dataset.labArtwork === 'fallback'")
        assert failed.locator("[data-lab-object]").count() == 0
        assert failed.locator("#lab-clean-backing").count() == 0
        browser.close()
        print("Six authored basement instances, alpha isolation, global visibility, and asset fallback verified.")
finally:
    server.shutdown()
    server.server_close()
