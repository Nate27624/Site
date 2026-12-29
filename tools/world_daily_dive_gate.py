"""Actual browser UI integration under a nested GitHub Pages-like path."""
import json,shutil,sys,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from renderer_acceptance import server_for

stage=Path(sys.argv[1]).resolve();output=Path(sys.argv[2])
rows=[]
with tempfile.TemporaryDirectory(prefix='world-ui-prefix-') as d:
 root=Path(d);shutil.copytree(stage,root/'Site')
 server=server_for(root)
 base=f'http://127.0.0.1:{server.server_port}'
 try:
  with sync_playwright() as p:
   b=p.chromium.launch(channel='chrome')
   for w,h,dpr in [(1536,791,2.5),(709,775,2),(390,844,2)]:
    opts={'viewport':{'width':w,'height':h},'device_scale_factor':dpr}
    if w==390:opts.update(has_touch=True,is_mobile=True,reduced_motion='reduce')
    context=b.new_context(**opts);page=context.new_page()
    errors=[];bad=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r:bad.append([r.url,r.status]) if r.url.startswith(base) and r.status>=400 else None)
    # Do not send automated test traffic to external game sites.
    context.route('https://**/*',lambda route:route.abort())
    page.goto(base+'/Site/test/');page.wait_for_selector('canvas[data-ready]')
    host=page.locator('#daily-deep-dive');trigger=host.locator('.trigger');menu=host.locator('dialog')
    expect(trigger).to_be_visible()
    assert page.evaluate("document.querySelectorAll('canvas').length===1&&!document.querySelector('#layered-stage')")
    t=trigger.bounding_box();x,y=t['x']+t['width']/2,t['y']+t['height']/2
    if w==390:page.touchscreen.tap(x,y)
    else:
     # Passing over the trigger quickly should not open it.
     page.mouse.move(x,y);page.mouse.move(w-5,5);page.wait_for_timeout(180)
     assert not menu.evaluate('m=>m.open')
     page.mouse.move(x,y)
    expect(menu).to_be_visible()
    assert page.evaluate('world.menuOpen===true')
    links=menu.locator('a.game')
    expect(links).to_have_count(4)
    urls=links.evaluate_all('a=>a.map(e=>e.href)')
    assert urls==['https://krillion.io/','https://worldle.teuteuf.fr/','https://globle-game.com/','https://ninjigalaxy.github.io/mario-heardle/']
    page.wait_for_function("""()=>[...document.querySelector('#daily-deep-dive').shadowRoot.querySelectorAll('.glyph img')].every(i=>i.complete&&i.naturalWidth>0)""")
    if w!=390:
     page.wait_for_function("""()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').classList.contains('settled')""")
     guide=menu.locator('.dive-guide')
     expect(guide).to_be_visible()
     choice=links.nth(1);choice.hover()
     expect(choice).to_have_class(__import__('re').compile('is-pointed'))
     expect(guide).to_be_visible()
     assert guide.evaluate("g=>!!g.dataset.side&&!!g.dataset.reachLayer")
     page.wait_for_function("""()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('.dive-guide').hasAttribute('data-idle')""")
     page.mouse.move(w-5,5)
     page.wait_for_function("""()=>{const s=document.querySelector('#daily-deep-dive').shadowRoot;return s.querySelector('dialog').classList.contains('receding')&&s.querySelector('.trigger').hasAttribute('data-receding')}""",timeout=3000)
     expect(menu).not_to_be_visible()
     assert page.evaluate('world.menuOpen===false')
     # Re-enter, select an actual anchor, then check fresh default state.
     page.mouse.move(x,y);expect(menu).to_be_visible()
     with context.expect_page() as popup:links.nth(0).click()
     popup.value.close()
     expect(menu).not_to_be_visible()
     assert page.evaluate('world.menuOpen===false')
    else:
     page.keyboard.press('Escape');expect(menu).not_to_be_visible()
     assert page.evaluate('world.menuOpen===false')
    expect(trigger).to_have_attribute('aria-expanded','false')
    rows.append({'viewport':[w,h,dpr],'urls':urls,'errors':errors,'badResponses':bad,'oneCanvas':True})
    output.write_text(json.dumps(rows,indent=2)+'\n')
    assert not errors and not bad,rows[-1]
    print(w,h,'Daily Dive trusted open/recede/handoff, icons, nested path PASS',flush=True)
    context.close()
   b.close()
 finally:
  server.shutdown();server.server_close()
