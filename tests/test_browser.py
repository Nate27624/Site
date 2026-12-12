"""Browser interaction regression tests. Requires playwright and Chromium.
Run from repository root: python tests/test_browser.py
Set SITE_CHROMIUM to a system Chromium executable if needed.
"""
import base64
import os
from pathlib import Path
from urllib.parse import urlsplit, unquote
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
if root.name == 'tests':
    root = root.parent
png = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP6kAAAAASUVORK5CYII=')
checks = 0

def check(value):
    global checks
    assert value
    checks += 1

with sync_playwright() as p:
    options = {'executable_path': os.environ['SITE_CHROMIUM']} if 'SITE_CHROMIUM' in os.environ else {}
    browser = p.chromium.launch(**options)
    page = browser.new_page(viewport={'width': 1200, 'height': 900})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    # Default to isolated logic; optionally serve exact checked-out image bytes.
    real_art = os.environ.get('SITE_REAL_ART') == '1'
    screenshot_dir = os.environ.get('SITE_SCREENSHOTS')
    missing = []
    def asset(route):
        path = (root / unquote(urlsplit(route.request.url).path).lstrip('/')).resolve()
        if not real_art:
            route.fulfill(body=png, content_type='image/png')
        elif not path.is_relative_to(root / 'assets') or not path.is_file():
            missing.append(str(path))
            route.fulfill(status=404)
        else:
            route.fulfill(path=path)
    page.route('**/assets/**', asset)
    page.clock.install()
    page.evaluate('''window.framesRun=0; const orig=requestAnimationFrame;
        window.requestAnimationFrame=cb=>orig(t=>{window.framesRun++;cb(t)});''')
    page.set_content((root / 'index.html').read_text(encoding='utf-8').replace('<head>', '<head><base href="https://site.test/">'))
    pos = lambda: page.locator('#orbit').evaluate('(e)=>[e.style.left,e.style.top]')
    frames = lambda: page.evaluate('framesRun')
    select = lambda label: page.locator('#room-select').select_option(label=label)
    run = lambda ms: page.clock.run_for(ms)
    pause = lambda: page.locator('#pause').click()
    check(page.locator('.hotspot').count() == 12)
    check(page.locator('#room-select option').count() == 13)
    check(pos() == ['47%', '58%'])
    dusty_pos = lambda: page.locator('#dusty').evaluate('(e)=>[e.style.left,e.style.top]')
    check(dusty_pos() == ['55%', '64%'])
    check(page.locator('#dusty').get_attribute('data-phase') == 'dock')
    if screenshot_dir:
        Path(screenshot_dir).mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(Path(screenshot_dir) / 'desktop.png'))
    select('Workstation'); run(600)
    check(pos() != ['47%', '58%'])
    pause(); frozen = pos(); dusty_frozen = dusty_pos(); f = frames(); run(900)
    check(dusty_pos() == dusty_frozen)
    check(pos() == frozen); check(frames() == f)
    select('Koi pond'); run(500)
    check(pos() == frozen); check(frames() == f)
    pause(); run(10000)
    check(pos() == ['29%', '67%'])
    check(dusty_pos() != ['55%', '64%'])
    page.locator('#dusty-keyboard').click()
    check(page.locator('#speaker').inner_text() == 'Dusty')
    check(page.locator('#dusty').get_attribute('data-react') == 'true')
    check(page.locator('#dialogue').is_visible())
    page.keyboard.press('Escape'); check(not page.locator('#dialogue').is_visible())
    select('Search globe'); check(page.locator('#query').evaluate('e=>e===document.activeElement'))
    page.emulate_media(reduced_motion='reduce'); run(100)
    f = frames(); frozen = pos(); dusty_frozen = dusty_pos(); run(1000)
    check(dusty_pos() == dusty_frozen)
    check(frames() == f); check(pos() == frozen)
    select('Lab reactor'); check(pos() == ['60%', '91%'])
    check(frames() == f)
    page.emulate_media(reduced_motion='no-preference')
    page.wait_for_function("!matchMedia('(prefers-reduced-motion: reduce)').matches")
    for _ in range(5):
        run(100)
        if frames() > f: break
    check(frames() > f)
    page.evaluate("Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))")
    f = frames(); run(1000); check(frames() == f)
    page.evaluate("Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'))")
    run(100); check(frames() > f)
    page.set_viewport_size({'width': 390,'height': 844})
    check(not page.locator('.hotspot').first.is_visible())
    check(page.locator('#room-select').is_visible())
    select('Telescope'); check(page.locator('#line').inner_text().startswith('A little reminder'))
    check(page.locator('#dusty-keyboard').is_visible())
    check(page.locator('#speaker').inner_text() == 'Orbit')
    # Visitor is independently controlled; explicit moves do not change Orbit's route.
    visitor_pos = lambda: page.locator('#visitor').evaluate('(e)=>[e.style.left,e.style.top]')
    move = lambda name: page.locator('#visitor-select').select_option(label=name)
    check(page.locator('#visitor-select').is_visible())
    check(page.locator('#visitor-select option').count() == 10)
    check(visitor_pos() == ['39%', '43%'])
    move('Lab'); run(600)
    check(visitor_pos() != ['39%', '43%'])
    pause(); frozen = visitor_pos(); f = frames(); run(500)
    check(visitor_pos() == frozen and frames() == f)
    move('Terrace'); run(500); check(visitor_pos() == frozen)
    pause(); run(10000)
    check(visitor_pos() == ['29%', '67%'])
    check(page.locator('#visitor-status').inner_text() == 'Visitor: Terrace.')
    # In reduced motion, explicit visitor travel is instant and leaves Orbit alone.
    page.emulate_media(reduced_motion='reduce'); run(100)
    orbit_frozen = pos(); move('Workstation')
    check(visitor_pos() == ['68%', '57%'])
    check(pos() == orbit_frozen)
    # Scene background clicks target a nearby node; far-away clicks are ignored.
    scene = page.locator('#scene')
    bounds = scene.bounding_box()
    click_scene = lambda x,y: scene.click(position={'x':bounds['width']*x/100,'y':bounds['height']*y/100})
    click_scene(29,67); check(visitor_pos() == ['29%', '67%'])
    click_scene(5,5); check(visitor_pos() == ['29%', '67%'])
    if real_art:
        check(not missing)
        check(page.locator('#orbit-image').evaluate('e=>e.complete && e.naturalWidth > 1'))
    if screenshot_dir:
        page.screenshot(path=str(Path(screenshot_dir) / 'mobile.png'))
    check(not errors)
    browser.close()
print(f'{checks} browser interaction assertions passed (artwork: {"real" if real_art else "stubbed"}).')
