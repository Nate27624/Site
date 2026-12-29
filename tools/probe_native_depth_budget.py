"""Gate the pointer-only readback circuit breaker with genuine mouse input.
Controlled 30ms depth-stencil stalls simulate a readback cost; never claim
physical-device validation from injected stalls or hosted browser results.
"""
import argparse,json,hashlib
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser()
ap.add_argument('--root',type=Path,required=True);ap.add_argument('--out',type=Path,required=True)
args=ap.parse_args()
root=args.root.resolve();args.out.mkdir(parents=True,exist_ok=True)
info=json.loads((root/'build-info.json').read_text())
query='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&batch='
class Handler(SimpleHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def log_message(self,*a):pass
class Server(ThreadingHTTPServer):
    request_queue_size=128
    daemon_threads=True
server=Server(('127.0.0.1',0),partial(Handler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
rows=[]
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='chrome')
        for mode in ('atlas-view','depth-budget','depth-budget','atlas-view'):
            candidate=mode=='depth-budget'
            page=browser.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5)
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('requestfailed',lambda r:errors.append(str(r.failure)+' '+r.url))
            page.add_init_script("""(()=>{
              window.depthProbe={inject:false,reads:0,stallMs:0,frames:[],running:false};
              const g=CanvasRenderingContext2D.prototype.getImageData;
              CanvasRenderingContext2D.prototype.getImageData=function(...a){
               if(this.canvas.width===96&&this.canvas.height===112&&a[2]===96&&a[3]===112&&depthProbe.inject){
                depthProbe.reads++;
                const t=performance.now();while(performance.now()-t<30){};depthProbe.stallMs+=performance.now()-t;
               }
               return g.apply(this,a);
              };
              function frame(t){if(depthProbe.running)depthProbe.frames.push(t);requestAnimationFrame(frame);}requestAnimationFrame(frame);
            })()""")
            page.goto(f'http://127.0.0.1:{server.server_port}/?{query}scene-v2-static-native-{mode}',wait_until='domcontentloaded')
            page.wait_for_function("""()=>{const s=document.querySelector('#layered-stage'),o=s?.staticEffectCoordinatorStats?.();return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&o?.sourceOwners===52&&o.regions.every(r=>r.members>0)&&o.regions.reduce((n,r)=>n+r.atlasViews,0)===39}""",timeout=90000)
            assert page.evaluate('document.documentElement.dataset.realmBuild')==info['revision']
            box=page.locator('#layered-stage').bounding_box()
            def move(x,y):page.mouse.move(box['x']+x*box['width']/1344,box['y']+y*box['height']/756)
            def state():
                return page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),c=document.querySelector('#layered-player');
                  return {mask:c.style.maskImage,hidden:c.hidden,overlap:c.hasAttribute('data-object-overlap'),paths:[...document.querySelectorAll('#pointer-depth path')].map(p=>p.getAttribute('d')),budget:s.playerDepthBudgetStats?.()??null,phases:s.playerPhaseStats?.()??null,paints:s.staticEffectCoordinatorStats().regions.reduce((n,r)=>n+r.sourcePaints,0),scene:s.sceneV2Stats().mode};}""")
            move(647,390);page.wait_for_timeout(80);move(647,447);page.wait_for_timeout(1200)
            prior=state(); assert prior['mask'] and not prior['hidden'],prior
            page.evaluate("depthProbe.inject=depthProbe.running=true;depthProbe.frames=[]")
            # Hover around actual animated blossom (dynamic silhouette), then
            # end over books with a known exact stationary mask.
            for i in range(90):
                move(122+(i%15)-7,392+(i%11)-5);page.wait_for_timeout(24)
            during=state()
            probe=page.evaluate("depthProbe.running=false;({reads:depthProbe.reads,stallMs:depthProbe.stallMs,frames:depthProbe.frames})")
            page.evaluate("depthProbe.inject=false")
            move(647,390);page.wait_for_timeout(80);move(647,447);page.wait_for_timeout(1200)
            after=state()
            assert after['mask'] and not after['hidden'] and any(after['paths']),(mode,after)
            assert during['paints']>prior['paints'],(mode,prior,during)
            assert not errors,errors
            assert during['scene']=='scene-v2-static-native-'+mode
            if candidate:assert during['budget']['budgetActive'] and during['budget']['budgetFrames']>10,during
            else:assert during['budget'] is None and probe['reads']>10,probe
            rows.append({'mode':mode,'before':prior,'during':during,'after':after,'probe':probe,'errors':errors})
            print(mode,probe['reads'],round(probe['stallMs']),during['budget'],flush=True)
            page.close()
        browser.close()
finally:
    (args.out/'result.json').write_text(json.dumps({'artifact':info,'jsSHA256':hashlib.sha256((root/info['main']).read_bytes()).hexdigest(),'rows':rows,'injected':True,'physicalDeviceVerified':False},indent=2))
    server.shutdown();server.server_close()
assert len(rows)==4
base=[r['probe']['reads'] for r in rows if r['mode']=='atlas-view']
cand=[r['probe']['reads'] for r in rows if r['mode']=='depth-budget']
assert max(cand)<min(base)*.5,(base,cand)
print('Readback circuit breaker reduced injected synchronous calls; no real hardware FPS claim.')
