"""Real-art sprite review smoke test and downloadable comparison screenshots."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
import json
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = root / "homepage-screenshots" / "sprite-review"
out.mkdir(parents=True, exist_ok=True)
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/index.html"
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1600, "height": 1000}, accept_downloads=True)
        errors = []
        def record_error(error):
            errors.append(str(error))
            print("Homepage JavaScript error:", error, flush=True)
        page.on("pageerror", record_error)
        # Normal interactive homepage must boot and advance its animation clock.
        # Catch synchronous startup errors before a long sprite-review timeout.
        page.goto(url + "?view=full")
        assert not errors, errors
        page.wait_for_function("Number(document.querySelector('#scene')?.dataset.ambientStep) >= 2", timeout=20000)
        assert not errors, errors
        page.goto(url + "?view=full&stairs=independent")
        assert not errors, errors
        page.wait_for_function("document.querySelector('#scene')?.dataset.stairArtwork === 'independent' && Number(document.querySelector('#scene')?.dataset.ambientStep) >= 2", timeout=20000)
        assert not errors, errors
        page.goto(url + "?sprites=review")
        assert not errors, errors
        page.wait_for_function("document.querySelector('#scene')?.dataset.spriteMode === 'review' && document.querySelector('#scene')?.dataset.depthRefined === 'true'", timeout=120000)
        cards = page.locator("#sprite-review [data-cards] article")
        assert cards.count() == 91, cards.count()
        page.locator("#sprite-review").screenshot(path=str(out / "comparison.png"))
        with page.expect_download() as dl:
            page.locator("#sprite-review [data-report]").click()
        dl.value.save_as(out / "audit.json")
        report = json.loads((out / "audit.json").read_text())
        assert len(report["objects"]) == 91
        assert all(a["old"] == a["candidate"] + a["removed"] for a in report["objects"])
        assert all(a["candidate"] > 0 for a in report["objects"]), "empty candidate requires investigation"
        for name in ["sofa", "stair-near-rail-top", "stair-near-rail-post-0", "desk-front-rail-top", "desk-front-planter"]:
            page.locator("#sprite-" + name).scroll_into_view_if_needed()
            page.locator("#sprite-" + name).screenshot(path=str(out / (name + ".png")))
        page.goto(url + "?sprites=preview")
        page.wait_for_function("document.querySelector('#scene')?.dataset.spriteMode === 'preview' && document.querySelector('#scene')?.dataset.depthRefined === 'true'", timeout=120000)
        page.locator("#sprite-review [data-close]").click()
        page.screenshot(path=str(out / "candidate-scene.png"))
        assert not errors, errors
        browser.close()
finally:
    server.shutdown()
