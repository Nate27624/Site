"""A finished workshop print belongs to the current visit, not an animation loop."""
from datetime import datetime, timedelta, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from browser_fixture import release_root, visit, reload_home, assert_release
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = release_root(Path(__file__).resolve().parents[1])
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/?view=full&v=180'
start = datetime(2026, 12, 21, 1, tzinfo=timezone.utc)
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(viewport={'width': 1344, 'height': 756})
        page = context.new_page()
        page.clock.set_fixed_time(start)
        visit(page,url)
        page.wait_for_function("document.querySelector('#layered-stage')?.dataset.roomPainted==='true'", timeout=90000)
        printer = page.locator('#layered-lab-core')
        status = page.locator('#printer-status')
        expect(printer).to_have_attribute('data-print-model', 'Robot')
        expect(printer).to_have_attribute('data-print-state', 'printing')
        expect(printer).to_have_attribute('data-print-layer', '1')
        printer.press('Enter')
        expect(status).to_contain_text('34 min left')
        page.clock.set_fixed_time(start + timedelta(seconds=30))
        expect(printer).to_have_attribute('data-print-layer', '1')
        page.clock.set_fixed_time(start + timedelta(minutes=17))
        expect(status).to_contain_text('50%')
        assert 13 <= int(printer.get_attribute('data-print-layer')) <= 18
        reload_home(page,)
        page.wait_for_function("document.querySelector('#layered-stage')?.dataset.roomPainted==='true'", timeout=90000)
        # An unfinished print is resumed, not erased by a reload.
        expect(printer).to_have_attribute('data-print-model', 'Robot')
        expect(printer).to_have_attribute('data-print-state', 'printing')
        assert 13 <= int(printer.get_attribute('data-print-layer')) <= 18

        page.clock.set_fixed_time(start + timedelta(minutes=35))
        expect(printer).to_have_attribute('data-print-state', 'complete')
        final_layer = printer.get_attribute('data-print-layer')
        printer.press('Enter')
        expect(status).to_contain_text('100%')
        expect(status).to_contain_text('on the plate')
        page.clock.set_fixed_time(start + timedelta(hours=3))
        expect(printer).to_have_attribute('data-print-model', 'Robot')
        expect(printer).to_have_attribute('data-print-layer', final_layer)

        # A separate visit may pick up the completed print and start the next one.
        later = context.new_page()
        later.clock.set_fixed_time(start + timedelta(hours=3))
        visit(later,url)
        later.wait_for_function("document.querySelector('#layered-stage')?.dataset.roomPainted==='true'", timeout=90000)
        next_printer = later.locator('#layered-lab-core')
        expect(next_printer).to_have_attribute('data-print-model', 'Rocket')
        expect(next_printer).to_have_attribute('data-print-state', 'printing')
        expect(next_printer).to_have_attribute('data-print-layer', '1')
        page.bring_to_front()
        expect(printer).to_have_attribute('data-print-model', 'Robot')
        expect(printer).to_have_attribute('data-print-layer', final_layer)
        assert_release(page);assert_release(later);browser.close()
finally:
    server.shutdown()

print('Printer timing, resume, finished print retention and next-visit model checks passed')
