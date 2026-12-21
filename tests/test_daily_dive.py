"""Exercise the actual waterfall target on the published layered homepage route."""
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
url = f'http://127.0.0.1:{server.server_port}/?view=full&v=181'
links = [
    ('Krillion', 'https://krillion.io/'),
    ('Worldle', 'https://worldle.teuteuf.fr/'),
    ('Globle', 'https://globle-game.com/'),
    ('Mario Heardle', 'https://ninjigalaxy.github.io/mario-heardle/'),
]
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for opts in (
            {'viewport': {'width': 1344, 'height': 756}},
            {'viewport': {'width': 390, 'height': 844}, 'is_mobile': True, 'has_touch': True,
             'reduced_motion': 'reduce'},
        ):
            page = browser.new_page(**opts)
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(url)
            expect(page.locator('#layered-stage')).to_be_visible()
            host = page.locator('#daily-deep-dive')
            trigger = host.get_by_role('button', name='Open Daily Dive at the waterfall')
            expect(trigger).to_be_visible()
            expect(trigger).to_have_attribute('aria-expanded', 'false')
            expect(trigger.locator('span')).to_have_css('opacity', '0.62')
            # The opt-in splash is never active on unrelated scenery clicks.
            def point(x, y):
                r = page.locator('#layered-stage').bounding_box()
                return r['x'] + r['width'] * x / 1344, r['y'] + r['height'] * y / 756

            tap = page.touchscreen.tap if opts.get('has_touch') else page.mouse.click
            tap(*point(335, 550))  # The pond is still available to the house.
            expect(host.locator('dialog')).not_to_have_attribute('open', '')
            # Tap the falling water away from the visible label.
            if opts.get('has_touch'):
                x, bottom = point(75, 756)
                tap(x, bottom + 45)  # The curtain continues below the letterboxed house.
            else:
                tap(*point(75, 710))
            if not opts.get('has_touch'):
                expect(host.locator('.crest')).to_be_attached()
            menu = host.get_by_role('dialog', name='Daily Dive')
            expect(menu).to_be_visible()
            expect(menu.locator('svg.water-sheet')).to_be_visible()
            expect(trigger).to_have_attribute('aria-expanded', 'true')
            if opts.get('has_touch'):
                expect(host.locator('.crest')).to_have_count(0)
            menu_box = menu.bounding_box()
            assert menu_box['x'] >= 0 and menu_box['x'] + menu_box['width'] <= opts['viewport']['width']
            assert menu_box['y'] >= 0 and menu_box['y'] + menu_box['height'] <= opts['viewport']['height']
            for name, href in links:
                game = menu.get_by_role('link', name=name, exact=False)
                expect(game).to_be_visible()
                expect(game).to_have_attribute('href', href)
                expect(game).to_have_attribute('target', '_blank')
            if not opts.get('has_touch'):
                # Verify a real game-link click launches a new tab and leaves the house open.
                page.context.route(links[0][1], lambda route: route.fulfill(status=200, body='Link destination'))
                with page.expect_popup() as popup:
                    menu.get_by_role('link', name='Krillion', exact=False).click()
                expect(popup.value.locator('body')).to_have_text('Link destination')
                popup.value.close()
                page.keyboard.press('Escape')
            else:
                menu.get_by_role('button', name='Close Daily Dive').tap()
            expect(menu).to_be_hidden()
            expect(trigger).to_be_focused()
            expect(trigger).to_have_attribute('aria-expanded', 'false')
            if not opts.get('has_touch'):
                trigger.press('Enter')
                expect(menu).to_be_visible()
                tap(*point(1050, 650))  # Backdrop
                expect(menu).to_be_hidden()
            assert not errors, errors
            page.close()
        browser.close()
finally:
    server.shutdown()
print('Daily Dive waterfall, splash, links and keyboard/touch checks passed')
