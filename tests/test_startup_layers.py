"""The homepage paints its initial scene without booting the legacy engine."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


server = ThreadingHTTPServer(("127.0.0.1", 0), partial(
    Quiet, directory=str(Path(__file__).resolve().parents[1])))
Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}/"
try:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        modern = browser.new_page(viewport={"width": 1366, "height": 900},
                                  reduced_motion="reduce")
        requests, errors = [], []
        modern.on("request", lambda r: requests.append(r.url))
        modern.on("pageerror", lambda e: errors.append(str(e)))
        modern.goto(base + "?view=full")
        modern.wait_for_selector('#layered-stage[data-room-painted="true"][data-furniture-ready="true"]',timeout=120000)
        modern.wait_for_function("document.querySelector('#layered-water-flow')?.dataset.ready==='true'")
        assert modern.evaluate("""() => performance.getEntriesByName('realm-room-painted').length===1
            && document.querySelector('#layered-sofa').naturalWidth>0
            && !document.querySelector('#layered-house').hidden""")
        assert not any(any(path in url for path in ['legacy-home.js','authored-lounge.js',
            'house-clean-v1.png','characters/orbit/frames']) for url in requests), requests
        assert not errors, errors
        modern.close()

        legacy = browser.new_page(viewport={"width": 1366, "height": 900})
        errors = []
        legacy.on("pageerror", lambda e: errors.append(str(e)))
        legacy.goto(base + "?scene=legacy")
        legacy.wait_for_function("document.getElementById('scene').dataset.engineLayers==='modular'")
        assert legacy.evaluate("""!document.documentElement.classList.contains('layered-home')
            && document.getElementById('orbit-image').naturalWidth>0
            && typeof walkable==='function'""")
        assert not errors, errors
        browser.close()
finally:
    server.shutdown()
    server.server_close()
print("Layered startup, reduced-motion priming, and legacy navigation passed.")
