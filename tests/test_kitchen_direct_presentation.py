"""Direct PNG presentation must preserve pixel ownership and click behavior."""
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
        browser=p.chromium.launch()
        base=f'http://127.0.0.1:{server.server_port}/'
        page=browser.new_page(viewport={'width':1366,'height':768},reduced_motion='reduce')
        errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
        page.goto(base+'?view=full&render=light&kitchenPresent=direct',wait_until='domcontentloaded')
        page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
        result=page.evaluate("""async()=>{
          const s=document.querySelector('#layered-stage'),rig=window.kitchenRig;
          const native=await (await import('/src/rooms/kitchen/kitchen-sprites.js')).createKitchen({railMaterial:s.landingRailMaterial,prepared:true});
          let images=0,changed=[];
          for(const part of rig.parts){
            if(!(part.sprite instanceof HTMLImageElement))continue;images++;
            const original=native.byId.get(part.id);const c=document.createElement('canvas');c.width=part.w;c.height=part.h;
            c.getContext('2d').drawImage(part.sprite,0,0);
            if(c.toDataURL()!==original.sprite.toDataURL())changed.push(part.id);
          }
          const room=document.querySelector('#arched-kitchen');const r=room.getBoundingClientRect();
          function hit(x,y){s.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.left+(x-42)*r.width/488,clientY:r.top+(y-118)*r.height/388}))}
          hit(460,315);
          return {state:s.dataset.kitchenPresentation,source:s.dataset.kitchenPresentationSource,progress:s.kitchenPresentationProgress,
              images,changed,ivyCanvas:rig.byId.get('right-ivy').sprite instanceof HTMLCanvasElement,
              seat:!!s.kitchenStoolSeat(1),robot:!!room.querySelector('[data-kitchen-part=pastry-chef]')};
        }""")
        print(result,flush=True)
        assert result['state']=='direct' and result['source']=='prepared-png-pack-direct',result
        assert result['images']==35 and not result['changed'] and result['ivyCanvas'] and result['seat'] and not result['robot'],result
        assert result['progress']['converted']+result['progress']['skipped']==result['progress']['total'],result
        page.wait_for_function("(()=>{const c=document.querySelector('[data-kitchen-part=refrigerator-door]');return c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((a,i)=>i%4===3&&a>128)})()")
        assert not errors,errors
        page.close()
        fallback=browser.new_page(viewport={'width':1366,'height':768},reduced_motion='reduce')
        fallback.route('**/kitchen-present.pack*',lambda route:route.abort())
        fallback.goto(base+'?view=full&render=light&kitchenPresent=direct',wait_until='domcontentloaded')
        fallback.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
        assert fallback.evaluate("window.kitchenRig.byId.get('right-ivy').sprite instanceof HTMLCanvasElement || window.kitchenRig.byId.get('right-ivy').sprite instanceof HTMLImageElement")
        assert fallback.evaluate("document.querySelector('#layered-stage').dataset.kitchenPresentation!=='direct'")
        browser.close()
finally:
    server.shutdown();server.server_close()
print('Direct kitchen images preserve all 35 original pixel crops, editable ivy, fridge control and missing-pack fallback.')
