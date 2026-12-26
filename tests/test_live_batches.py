"""Live compositor preserves original z runs/source pixels and updates motion."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import os
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
MODE=os.environ.get('REALM_BATCH_MODE','live')
assert MODE in ('live','live-dirty','live-screen')
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch()
        page=browser.new_page(viewport={'width':1344,'height':756})
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&batch={MODE}')
        try:
            page.wait_for_function("Number(document.querySelector('#layered-stage').dataset.liveBatchMembers)>=8",timeout=45000)
        except Exception:
            print(page.evaluate("()=>({stage:{...document.querySelector('#layered-stage').dataset},stats:document.querySelector('#layered-stage').liveBatchStats?.()})"),errors,flush=True)
            raise
        def inspect():
            return page.evaluate("""()=>{
                const s=document.querySelector('#layered-stage'),groups=[...s.querySelectorAll('canvas[data-live-batch]')];
                const box=n=>[parseFloat(n.style.left)*13.44,parseFloat(n.style.top)*7.56,parseFloat(n.style.width)*13.44,parseFloat(n.style.height)*7.56].map(Math.round);
                return {stats:s.liveBatchStats(),groups:groups.map(group=>{
                    const c=document.createElement('canvas');c.width=group.width;c.height=group.height;
                    const g=c.getContext('2d'),[x,y]=box(group),ids=group.dataset.members.split(' '),members=ids.map(id=>document.getElementById('layered-'+id));
                    if(group.dataset.screenOrigin){
                        const [sx,sy]=group.dataset.screenOrigin.split(' ').map(Number),d=Number(group.dataset.screenDensity);
                        for(const el of members){const r=el.getBoundingClientRect(),style=getComputedStyle(el);
                            g.imageSmoothingEnabled=!['pixelated','crisp-edges'].includes(style.imageRendering);
                            g.drawImage(el,r.x*d-sx,r.y*d-sy,r.width*d,r.height*d);}
                    }else for(const el of members){const [bx,by,w,h]=box(el);g.drawImage(el,bx-x,by-y,w,h)}
                    const first=members[0];
                    return {ids,pixels:c.toDataURL()===group.toDataURL(),sources:members.every(el=>!el.hidden&&getComputedStyle(el).visibility==='hidden'),
                        stack:getComputedStyle(first).zIndex===getComputedStyle(group).zIndex&&group.nextElementSibling===first};
                })};
            }""")
        initial=inspect();print(initial,flush=True)
        assert initial['stats']['members']>=8 and initial['groups']
        assert all(g['pixels'] and g['sources'] and g['stack'] for g in initial['groups']),initial
        assert all('lounge-beanbag' not in g['ids'] and 'pond-frog' not in g['ids'] and 'lab-core' not in g['ids'] for g in initial['groups'])
        printer=page.locator('#layered-lab-core')
        assert printer.is_visible() and printer.get_attribute('tabindex')=='0'
        printer.press('Enter');assert page.locator('#printer-status').is_visible()
        printer.press('Enter');assert not page.locator('#printer-status').is_visible()
        page.wait_for_function("n=>document.querySelector('#layered-stage').liveBatchStats().paints>n+5",arg=initial['stats']['paints'],timeout=60000)
        later=inspect();assert all(g['pixels'] for g in later['groups']),later
        # The grouped TV must still respond in its authored source and the
        # changed dirty region must match that exact source composition.
        page.get_by_role('button',name='Toggle TV power').evaluate('button=>button.click()')
        page.wait_for_function("""()=>{const c=document.querySelector('#layered-mountain-screen').getContext('2d');
          const [r,g,b,a]=c.getImageData(Math.floor(45*c.canvas.width/110),Math.floor(53*c.canvas.height/100),1,1).data;
          return a===255&&r<70&&g<70&&b<70&&document.querySelector('#layered-stage').dataset.loungeTv==='off'}""",timeout=45000)
        assert all(g['pixels'] for g in inspect()['groups'])
        page.get_by_role('button',name='Toggle TV power').evaluate('button=>button.click()')
        page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeTv==='on'")
        # Moving the character uses original per-object geometry, not the
        # composite canvas's large rectangle; source remains independently available.
        box=page.locator('#layered-stage').bounding_box()
        page.mouse.move(box['x']+box['width']*.72,box['y']+box['height']*.53)
        page.wait_for_function("!document.querySelector('#layered-player').hidden")
        assert page.evaluate("document.querySelector('#layered-stage').liveBatchStats().members>=8")

        page.evaluate("document.querySelector('#layered-stage').classList.add('layout-editing')")
        page.wait_for_function("document.querySelector('#layered-stage').dataset.liveBatchMembers==='0'")
        assert page.evaluate("id=>!document.querySelector('canvas[data-live-batch]')&&getComputedStyle(document.getElementById('layered-'+id)).visibility==='visible'",initial['groups'][0]['ids'][0])
        assert not errors,errors
        browser.close()
finally:
    server.shutdown();server.server_close()
print('Live batch surfaces match original source composition, repaint, and restore editor canvases.')
