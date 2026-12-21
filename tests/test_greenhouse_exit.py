"""Verify the greenhouse chair uses the cushioned exit without forcing motion."""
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
        for motion in ('no-preference', 'reduce'):
            page = browser.new_page(viewport={'width': 1344, 'height': 756}, reduced_motion=motion)
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            chair = page.get_by_role('button', name='Sit in greenhouse')
            chair.focus()
            page.keyboard.press('Enter')
            player = page.locator('#layered-stage [data-seat=seated]')
            assert player.count() == 1
            player.evaluate("""e => {
                window.exitFrames = [];
                function sample() {
                    exitFrames.push([e.hidden, e.dataset.drive, e.style.scale]);
                    if (exitFrames.length < 55) requestAnimationFrame(sample);
                }
                requestAnimationFrame(sample);
            }""")
            rect = page.locator('#layered-stage').bounding_box()
            page.mouse.move(rect['x'] + rect['width'] * 1190 / 1344,
                            rect['y'] + rect['height'] * 219 / 756)
            player.wait_for(state='detached')
            page.wait_for_function("exitFrames.length === 55")
            frames = page.evaluate("exitFrames")
            if motion == 'no-preference':
                assert any(drive == 'rest' and scale for _, drive, scale in frames)
                assert any(drive == 'flight' and scale for _, drive, scale in frames)
            else:
                assert not any(scale for _, _, scale in frames)
            assert not any(hidden for hidden, _, _ in frames)
            assert not frames[-1][2]
            page.close()
        browser.close()
finally:
    server.shutdown()
