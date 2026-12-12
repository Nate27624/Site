"""Browser interaction regression tests. Requires playwright and Chromium.
Run from repository root: python tests/test_browser.py
Set SITE_CHROMIUM to a system Chromium executable if needed.
"""
import base64
import os
from pathlib import Path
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
    # Deliberately isolate interaction logic from artwork availability.
    page.route('**/assets/**', lambda r: r.fulfill(body=png, content_type='image/png'))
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
    select('Workstation'); run(600)
    check(pos() != ['47%', '58%'])
    pause(); frozen = pos(); f = frames(); run(900)
    check(pos() == frozen); check(frames() == f)
    select('Koi pond'); run(500)
    check(pos() == frozen); check(frames() == f)
    pause(); run(10000)
    check(pos() == ['29%', '67%'])
    check(page.locator('#dialogue').is_visible())
    page.keyboard.press('Escape'); check(not page.locator('#dialogue').is_visible())
    select('Search globe'); check(page.locator('#query').evaluate('e=>e===document.activeElement'))
    page.emulate_media(reduced_motion='reduce'); run(100)
    f = frames(); frozen = pos(); run(1000)
    check(frames() == f); check(pos() == frozen)
    select('Lab reactor'); check(pos() == ['60%', '91%'])
    check(frames() == f)
    page.emulate_media(reduced_motion='no-preference'); run(100)
    check(frames() > f)
    page.evaluate("Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))")
    f = frames(); run(1000); check(frames() == f)
    page.evaluate("Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'))")
    run(100); check(frames() > f)
    page.set_viewport_size({'width': 390,'height': 844})
    check(not page.locator('.hotspot').first.is_visible())
    check(page.locator('#room-select').is_visible())
    select('Telescope'); check(page.locator('#line').inner_text().startswith('A little reminder'))
    check(not errors)
    browser.close()
print(f'{checks} browser interaction assertions passed (artwork stubbed).')
