"""Desk displays respond to real scene targets; the easel contact stays put."""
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
            page = browser.new_page(viewport={'width': 1440, 'height': 810}, reduced_motion=motion)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.set_default_timeout(7000)
            page.goto(f'http://127.0.0.1:{server.server_port}/',wait_until='domcontentloaded',timeout=90000)
            # The async module entry, atlas, and first full scene paint can
            # take longer on software rendering or a cold cache. Anchor
            # interaction timings only after the actual scene exists.
            page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=90000)
            display = page.locator('#layered-desk-monitor-ink')
            stage = page.locator('#layered-stage').bounding_box()
            sx, sy = stage['width'] / 1344, stage['height'] / 756

            def click(x, y):
                page.mouse.click(stage['x'] + x*sx, stage['y'] + y*sy)

            page.wait_for_function("""()=>{
                const im=document.querySelector('#layered-desk-monitors');
                const board=document.querySelector('#layered-portrait');
                return im?.naturalWidth&&board?.getContext('2d').getImageData(Math.floor(34*board.width/62),Math.floor(31*board.height/105),1,1).data[3]>180;
            }""",timeout=90000)
            if motion == 'reduce':
                assert not display.is_visible()
                click(1017, 361)
                assert not display.is_visible()
                assert not errors, errors
                page.close()
                continue

            display.wait_for(state='visible')
            assert display.evaluate("""c=>{
                const g=c.getContext('2d');
                const a=(x,y)=>g.getImageData(Math.floor(x*c.width/771),Math.floor(y*c.height/287),1,1).data[3];
                // Each active surface is painted; intervening frames/desk stay transparent.
                return a(104,160)>200&&a(345,55)>200&&a(590,95)>200
                    &&a(77,166)===0&&a(550,90)===0&&a(605,187)===0;
            }""")
            for point in [(1017, 361), (944, 360), (990, 324)]:
                click(*point)
                page.wait_for_function("document.querySelector('#layered-desk-monitor-ink').dataset.deskActivity==='typing'")
                page.wait_for_function("document.querySelector('#layered-desk-monitor-ink').dataset.deskActivity==='idle'")

            easel = page.locator('#layered-portrait')
            foot = "(e) => Array.from(e.getContext('2d').getImageData(0,Math.floor(90*e.height/105),e.width,Math.ceil(15*e.height/105)).data)"
            baseline = easel.evaluate(foot)
            static_portrait = easel.evaluate('(e) => e.toDataURL()')
            click(1142, 380)
            page.wait_for_function("(old)=>document.querySelector('#layered-portrait').toDataURL()!==old", arg=static_portrait)
            assert easel.evaluate(foot) == baseline
            page.wait_for_function("(old)=>document.querySelector('#layered-portrait').toDataURL()===old", arg=static_portrait)

            page.locator('#layered-monitor-motion').evaluate("(e)=>{e.checked=false;e.dispatchEvent(new Event('input'))}")
            display.wait_for(state='hidden')
            assert not errors, errors
            page.close()
        browser.close()
finally:
    server.shutdown()
