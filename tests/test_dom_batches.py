"""DOM compositing groups keep the authored source nodes and projection."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch();page=browser.new_page(viewport={'width':1366,'height':768})
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&batch=dom',wait_until='domcontentloaded')
        page.wait_for_function("document.querySelector('#layered-stage').domBatchStats?.().planned===true",timeout=120000)
        result=page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),stage=s.getBoundingClientRect();
          return {stats:s.domBatchStats(),groups:[...s.querySelectorAll('[data-dom-batch]')].map(group=>{
            const ids=group.dataset.members.split(' '),members=ids.map(id=>document.getElementById('layered-'+id));
            const errors=members.map(el=>{const r=el.getBoundingClientRect();return Math.max(Math.abs(r.left-(stage.left+parseFloat(el.style.left)/100*stage.width)),Math.abs(r.top-(stage.top+parseFloat(el.style.top)/100*stage.height)),Math.abs(r.width-parseFloat(el.style.width)/100*stage.width),Math.abs(r.height-parseFloat(el.style.height)/100*stage.height));});
            return {ids,projectionError:Math.max(...errors),visible:members.every(el=>!el.hidden&&getComputedStyle(el).visibility==='visible'),stack:getComputedStyle(members[0]).zIndex===getComputedStyle(group).zIndex};
          })};}""")
        print(result,flush=True)
        assert result['stats']['members']>=8 and all(g['projectionError']<.08 and g['visible'] and g['stack'] for g in result['groups']),result
        assert all('lab-core' not in g['ids'] and 'lounge-beanbag' not in g['ids'] and 'pond-frog' not in g['ids'] for g in result['groups'])
        page.get_by_role('button',name='Toggle TV power').evaluate('el=>el.click()')
        page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeTv==='off'")
        page.get_by_role('button',name='Toggle TV power').evaluate('el=>el.click()')
        page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeTv==='on'")
        stage=page.locator('#layered-stage');r=stage.bounding_box();page.mouse.move(r['x']+r['width']*.7,r['y']+r['height']*.55)
        page.wait_for_function("!document.querySelector('#layered-player').hidden")
        page.evaluate("document.querySelector('#layered-stage').classList.add('layout-editing')")
        page.wait_for_function("document.querySelector('#layered-stage').dataset.domBatchMembers==='0'")
        assert page.evaluate("ids=>!document.querySelector('[data-dom-batch]')&&ids.every(id=>document.getElementById('layered-'+id).parentElement.id==='layered-stage')",[id for g in result['groups'] for id in g['ids']])
        assert not errors,errors;browser.close()
finally:
    server.shutdown();server.server_close()
print('DOM grouped canvases preserve original projection, controls and editor node restoration.')
