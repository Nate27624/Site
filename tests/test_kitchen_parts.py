"""Real-art main-scene regression for authored kitchen island."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT)))
Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/?view=full&kitchen=independent&worldDebug=1"
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for suffix in ("", "&objects=world&stairs=independent"):
            page = browser.new_page(viewport={"width": 1440, "height": 1000}, reduced_motion="reduce")
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(url + suffix)
            page.wait_for_function("document.querySelector('#scene').dataset.kitchenArtwork === 'ready'", timeout=30000)
            page.wait_for_function("document.querySelector('#scene').dataset.depthRefined === 'true'")
            result = page.evaluate("""() => {
                const objects = {};
                for(const c of document.querySelectorAll('canvas[data-kitchen-object]')){
                    const id=c.dataset.kitchenObject;
                    const entry=objects[id] ||= {opaque:0,transparent:0,source:c.dataset.worldSource};
                    const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
                    for(let k=3;k<data.length;k+=4){if(data[k])entry.opaque++;else entry.transparent++;}
                }
                return objects;
            }""")
            assert len(result) == 7, result
            assert all(x["opaque"] and x["transparent"] and x["source"] == "authored-sprite" for x in result.values()), result
            select=page.locator("#world-object-isolate")
            select.focus()
            select.select_option("kitchen-kettle")
            assert page.evaluate("""() => [...document.querySelectorAll('canvas[data-world-object]')].every(c=>c.hidden===(c.dataset.worldObject!=='kitchen-kettle'))""")
            toggle=page.locator("#world-visibility-toggle")
            toggle.click()
            assert page.evaluate("""() => [...document.querySelectorAll('canvas[data-kitchen-object]')].every(c=>c.hidden)""")
            toggle.click()
            assert page.evaluate("""() => [...document.querySelectorAll('canvas[data-kitchen-object]')].every(c=>!c.hidden)""")
            if not suffix:
                assert page.locator("#kitchen-clean-backing").count() == 1
                assert page.locator("#kitchen-clean-backing").is_visible()
            assert not errors, errors
            page.close()
        failed = browser.new_page(reduced_motion="reduce")
        failed.route("**/kitchen-parts/kettle.svg", lambda route: route.abort())
        failed.goto(url)
        failed.wait_for_function("document.querySelector('#scene').dataset.kitchenArtwork === 'fallback'")
        assert failed.locator("[data-kitchen-object]").count() == 0
        assert failed.locator("#kitchen-clean-backing").count() == 0
        browser.close()
        print("Seven authored kitchen instances, alpha isolation, global visibility, and asset fallback verified.")
finally:
    server.shutdown()
    server.server_close()
