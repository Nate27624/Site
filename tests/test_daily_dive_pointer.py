"""An off-stage or late-mounted scene pointer must not disappear in Daily Dive."""
from functools import partial
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for late in [False, True]:
            page = browser.new_page(viewport={'width': 1344, 'height': 756}, reduced_motion='reduce')
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            def boot(route):
                source = (root / 'src/ui/daily-deep-dive.js').read_text()
                arrange = 'cursor.remove()' if late else 'document.body.append(cursor)'
                # Source hook only: this is not a release-bundle test. Match the
                # exported initializer signature even when adapters are injected.
                import re
                match=re.search(r'export function initializeDailyDive\([^\n]*\)\{',source)
                assert match, 'Missing Daily Dive initializer'
                needle=match.group(0)
                assert needle in source
                seam='''{
                    const cursor=document.getElementById("layered-player");
                    window.delayedSceneCursor=cursor;
                    ''' + arrange + ';}'
                route.fulfill(body=source.replace(needle,needle+seam,1), content_type='text/javascript')
            page.route('**/src/ui/daily-deep-dive.js*', boot)
            page.goto(f'http://127.0.0.1:{server.server_port}/?view=full'+os.environ.get('SITE_QUERY',''))
            host = page.locator('#daily-deep-dive')
            trigger = host.locator('.trigger')
            menu = host.locator('dialog')
            r = trigger.bounding_box()
            x, y = r['x']+r['width']*.52, min(735, r['y']+r['height']*.45)
            page.mouse.move(x,y)
            # A MouseEvent from a browser that doesn't expose click.pointerType.
            trigger.evaluate("""(t,[clientX,clientY])=>t.dispatchEvent(new MouseEvent(
                'click',{bubbles:true,composed:true,detail:1,clientX,clientY}))""", [x,y])
            expect(menu).to_be_visible()
            if late:
                assert menu.evaluate("d=>getComputedStyle(d,'::backdrop').cursor") != 'none'
                assert menu.evaluate("d=>getComputedStyle(d).cursor") != 'none'
                # Emulate finishing the scene boot without another user event.
                page.evaluate("document.getElementById('layered-stage').append(delayedSceneCursor)")
            guide = menu.locator('.dive-guide')
            expect(guide).to_be_visible()
            expect(menu).to_have_attribute('data-guide-input','mouse')
            assert menu.evaluate("d=>getComputedStyle(d,'::backdrop').cursor") == 'none'
            tip = guide.evaluate("""g=>{
                const p=g.querySelector('.pointer-arrow path');
                const q=new DOMPoint(15,-5).matrixTransform(p.getScreenCTM());
                return [q.x,q.y];
            }""")
            assert abs(tip[0]-x)<1 and abs(tip[1]-y)<1,(tip,x,y)
            page.keyboard.press('Escape')
            expect(menu).to_be_hidden()
            assert not errors,errors
            page.close()
        browser.close()
finally:
    server.shutdown()
print('Daily Dive takes over the cursor even off-stage or late, with native fallback until ready')
