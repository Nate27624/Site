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
            page.wait_for_function("""() => {
                const ids = ['house','sofa','workstation','desk-chair','desk-monitors','dome','greenhouse','koi-pond','blossom-tree','stair-rail-right'];
                return ids.every(id=>{const el=document.getElementById('layered-'+id);return el && el.naturalWidth && !el.hidden})
                    && document.querySelector('#kitchen-sprites canvas')
                    && document.querySelectorAll('#layered-stage .realm-sprite').length>45;
            }""")
            assert stage.is_visible()
            assert page.locator('#layout-editor, #layout-edit-toggle').count()==0
            assert not page.locator('#layered-tools').is_visible()
            for name in ['napping-cat','reading-chair','lab-puppy','portrait','star-projector','orrery','garden-vines','mailbox']:
                page.locator('#layered-'+name).wait_for(state='visible')
            assert page.evaluate("""() => {
                const z = id=>+getComputedStyle(document.getElementById('layered-'+id)).zIndex;
                return z('sofa')<z('napping-cat') && z('napping-cat')<z('coffee-table')
                    && z('reading-chair')<z('garden-vines') && z('workstation')<z('desk-monitors') && z('desk-monitors')<z('desk-chair')
            }""")
        player = page.locator('#layered-player')
        for width, height in [(1344,756), (1000,760)]:
            page.set_viewport_size(dict(width=width, height=height))
            box = stage.bounding_box()
            def point(x, y):
                return box['x'] + x*box['width']/1344, box['y'] + y*box['height']/756

            for x,y in [(368,410), (991,420), (1137,211)]:
                page.mouse.click(*point(x,y))
                assert player.is_visible() and player.get_attribute('data-seat') == 'seated'
                page.mouse.move(*point(727,381))
                assert player.get_attribute('data-seat') is None
                assert player.get_attribute('data-drive') == 'roll'
            page.mouse.move(*point(30,200))
            assert player.get_attribute('data-drive') == 'flight'
            for x,y in [(465,42), (457,383), (950,295), (950,295), (890,670)]:
                page.mouse.click(*point(x,y))
            page.mouse.click(*point(782,683))
            page.get_by_role('button', name='Close mailbox').click(timeout=3000)
            assert not page.get_by_role('dialog').is_visible()
        assert not errors, errors
        browser.close()
finally:
    server.shutdown()
print('Refined home browser checks passed')
