"""Real-art main-scene regression for authored outdoor furnishings."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT)))
Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/?view=full&outdoor=independent&detail=2&worldDebug=1"
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for suffix in ("", "&objects=world&scene=authored"):
            page = browser.new_page(viewport={"width": 1440, "height": 1000}, reduced_motion="reduce")
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(url + suffix)
            page.wait_for_function("document.querySelector('#scene').dataset.outdoorArtwork === 'ready'", timeout=30000)
            page.wait_for_function("document.querySelector('#scene').dataset.depthRefined === 'true'")
            result = page.evaluate("""() => {
                const objects = {};
                for(const c of document.querySelectorAll('canvas[data-outdoor-object]')){
                    const id=c.dataset.outdoorObject;
                    const entry=objects[id] ||= {opaque:0,transparent:0,source:c.dataset.worldSource,scale:c.dataset.rasterScale};
                    const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
                    for(let k=3;k<data.length;k+=4){if(data[k])entry.opaque++;else entry.transparent++;}
                }
                return objects;
            }""")
            if suffix:
                assert page.evaluate("""() => {const d=document.querySelector('#scene').dataset;return d.kitchenArtwork==='ready' && d.greenhouseArtwork==='ready' && d.labArtwork==='ready' && d.observatoryArtwork==='ready' && d.stairArtwork==='independent';}""")
            assert len(result) == 6, result
            assert all(x["opaque"] and x["transparent"] and x["source"] == "authored-sprite" and x["scale"] == "2" for x in result.values()), result
            assert page.evaluate("worldObjectRecords.get('pond-lantern').tier === 'upper' && worldObjectRecords.get('terrace-bench').asset.includes('outdoor-parts') && worldObjectParts.get('pond-lantern')[0] !== worldObjectParts.get('terrace-lantern')[0]")
            select=page.locator("#world-object-isolate")
            select.focus()
            select.select_option("pond-lantern")
            assert page.evaluate("""() => [...document.querySelectorAll('canvas[data-world-object]')].every(c=>c.hidden===(c.dataset.worldObject!=='pond-lantern'))""")
            toggle=page.locator("#world-visibility-toggle")
            toggle.click()
            assert page.evaluate("""() => [...document.querySelectorAll('canvas[data-outdoor-object]')].every(c=>c.hidden)""")
            toggle.click()
            assert page.evaluate("""() => [...document.querySelectorAll('canvas[data-outdoor-object]')].every(c=>!c.hidden)""")
            if not suffix:
                assert page.locator("#outdoor-clean-backing").count() == 1
                assert page.locator("#outdoor-clean-backing").is_visible()
            assert not errors, errors
            page.close()
        failed = browser.new_page(reduced_motion="reduce")
        failed.route("**/outdoor-parts/lantern.svg", lambda route: route.abort())
        failed.goto(url)
        failed.wait_for_function("document.querySelector('#scene').dataset.outdoorArtwork === 'fallback'")
        assert failed.locator("[data-outdoor-object]").count() == 0
        assert failed.locator("#outdoor-clean-backing").count() == 0
        browser.close()
        print("Six authored outdoor instances, alpha isolation, global visibility, and asset fallback verified.")
finally:
    server.shutdown()
    server.server_close()
