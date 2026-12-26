"""The sleeping cat stays in front of the right-hand sitter, but not its glove."""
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


def overlaps(a, b):
    return max(a['x'], b['x']) < min(a['x']+a['width'], b['x']+b['width']) and (
        max(a['y'], b['y']) < min(a['y']+a['height'], b['y']+b['height'])
    )


try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for motion in ('no-preference', 'reduce'):
            page = browser.new_page(viewport={'width': 1344, 'height': 756}, reduced_motion=motion)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            visit(page,f'http://127.0.0.1:{server.server_port}/?view=full')
            stage = page.locator('#layered-stage')
            player = stage.locator('#layered-player')
            cat = stage.locator('#layered-napping-cat')
            page.wait_for_function("""() => {
                const c=document.querySelector('#layered-napping-cat');
                return c&&!c.hidden&&c.getContext('2d').getImageData(Math.floor(35*c.width/58),Math.floor(15.5*c.height/30),1,1).data[3]>80;
            }""")
            page.wait_for_function("!document.querySelector('#layered-stage').sceneV2Stats || document.querySelector('#layered-stage').sceneV2Stats().active",timeout=90000)
            original_cat = cat.bounding_box()
            original_depth = cat.evaluate("(c) => getComputedStyle(c).zIndex")
            stage_box = stage.bounding_box()

            def point(x, y):
                return (stage_box['x']+x*stage_box['width']/1344,
                        stage_box['y']+y*stage_box['height']/756)

            page.mouse.click(*point(479, 389))
            expect(stage).to_have_attribute('data-lounge-pet', 'right')
            assert stage.evaluate("s=>!s.sceneV2Stats||s.sceneV2Stats().active")
            assert cat.bounding_box() == original_cat
            assert overlaps(original_cat, player.bounding_box())
            glove = stage.locator('#layered-napping-cat + svg .pet-glove')
            expect(glove).to_be_visible()
            page.wait_for_function("""() => {
                const cat=document.querySelector('#layered-napping-cat'),
                      glove=cat.nextElementSibling.querySelector('.pet-glove');
                if(!glove)return false;
                const a=cat.getBoundingClientRect(), b=glove.getBoundingClientRect();
                return b.width>4 && b.left+b.width/2>=a.left && b.right<=a.right+2 && b.bottom>a.top+4;
            }""")
            assert overlaps(original_cat, glove.bounding_box())
            assert cat.evaluate("""(c) => {
                const player=document.querySelector('#layered-player');
                const z=Number(getComputedStyle(c).zIndex);
                return z>Number(getComputedStyle(player).zIndex)
                    && z===Number(getComputedStyle(c.nextElementSibling).zIndex)
                    && !!player.querySelector('.pet-shoulder-layer > .pet-arm');
            }""")
            page.mouse.move(*point(614, 483))
            expect(stage).not_to_have_attribute('data-lounge-pet', 'right')
            expect(cat).to_have_css('z-index', original_depth)
            assert cat.bounding_box() == original_cat
            expect(player.locator('.pet-glove')).to_be_hidden()

            page.get_by_role('button', name='Sit beside and pet the cat').press('Enter')
            expect(stage).to_have_attribute('data-lounge-pet', 'left')
            expect(cat).to_have_css('z-index', original_depth)
            expect(player.locator('.pet-glove')).to_be_visible()
            assert cat.bounding_box() == original_cat
            assert stage.evaluate("s=>!s.sceneV2Stats||s.sceneV2Stats().active")
            assert not errors, errors
            assert_release(page);page.close()
        browser.close()
finally:
    server.shutdown()
print('Right sitter is behind the cat silhouette; glove stays in front and depth resets on exit')
