"""Frozen kitchen clock preserves immediate accessible interaction feedback."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright
ROOT=Path(os.environ.get('REALM_FEEDBACK_ROOT',Path(__file__).resolve().parents[1]))
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch()
        page=browser.new_page(viewport={'width':1344,'height':756},reduced_motion='reduce')
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&kitchenPresent=canvas')
        page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
        # Wait for the initial static canvas snapshots, including the simmer.
        page.wait_for_function("""()=>{const c=document.querySelector('[data-kitchen-part=simmer]');
          return c?.getContext('2d').getImageData(0,0,c.width,c.height).data.some((n,i)=>i%4===3&&n>0)}""")
        page.evaluate("""()=>{window.kitchenFeedback=(id)=>document.querySelector('[data-kitchen-part='+id+']').toDataURL();
        window.kitchenFeedbackClick=(x,y)=>{const s=document.querySelector('#layered-stage'),r=document.querySelector('#arched-kitchen').getBoundingClientRect();
         s.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.left+(x-42)*r.width/488,clientY:r.top+(y-118)*r.height/388}));};}""")
        for id,x,y in [('tangerine',283,398),('espresso',160,341),('simmer',403,325)]:
            before=page.evaluate('id=>kitchenFeedback(id)',id)
            page.evaluate('p=>kitchenFeedbackClick(...p)',[x,y])
            page.wait_for_function('([id,before])=>kitchenFeedback(id)!==before',arg=[id,before],timeout=3000)
            static=page.evaluate('id=>kitchenFeedback(id)',id)
            page.wait_for_timeout(150)
            assert page.evaluate('id=>kitchenFeedback(id)',id)==static,id
            page.evaluate('p=>kitchenFeedbackClick(...p)',[x,y])
            page.wait_for_function('([id,before])=>kitchenFeedback(id)===before',arg=[id,before],timeout=3000)
            print('Reduced-motion feedback toggles',id,flush=True)
        # A transition from active moving coffee to reduced motion cannot
        # reuse a moving timestamp as a stationary event age.
        initial=page.evaluate("kitchenFeedback('espresso')")
        page.emulate_media(reduced_motion='no-preference')
        page.wait_for_timeout(100)
        page.evaluate('kitchenFeedbackClick(160,341)')
        page.wait_for_function("initial=>kitchenFeedback('espresso')!==initial",arg=initial)
        page.emulate_media(reduced_motion='reduce')
        page.wait_for_function("initial=>kitchenFeedback('espresso')===initial",arg=initial)
        assert not errors,errors
        browser.close()
finally:server.shutdown();server.server_close()
print('All static bistro interactions and motion-preference transition verified.')
