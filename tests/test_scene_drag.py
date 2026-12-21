"""Ordinary drags should not highlight game labels or start native link drags."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': 1344, 'height': 756})
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&v=213')
        host = page.locator('#daily-deep-dive')
        label = host.get_by_role('button', name='Open Daily Dive at the waterfall')
        expect(label).to_be_visible()
        scene=page.locator('#layered-stage').bounding_box()
        page.mouse.move(scene['x']+scene['width']*75/1344,scene['y']+scene['height']*710/756)
        dialog = host.locator('dialog')
        expect(dialog).to_be_visible()
        link = dialog.get_by_role('link', name='Krillion', include_hidden=True)
        link.evaluate("""link=>{
            window.dragStarts=[];
            link.addEventListener('dragstart',event=>window.dragStarts.push(event.defaultPrevented));
        }""")
        box = link.bounding_box()
        page.mouse.move(box['x']+44, box['y']+box['height']/2)
        page.mouse.down()
        page.mouse.move(box['x']+85, box['y']+box['height']/2, steps=12)
        page.mouse.move(620, 500, steps=18)
        page.mouse.up()
        expect(dialog).not_to_have_attribute('open', '')
        assert page.evaluate("getSelection().toString()")==''
        assert all(page.evaluate('window.dragStarts'))
        assert link.evaluate("""el=>!el.dispatchEvent(new DragEvent('dragstart',
            {bubbles:true,composed:true,cancelable:true}))""")
        assert link.evaluate("el=>getComputedStyle(el).userSelect")=='none'
        # Keep normal text selection for the menu's search box.
        query = page.locator('#query')
        assert query.evaluate("""el=>{
            el.value='sample text'; el.select();
            return getComputedStyle(el).userSelect==='text' && el.selectionEnd===11;
        }""")
        browser.close()
finally:
    server.shutdown()
print('Dragging the Daily Dive labels does not highlight text or carry native links')
