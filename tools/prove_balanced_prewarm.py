"""Matched cold/warm visits comparing asynchronous original image bitmaps to bounded GPU priming."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT,stats as frame_stats,trusted_window
from check_native_bistro_fidelity import GATE
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--accelerated',action='store_true');a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root)
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&debug=1'
def sample(page,shape,mode,cache,url):
 row={'shape':shape,'mode':mode,'cache':cache}
 try:
  if cache=='cold':page.goto(url,wait_until='domcontentloaded',timeout=120000)
  else:page.reload(wait_until='domcontentloaded',timeout=120000)
  page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='active'",timeout=90000)
  stage=page.locator('#layered-stage')
  row['ready']=stage.evaluate("""s=>({scene:s.sceneV2Stats(),marks:Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,e.startTime])),trace:{elapsed:performance.now(),gaps:window.__realmTrace.gaps.slice(),long:window.__realmTrace.long.slice()}})""")
  trac=row['ready'].pop('trace');row['startup']=frame_stats(trac['gaps'],trac['elapsed']);row['longTasks']={'count':len(trac['long']),'maxMs':max((x['duration'] for x in trac['long']),default=0)}
  if mode=='prewarm':
   b=row['ready']['scene']['retained'];assert b['prewarmedImages']['used']==1 and b['bitmapSources']==['layered-house'],b
   page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
   f=stage.evaluate('s=>s.sceneV2BitmapFramebufferProof()');row['bitmapFramebuffer']=f
   page.evaluate('window.freezeAuthoredFrame=false')
   assert f and 'layered-house' in f['ids'] and f['mean']<=.05 and f['max']<=2 and f['alpha']==0,f
  def point(x,y):
   r=stage.bounding_box();return r['x']+r['width']*x/1344,r['y']+r['height']*y/756
  page.mouse.move(*point(610,410));page.wait_for_function("!document.querySelector('#layered-player').hidden")
  move=trusted_window(page,3500);row['moving']=frame_stats(move['gaps'],move['elapsed'])
  if cache=='warm':
   host=page.locator('#daily-deep-dive');t=host.locator('.trigger').bounding_box();page.mouse.move(t['x']+t['width']/2,t['y']+t['height']/2);expect(host.locator('dialog')).to_be_visible(timeout=15000)
   page.mouse.move(*point(1020,550));expect(host.locator('dialog')).to_be_hidden(timeout=15000)
  sc=row['ready']['scene'];assert sc['retained']['primeUploads']>100 and sc['retained']['primeLargestBatch']<=24 and sc['retained']['primeBatches']==sc['setupPhases']['primeCalls']
  row['valid']=True
 except Exception as e:
  row.update(valid=False,error=str(e))
  try:row['failureState']=page.evaluate("document.querySelector('#layered-stage')?.sceneV2Stats()")
  except Exception:pass
 return row
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome',args=[] if a.accelerated else ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);result['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo').get('gpu',{})
  for shape,w,h,dpr in [('compact',1280,720,2),('windows',1536,791,2.5)]:
   for mode in (['control','prewarm'] if shape=='windows' else ['prewarm','control']):
    errors=[];page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script(GATE);page.add_init_script('('+INIT+')()');page.on('pageerror',lambda e:errors.append(str(e)))
    batch=('scene-v2-sharp-gpu-static-balanced-prewarm' if mode=='prewarm' else 'scene-v2-sharp-gpu-static-balanced')+('' if a.accelerated else '-lab')
    url=f'http://127.0.0.1:{server.server_port}/?{query}&batch={batch}'
    for cache in ['cold','warm']:
     row=sample(page,shape,mode,cache,url);row['errors']=errors.copy();row['valid']=row['valid'] and not errors;result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n')
     stats=row.get('ready',{}).get('scene',{});print(shape,mode,cache,stats.get('readyAt'),stats.get('setupPhases'),row.get('startup'),row.get('longTasks'),row.get('error'),flush=True)
    page.close()
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==8 and all(s['valid'] for s in result['samples']),[(s['shape'],s['mode'],s['cache'],s['valid']) for s in result['samples']]
