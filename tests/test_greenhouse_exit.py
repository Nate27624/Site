"""The greenhouse chair uses a planted departure and quiet reduced-motion handoff."""
from datetime import datetime, timedelta, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from browser_fixture import RELEASE, release_root, visit, reload_home, assert_release
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = release_root(Path(__file__).resolve().parents[1])
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()

try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for reduced in ('no-preference', 'reduce'):
            page = browser.new_page(viewport={'width': 1344, 'height': 756}, reduced_motion=reduced)
            now = datetime(2025, 1, 1, 12)
            page.clock.install(time=now)
            if not RELEASE:page.clock.pause_at(now+timedelta(seconds=1))
            visit(page,f'http://127.0.0.1:{server.server_port}/?view=full')
            # Allow real startup RAF callbacks to initialize the immutable
            # production scene before controlling the chair's simulation.
            if RELEASE:page.clock.pause_at(datetime.fromtimestamp(page.evaluate('Date.now()')/1000,tz=timezone.utc)+timedelta(seconds=1))
            page.clock.run_for(650)
            stage = page.locator('#layered-stage')
            player = stage.locator('#layered-player')
            page.get_by_role('button', name='Sit in greenhouse').press('Enter')
            page.clock.run_for(480)
            assert player.get_attribute('data-seat') == 'seated'
            stage_rect = stage.bounding_box()
            seated = player.bounding_box()
            x = stage_rect['x'] + 1205 * stage_rect['width']/1344
            y = stage_rect['y'] + 237 * stage_rect['height']/756
            page.mouse.move(x, y)
            page.clock.run_for(87)
            pressed = player.bounding_box()
            assert player.is_visible()
            if reduced == 'no-preference':
                assert player.get_attribute('data-seat') == 'seated'
                assert abs(pressed['x'] - seated['x']) < 3
                assert pressed['height'] < seated['height']
                assert player.get_attribute('data-greenhouse-exit') == 'seat'
                assert player.evaluate('(element) => !element.style.maskImage')
                page.clock.run_for(260)
                assert player.get_attribute('data-seat') is None
                assert player.is_visible()
                assert player.get_attribute('data-drive') == 'flight'
                in_flight = player.bounding_box()
                assert seated['x'] + 4 < in_flight['x'] < x - 18
            else:
                assert player.get_attribute('data-seat') is None
                assert pressed['x'] > seated['x'] + 35
            page.clock.run_for(720)
            assert player.get_attribute('data-seat') is None
            assert player.is_visible()
            assert player.evaluate("(player) => player.style.scale") == ''
            assert player.bounding_box()['x'] > seated['x'] + 36
            assert_release(page);page.close()
        browser.close()
finally:
    server.shutdown()
print('Greenhouse chair stays planted at the start of dismount and hands off without hiding the pointer')
