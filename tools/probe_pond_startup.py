"""Development-only subphase trace of the original pond first paint.

Intercept the authored source in a local fixture; do not change runtime
behavior or infer physical-device timings from this hosted diagnostic.
"""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1]);p.add_argument('--out',type=Path,required=True);p.add_argument('--runs',type=int,default=2);p.add_argument('--async-ribbons',action='store_true',help='Dev-only proof deferring identical PNG encoding to Canvas.toBlob');a=p.parse_args()
root=a.root.resolve();server=server_for(root);rows=[]
def instrument(path,changes):
 source=(root/path).read_text()
 for old,new in changes:
  if source.count(old)!=1:raise RuntimeError(f'Expected one startup hook in {path}: {old[:80]}')
  source=source.replace(old,new,1)
 return source
patches={
 'src/rooms/pond/pond.js':instrument('src/rooms/pond/pond.js',[("if(!fish.length)preparePool();","if(!fish.length){const p0=performance.now();preparePool();performance.measure('probe-pond-pool',{start:p0,end:performance.now()});}")]),
 'src/rooms/pond/pond-art.js':instrument('src/rooms/pond/pond-art.js',[("const [x,y,width,height]=waterMaskBox,rgba=bankContext().getImageData(x,y,width,height).data;\n  waterMask=createWaterHitMask(rgba);","const p0=performance.now(),[x,y,width,height]=waterMaskBox,rgba=bankContext().getImageData(x,y,width,height).data;const p1=performance.now();\n  waterMask=createWaterHitMask(rgba);performance.measure('probe-pond-mask-read',{start:p0,end:p1});performance.measure('probe-pond-mask-build',{start:p1,end:performance.now()});")]),
 'src/rooms/pond/waterfall-visual.js':instrument('src/rooms/pond/waterfall-visual.js',[
  ("cascadeCache={bottom,canvas:makeWaterfallSheet(accents,bottom)};","const p0=performance.now();cascadeCache={bottom,canvas:makeWaterfallSheet(accents,bottom)};performance.measure('probe-waterfall-sheet',{start:p0,end:performance.now()});"),
  ("const ctx=canvas2D(body);ctx.clearRect(0,0,body.width,body.height);","const p0=performance.now(),ctx=canvas2D(body);ctx.clearRect(0,0,body.width,body.height);"),
  ("body.dataset.initialWaterBottom??=String(bottom);notifyVisualPaint(body);","body.dataset.initialWaterBottom??=String(bottom);notifyVisualPaint(body);performance.measure('probe-waterfall-body',{start:p0,end:performance.now()});"),
  ("for(const [i,layer] of [...overlay.children].entries())layer.style.backgroundImage='url('+paintFallRibbonTile(i===0).toDataURL()+')';","for(const [i,layer] of [...overlay.children].entries()){const p0=performance.now(),tile=paintFallRibbonTile(i===0),p1=performance.now(),encoded=tile.toDataURL(),p2=performance.now();layer.style.backgroundImage='url('+encoded+')';performance.measure('probe-waterfall-ribbon-draw-'+i,{start:p0,end:p1});performance.measure('probe-waterfall-ribbon-encode-'+i,{start:p1,end:p2});}")
 ])
}
if a.async_ribbons:
 path='src/rooms/pond/waterfall-visual.js';source=patches[path]
 start=source.index("  for(const [i,layer] of [...overlay.children].entries()){const p0=performance.now()")
 end=source.index("\n }\n // Bend the short surface",start)
 source=source[:start]+'''  if(!overlay.dataset.preparing){
   overlay.dataset.preparing='true';
   const tiles=[paintFallRibbonTile(true),paintFallRibbonTile(false)];
   Promise.all(tiles.map((tile,i)=>new Promise((resolve,reject)=>{
    const start=performance.now();
    tile.toBlob(blob=>{
     performance.measure('probe-waterfall-ribbon-async-total-'+i,{start,end:performance.now()});
     if(blob)resolve(URL.createObjectURL(blob));else reject(Error('Ribbon PNG encode failed'));
    },'image/png');
    performance.measure('probe-waterfall-ribbon-async-submit-'+i,{start,end:performance.now()});
   }))).then(urls=>{
    for(const [i,layer] of [...overlay.children].entries())layer.style.backgroundImage='url('+urls[i]+')';
    overlay.dataset.ribbonPreparation='native';overlay.dataset.ready='true';delete overlay.dataset.preparing;
   }).catch(error=>{window.__pondAsyncError=String(error);delete overlay.dataset.preparing;});
  }''' +source[end:]
 patches[path]=source
try:
 with sync_playwright() as pw:
  for i in range(a.runs):
   b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);page=b.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   def handler(source):
    return lambda route:route.fulfill(body=source,content_type='text/javascript')
   for path,source in patches.items():page.route('**/'+path+'*',handler(source))
   page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab&debug=1',wait_until='domcontentloaded',timeout=120000)
   page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
   if a.async_ribbons:page.wait_for_function("document.querySelector('#layered-water-flow')?.dataset.ready==='true'",timeout=30000)
   data=page.evaluate("""()=>({asyncError:window.__pondAsyncError??null,entries:performance.getEntriesByType('measure').filter(e=>e.name.startsWith('probe-')).map(e=>({name:e.name,ms:e.duration,at:e.startTime})),water:document.querySelector('#layered-stage').roomProfile?.water,scenePainted:performance.getEntriesByName('realm-scene-painted').at(-1)?.startTime})""")
   row={'round':i+1,**data,'errors':errors};rows.append(row);print(json.dumps(row),flush=True);a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps({'sourceDiagnostic':True,'softwareGL':True,'asyncRibbons':a.async_ribbons,'rows':rows},indent=2)+'\n');assert data['entries'] and not errors,row;b.close()
finally:server.shutdown();server.server_close()
