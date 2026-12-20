"""Check the portfolio menu's primary links, preview disclosure and keyboard exit."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


root = Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=root)) as server:
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.getenv("SITE_CHROMIUM") or None)
            for width, height in ((1344, 756), (360, 640)):
                page = browser.new_page(viewport={"width": width, "height": height})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/?view=full")
                menu = page.locator("#hud > summary")
                panel = page.locator("#hud-panel")
                workshop = page.locator("#hud-workshop")
                assert not panel.is_visible()
                menu.press("Enter")
                assert panel.is_visible()
                assert page.get_by_role("heading", name="PersonalRealm").is_visible()
                assert page.get_by_role("link", name="Browse my projects").get_attribute("href") == "https://github.com/Nate27624"
                assert page.get_by_role("navigation", name="Quick destinations").get_by_role("link").count() == 4
                assert not workshop.get_by_role("link", name="Original house").is_visible()
                workshop.locator("summary").press("Enter")
                assert workshop.get_by_role("link", name="Original house").is_visible()
                assert panel.evaluate("""el => {
                    const r = el.getBoundingClientRect();
                    return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && el.scrollWidth <= el.clientWidth;
                }""")
                query = page.get_by_role("searchbox", name="Search the web")
                query.fill("cozy pixel art")
                assert query.input_value() == "cozy pixel art"
                assert page.locator("#search-form").get_attribute("action") == "https://www.google.com/search"
                query.press("Escape")
                assert not panel.is_visible()
                assert menu.evaluate("el => el === document.activeElement")
                assert not errors, errors
                page.close()
            browser.close()
    finally:
        server.shutdown()
        thread.join()
print("Portfolio menu passed desktop and compact viewport checks.")
