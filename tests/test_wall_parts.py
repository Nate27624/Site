"""Real-art main-scene regression for authored wall fixtures."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT)))
Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/?view=full&walls=independent&detail=2&worldDebug=1"
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for suffix in ("", "&objects=world&scene=authored"):
            page = browser.new_page(viewport={"width": 1440, "height": 1000}, reduced_motion="reduce")
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(url + suffix)
            page.wait_for_function("document.querySelector('#scene').dataset.wallArtwork === 'ready'", timeout=30000)
            page.wait_for_function("document.querySelector('#scene').dataset.depthRefined === 'true'")
            result = page.evaluate("""() => {
                const objects = {};
                for(const c of document.querySelectorAll('canvas[data-wall-object]')){
                    const id=c.dataset.wallObject;
                    const entry=objects[id] ||= {opaque:0,transparent:0,source:c.dataset.worldSource,scale:c.dataset.rasterScale};
                    const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
                    for(let k=3;k<data.length;k+=4){if(data[k])entry.opaque++;else entry.transparent++;}
                }
                return objects;
            }""")
            if suffix:
                assert page.evaluate("""() => {const d=document.querySelector('#scene').dataset;return d.kitchenArtwork==='ready' && d.greenhouseArtwork==='ready' && d.labArtwork==='ready' && d.observatoryArtwork==='ready' && d.stairArtwork==='independent';}""")
            assert len(result) == 10, result
            assert all(x["opaque"] and x["transparent"] and x["source"] == "authored-sprite" and x["scale"] == "2" for x in result.values()), result
            assert page.evaluate("worldObjectRecords.get('lab-wall-display-a-screen').tier === 'lower' && worldObjectRecords.get('lab-wall-display-a-screen').parent === 'lab-wall-display-a' && worldObjectRecords.get('lab-wall-display-a').kind === 'wall-fixture' && worldObjectRecords.get('lab-wall-display-a').footprint === null && worldObjectRecords.get('observatory-console-screen').tier === 'upper' && worldObjectRecords.get('lab-wall-display-a').sortDepth === worldObjectRecords.get('lab-wall-display-a-screen').sortDepth")
            select=page.locator("#world-object-isolate")
            select.focus()
            select.select_option("lab-wall-display-a-screen")
            assert page.evaluate("""() => [...document.querySelectorAll('canvas[data-world-object]')].every(c=>c.hidden===(c.dataset.worldObject!=='lab-wall-display-a-screen'))""")
            toggle=page.locator("#world-visibility-toggle")
            toggle.click()
            assert page.evaluate("""() => [...document.querySelectorAll('canvas[data-wall-object]')].every(c=>c.hidden)""")
            toggle.click()
            assert page.evaluate("""() => [...document.querySelectorAll('canvas[data-wall-object]')].every(c=>!c.hidden)""")
            if not suffix:
                assert page.locator("#wall-clean-backing").count() == 1
                assert page.locator("#wall-clean-backing").is_visible()
            assert not errors, errors
            page.close()
        failed = browser.new_page(reduced_motion="reduce")
        failed.route("**/wall-parts/lab-wall-display-a-screen.svg", lambda route: route.abort())
        failed.goto(url)
        failed.wait_for_function("document.querySelector('#scene').dataset.wallArtwork === 'fallback'")
        assert failed.locator("[data-wall-object]").count() == 0
        assert failed.locator("#wall-clean-backing").count() == 0
        browser.close()
        print("Ten authored wall fixture instances, alpha isolation, global visibility, and asset fallback verified.")
finally:
    server.shutdown()
    server.server_close()
