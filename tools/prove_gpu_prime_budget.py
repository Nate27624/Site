"""Matched cold/warm visits with actual GPU priming, startup frame pacing and source timings."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT,stats as frame_stats,trusted_window
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--accelerated',action='store_true');a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='29f78135020c',info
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
  def point(x,y):
   r=stage.bounding_box();return r['x']+r['width']*x/1344,r['y']+r['height']*y/756
  page.mouse.move(*point(610,410));page.wait_for_function("!document.querySelector('#layered-player').hidden")
  move=trusted_window(page,3500);row['moving']=frame_stats(move['gaps'],move['elapsed'])
  if cache=='warm':
   host=page.locator('#daily-deep-dive');t=host.locator('.trigger').bounding_box();page.mouse.move(t['x']+t['width']/2,t['y']+t['height']/2);expect(host.locator('dialog')).to_be_visible(timeout=15000)
   page.mouse.move(*point(1020,550));expect(host.locator('dialog')).to_be_hidden(timeout=15000)
  sc=row['ready']['scene'];assert sc['retained']['primeUploads']>100 and sc['retained']['primeLargestBatch']<=(24 if mode=='budget' else 6) and sc['retained']['primeBatches']==sc['setupPhases']['primeCalls']
  row['valid']=True
 except Exception as e:
  row.update(valid=False,error=str(e))
  try:row['failureState']=page.evaluate("document.querySelector('#layered-stage')?.sceneV2Stats()")
  except Exception:pass
 return row
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');result['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo').get('gpu',{})
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   for mode in (['control','budget'] if shape=='windows' else ['budget','control']):
    errors=[];page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script('('+INIT+')()');page.on('pageerror',lambda e:errors.append(str(e)))
    batch=('scene-v2-sharp-gpu-prime-budget' if mode=='budget' else 'scene-v2-sharp-gpu-fixed-world-control')+('' if a.accelerated else '-lab')
    url=f'http://127.0.0.1:{server.server_port}/?{query}&batch={batch}'
    for cache in ['cold','warm']:
     row=sample(page,shape,mode,cache,url);row['errors']=errors.copy();row['valid']=row['valid'] and not errors;result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n')
     stats=row.get('ready',{}).get('scene',{});print(shape,mode,cache,stats.get('readyAt'),stats.get('setupPhases'),row.get('startup'),row.get('longTasks'),row.get('error'),flush=True)
    page.close()
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==8 and all(s['valid'] for s in result['samples']),[(s['shape'],s['mode'],s['cache'],s['valid']) for s in result['samples']]
