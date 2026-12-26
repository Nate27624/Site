"""Immutable canvas display preserves actual RGBA, bounds and click sources."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import os
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
MODE=os.environ.get('REALM_SNAPSHOT_MODE','image')
assert MODE in ('image','bitmap')
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch()
        page=browser.new_page(viewport={'width':1344,'height':756})
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&surface={MODE}')
        try:
            page.wait_for_function("Number(document.querySelector('#layered-stage').dataset.staticSnapshots)>=15",timeout=45000)
        except Exception:
            print(page.evaluate("""()=>{const s=document.querySelector('#layered-stage');
              return {stage:{...s.dataset},snapshots:[...s.querySelectorAll('[data-static-snapshot]')].map(x=>x.dataset.staticSnapshot),
                  known:['dome-crown','study-rug','lounge-books','lab-mat'].map(id=>{const n=document.getElementById('layered-'+id),c=getComputedStyle(n);return {id,hidden:n.hidden,style:n.style.cssText,mask:c.maskImage,clip:c.clipPath,visibility:c.visibility,animation:c.animationName,opacity:c.opacity}})};
            }"""),errors,flush=True)
            raise
        result=page.evaluate("""()=>{
            const s=document.querySelector('#layered-stage');
            return [...s.querySelectorAll('[data-static-snapshot]')].map(im=>{
                const src=document.getElementById('layered-'+im.dataset.staticSnapshot);
                const c=document.createElement('canvas');c.width=src.width;c.height=src.height;
                c.getContext('2d').drawImage(im,0,0);
                const r=im.getBoundingClientRect(),b=src.getBoundingClientRect(),a=getComputedStyle(im),z=getComputedStyle(src);
                return {id:im.dataset.staticSnapshot,pixels:c.toDataURL()===src.toDataURL(),
                    rect:[r.x-b.x,r.y-b.y,r.width-b.width,r.height-b.height],
                    z:a.zIndex===z.zIndex,source:!src.hidden&&z.visibility==='hidden',
                    sibling:im.nextElementSibling===src};
            });
        }""")
        print(result,flush=True)
        assert len(result)>=15
        assert all(x['pixels'] and max(map(abs,x['rect']))<.05 and x['z'] and x['source'] and x['sibling'] for x in result),result
        page.wait_for_selector('[data-static-snapshot="pond-frog"]',timeout=30000)
        page.evaluate("document.querySelector('#layered-pond-frog-hit').click()")
        page.wait_for_function("!document.querySelector('[data-static-snapshot=pond-frog]') || document.querySelector('#layered-stage').dataset.pondFrog==='water'")
        page.wait_for_function("document.querySelector('#layered-stage').dataset.pondFrog==='water'",timeout=30000)
        assert page.evaluate("""()=>{const s=document.getElementById('layered-pond-frog'),im=document.querySelector('[data-static-snapshot=pond-frog]');if(!im)return getComputedStyle(s).visibility==='visible';const c=document.createElement('canvas');c.width=s.width;c.height=s.height;c.getContext('2d').drawImage(im,0,0);return c.toDataURL()===s.toDataURL()}""")
        # Editing invalidates image views immediately, with original source canvas still present.
        page.evaluate("document.querySelector('#layered-stage').classList.add('layout-editing')")
        page.wait_for_function("document.querySelector('#layered-stage').dataset.staticSnapshots==='0'")
        assert page.evaluate("!document.querySelector('[data-static-snapshot]')&&getComputedStyle(document.querySelector('#layered-study-rug')).visibility==='visible'")
        page.evaluate("document.querySelector('#layered-stage').classList.remove('layout-editing')")
        page.wait_for_function("Number(document.querySelector('#layered-stage').dataset.staticSnapshots)>=10",timeout=120000)
        assert not errors,errors
        browser.close()
finally:
    server.shutdown();server.server_close()
print(MODE,'static snapshots have exact decoded source pixels, stacking and bounds; editor restores originals.')
