"""Exercise the authored desk swivel including the reduced-motion fallback."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for reduced in ('no-preference', 'reduce'):
            page = browser.new_page(viewport={'width': 1344, 'height': 756}, reduced_motion=reduced)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            page.wait_for_function("document.getElementById('layered-desk-chair').naturalWidth > 0")
            stage = page.locator('#layered-stage').bounding_box()
            sx = stage['width'] / 1344
            sy = stage['height'] / 756

            def point(x, y):
                return stage['x'] + x * sx, stage['y'] + y * sy

            idle = page.locator('#layered-desk-chair').evaluate('(e) => e.style.opacity')
            cursor = page.locator('[data-seat=seated]')
            page.mouse.click(*point(991, 427))
            assert cursor.count() == 1
            final_heading = -2 * 180 / 3.141592653589793
            swivel = page.locator('.desk-chair-swivel')

            if reduced == 'no-preference':
                assert swivel.count() == 1
                page.wait_for_function("Number(document.querySelector('[data-seat=seated]').dataset.heading) > 120")
                page.wait_for_function("Number(document.querySelector('[data-seat=seated]').dataset.heading) > 200")
                swivel.wait_for(state='detached')
                assert abs(float(cursor.get_attribute('data-heading')) - final_heading) < .01
                page.mouse.move(*point(920, 430))
                assert cursor.count() == 0
                page.mouse.click(*point(991, 427))
                assert swivel.count() == 1
                page.mouse.move(*point(920, 430))
                swivel.wait_for(state='detached')
            else:
                assert swivel.count() == 0
                assert abs(float(cursor.get_attribute('data-heading')) - final_heading) < .01
            assert page.locator('#layered-desk-chair').evaluate('(e) => e.style.opacity') == idle
            assert not errors, errors
        browser.close()
finally:
    server.shutdown()
