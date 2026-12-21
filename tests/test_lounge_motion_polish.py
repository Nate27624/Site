"""The beanbag yields/rebounds, and the small CRT paints smoothly only when on."""
from datetime import datetime, timedelta
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()

try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for motion in ('no-preference', 'reduce'):
            page = browser.new_page(viewport={'width': 1344, 'height': 756}, reduced_motion=motion)
            clock = datetime(2025, 1, 1, 12)
            page.clock.install(time=clock)
            page.clock.pause_at(clock + timedelta(seconds=1))
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&debug=1')
            page.clock.run_for(3750)
            stage = page.locator('#layered-stage')
            player = stage.locator('#layered-player')
            bag = stage.locator('#layered-lounge-beanbag')
            base = bag.bounding_box()
            crt_paints = lambda: stage.evaluate("(s) => s.roomProfile['mountain-screen'].n")
            first = crt_paints()
            page.clock.run_for(1000)
            fireside = crt_paints() - first
            assert (18 <= fireside <= 23 if motion == 'no-preference' else fireside == 0), fireside
            page.get_by_role('button', name='Sit on beanbag').press('Enter')
            page.clock.run_for(670)
            assert player.get_attribute('data-seat') == 'seated'
            bag.evaluate('(c)=>Promise.all(c.getAnimations().map(a=>a.finished))')
            sat = bag.bounding_box()
            if motion == 'no-preference':
                assert sat['width'] > base['width'] * 1.04
                assert sat['height'] < base['height'] * .95
                assert abs(sat['y'] + sat['height'] - base['y'] - base['height']) < 1
            else:
                assert sat == base
            box = stage.bounding_box()
            page.mouse.move(box['x'] + 405*box['width']/1344, box['y'] + 511*box['height']/756)
            page.clock.run_for(710)
            assert player.is_visible()
            assert player.get_attribute('data-seat') is None
            bag.evaluate('(c)=>Promise.all(c.getAnimations().map(a=>a.finished))')
            assert bag.bounding_box() == base
            def hover(x, y):
                page.mouse.move(box['x']+x*box['width']/1344, box['y']+y*box['height']/756)
                page.clock.run_for(200)
            hover(340, 456)
            hover(332, 458)
            assert 'pointer-depth' in player.evaluate('(e) => e.style.maskImage')
            hover(345, 482)
            hover(327, 495)
            assert player.evaluate('(e) => e.style.maskImage') == ''
            page.get_by_role('button', name='Load Wii disc and play bowling').press('Enter')
            page.clock.run_for(2750)
            assert stage.get_attribute('data-lounge-wii') == 'playing'
            first = crt_paints()
            page.clock.run_for(1000)
            bowling = crt_paints() - first
            assert (27 <= bowling <= 32 if motion == 'no-preference' else bowling == 0), bowling
            toggle = page.get_by_role('button', name='Toggle TV power')
            toggle.press('Enter')
            page.clock.run_for(400)
            assert stage.get_attribute('data-lounge-tv') == 'off'
            stopped = crt_paints()
            page.clock.run_for(1000)
            assert crt_paints() == stopped
            assert not errors, errors
            page.close()
        browser.close()
finally:
    server.shutdown()
print('Beanbag stays grounded while yielding; CRT cadence is 20 Hz / 30 Hz and stops when off or reduced')
