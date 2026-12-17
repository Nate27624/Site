"""Verify the refined interactive home is selected on normal homepage URLs."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': 1344, 'height': 756})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        for suffix in ('', '?view=full', '?view=full&v=42', '?scene=layered'):
            page.goto(f'http://127.0.0.1:{server.server_port}/index.html{suffix}')
            stage = page.locator('#layered-stage')
            page.wait_for_selector('#layered-stage[data-sprites]')
            assert stage.is_visible()
            assert page.locator('#layout-editor, #layout-edit-toggle, #layered-tools').count() == 0
            assert stage.locator('canvas[width="1670"][height="942"]').count() >= 4
            names = stage.get_attribute('data-sprites').split('|')
            assert {'koi 0', 'koi 1', 'planet 0', 'planet 1', 'sleeping cat',
                    'dish', 'wind turbine', 'fridge', 'vault', 'chef'} <= set(names)
            assert len([s for s in names if s.startswith('volume ')]) >= 25

        player = page.locator('#layered-player')
        for width, height in [(1344,756), (1000,760)]:
            page.set_viewport_size(dict(width=width, height=height))
            box = stage.bounding_box()
            def point(x, y):
                return box['x'] + x*box['width']/1670, box['y'] + y*box['height']/942

            for x,y in [(515,510), (1215,510), (1420,280)]:
                page.mouse.click(*point(x,y))
                assert player.is_visible() and player.get_attribute('data-seat') == 'seated'
                page.mouse.move(*point(920,510))
                assert player.get_attribute('data-seat') is None
                assert player.get_attribute('data-drive') == 'roll'
            page.mouse.move(*point(30,200))
            assert player.get_attribute('data-drive') == 'flight'
            for x,y in [(588,47), (326,294), (461,301), (578,312), (578,312), (1541,477)]:
                page.mouse.click(*point(x,y))
            page.mouse.click(*point(912,826))
            page.get_by_role('button', name='Close mailbox').click(timeout=3000)
            assert not page.get_by_role('dialog').is_visible()
        assert not errors, errors
        browser.close()
finally:
    server.shutdown()
print('Refined home browser checks passed')
