"""Check the live layered avatar's movement, seat anchor and return to motion."""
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
            page = browser.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(f"http://127.0.0.1:{server.server_port}/?view=full")
            stage = page.locator("#layered-stage")
            page.wait_for_function("""() => {
                const stage = document.querySelector('#layered-stage');
                return stage?.dataset.foundation === 'raw' && !stage.querySelector('#layered-sofa').hidden;
            }""")
            for width, height in [(1440, 900), (1000, 760)]:
                page.set_viewport_size({"width": width, "height": height})
                box = stage.bounding_box()

                def point(x, y):
                    return [box["x"] + x * box["width"] / 1344, box["y"] + y * box["height"] / 756]

                def verify_at(x, y):
                    p = point(x, y)
                    page.mouse.move(*p)
                    page.wait_for_function("""([x,y]) => {
                        const el = document.querySelector('#layered-player');
                        if (!el || el.hidden || el.style.scale || el.style.left || el.style.top) return false;
                        const a = Number(el.dataset.heading) * Math.PI / 180;
                        const b = el.getBoundingClientRect();
                        return Math.abs(b.x + 15 + 19 * Math.cos(a) - x) < 1.5 &&
                               Math.abs(b.y + 14 + 19 * Math.sin(a) - y) < 1.5;
                    }""", arg=p, timeout=5000)

                verify_at(700, 367)
                verify_at(735, 382)
                page.get_by_role("button", name="Sit on sofa", exact=True).press("Enter")
                page.wait_for_function("""() => {
                    const el = document.querySelector('#layered-player');
                    const stage = el.parentElement.getBoundingClientRect();
                    return el.dataset.seat === 'seated' && !el.style.translate &&
                        Math.abs((parseFloat(getComputedStyle(el).left) + 15) * 1344 / stage.width - 393) < .2 &&
                        Math.abs((parseFloat(getComputedStyle(el).top) + 28) * 756 / stage.height - 402) < .2;
                }""")
                verify_at(700, 367)

            assert not errors, errors
            browser.close()
    finally:
        server.shutdown()
        thread.join()
print("Layered avatar movement, sofa seating and exit passed at both sizes.")
