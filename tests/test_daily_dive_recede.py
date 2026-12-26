"""Spring back into the pond as one title/panel receding transition."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from browser_fixture import release_root, visit, reload_home, assert_release
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=release_root(Path(__file__).resolve().parents[1])
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch()
        page=browser.new_page(viewport={'width':1344,'height':756})
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        visit(page,f'http://127.0.0.1:{server.server_port}/?view=full&render=light',wait_until='domcontentloaded')
        host=page.locator('#daily-deep-dive');trigger=host.locator('.trigger');menu=host.locator('dialog')
        trigger.hover();page.wait_for_function("document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').classList.contains('settled')")
        # Actual pointer movement away after visiting the body of the menu.
        menu.locator('h2').hover()
        page.evaluate('''()=>{const root=document.querySelector('#daily-deep-dive').shadowRoot,
          d=root.querySelector('dialog'),pane=d.querySelector('.dive-panel'),title=root.querySelector('.trigger span');
          window.recedeTrace=null;
          const watcher=new MutationObserver(async()=>{
            if(!d.classList.contains('receding'))return;
            watcher.disconnect();
            getComputedStyle(pane).opacity;getComputedStyle(title).opacity;
            const transition=(el,prop)=>el.getAnimations().find(a=>a.transitionProperty===prop);
            const tracks=[transition(pane,'opacity'),transition(title,'opacity'),transition(pane,'translate'),transition(title,'transform')];
            if(tracks.some(a=>!a)){window.recedeTrace={missing:tracks.map(Boolean)};return;}
            await Promise.all(tracks.map(a=>a.ready));
            const starts=tracks.map(a=>a.startTime),durations=tracks.map(a=>a.effect.getTiming().duration);
            tracks.forEach(a=>{a.pause();a.currentTime=durations[0]/2;});
            const p=getComputedStyle(pane),t=getComputedStyle(title);
            window.recedeTrace={starts,durations,pane:Number(p.opacity),title:Number(t.opacity),
              paneY:parseFloat(p.translate.split(' ')[1]),titleY:new DOMMatrix(t.transform).m42,
              expanded:root.querySelector('.trigger').getAttribute('aria-expanded'),
              receding:root.querySelector('.trigger').hasAttribute('data-receding')};
            // Interrupt the exit mid-flight and ensure any old close timer is cancelled.
            const b=d.getBoundingClientRect();d.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',clientX:b.left+25,clientY:b.top+25,bubbles:true}));
          });watcher.observe(d,{attributes:true,attributeFilter:['class']});}''')
        page.mouse.move(1300,720)
        page.wait_for_function('window.recedeTrace!==null',timeout=10000)
        r=page.evaluate('window.recedeTrace');print('synchronized recede',r,flush=True)
        assert 'missing' not in r,r
        assert len(set(r['durations']))==1 and r['durations'][0]==220,r
        assert max(r['starts'])-min(r['starts'])<1,r
        assert r['expanded']=='true' and r['receding'],r
        # All four properties have the same eased, normalized progression.
        progress=1-r['pane']
        assert 0<progress<1 and abs((1-r['title'])/.38-progress)<.015,r
        assert abs(r['paneY']/7-progress)<.015 and abs((r['titleY']+2)/2-progress)<.015,r
        page.wait_for_function("""()=>{const r=document.querySelector('#daily-deep-dive').shadowRoot,d=r.querySelector('dialog');return d.open&&!d.classList.contains('receding')&&!r.querySelector('.trigger').hasAttribute('data-receding')&&Number(getComputedStyle(r.querySelector('.trigger span')).opacity)>.995;}""",timeout=10000)
        # After the reversal finishes the same menu can settle and leave.
        # Keyboard navigation before a pointer-only exit can restore
        # focus-visible on the trigger. The title must not brighten again.
        menu.locator('.game').first.focus();page.keyboard.press('ArrowRight')
        box=menu.bounding_box();page.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2);page.mouse.move(1305,725)
        page.wait_for_function("""()=>{const r=document.querySelector('#daily-deep-dive').shadowRoot,d=r.querySelector('dialog'),b=r.querySelector('.trigger'),s=b.querySelector('span');return !d.open&&b.getAttribute('aria-expanded')==='false'&&!b.hasAttribute('data-receding')&&Math.abs(Number(getComputedStyle(s).opacity)-.62)<.001&&Math.abs(new DOMMatrix(getComputedStyle(s).transform).m42)<.001;}""",timeout=10000)
        # Focus remains keyboard-accessible; an actual key should restore
        # the keyboard highlight and Enter should still reopen the dialog.
        trigger.press('Enter');expect(menu).to_be_visible()
        page.keyboard.press('Escape');expect(menu).to_be_hidden()
        assert not errors,errors
        assert_release(page);page.close();browser.close()
finally:server.shutdown();server.server_close()
print('Daily Dive title and splash descend together, reverse together, and return to the original background state.')
