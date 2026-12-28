"""Actual GPU receiver-shadow footprint and same-pose framebuffer equivalence."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from check_native_bistro_fidelity import GATE
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT,trusted_window,stats as frame_stats
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--accelerated',action='store_true');a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='028e321e027e',info
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&debug=1'
def run(browser,shape,w,h,dpr,mode):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script(GATE);page.add_init_script('('+INIT+')()');errors=[];console=[];failures=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda e:console.append(e.text) if e.type=='error' else None);page.on('requestfailed',lambda r:failures.append({'url':r.url,'failure':r.failure}));row={'shape':shape,'mode':mode,'errors':errors,'consoleErrors':console,'failedRequests':failures,'oracles':[]}
 try:
  batch=('scene-v2-sharp-gpu-shadow-crop' if mode=='crop' else 'scene-v2-sharp-gpu-fixed-world-control')+('' if a.accelerated else '-lab')
  page.goto(f'http://127.0.0.1:{server.server_port}/?{query}&batch={batch}',wait_until='domcontentloaded',timeout=120000)
  stage=page.locator('#layered-stage');page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='active'",timeout=90000)
  row['ready']=stage.evaluate('s=>s.sceneV2Stats()')
  def point(x,y):
   r=stage.bounding_box();return r['x']+r['width']*x/1344,r['y']+r['height']*y/756
  page.mouse.move(*point(610,410));page.wait_for_function("!document.querySelector('#layered-player').hidden")
  m=trusted_window(page,3500);row['moving']=frame_stats(m['gaps'],m['elapsed'])
  if mode=='crop':
   for x,y in [(470,460),(440,485),(315,481),(600,461),(475,510),(901,455),(1100,450),(1000,469),(1174,424),(140,509),(655,638),(679,520),(760,325),(330,367)]:
    page.mouse.move(*point(x,y));page.wait_for_timeout(100)
    ids=stage.evaluate("s=>[...(s.sceneV2ShadowSamples??new Map()).keys()].map(e=>e.id)")
    if not ids:continue
    page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
    proof=stage.evaluate('s=>s.sceneV2ShadowCropProof()')
    page.evaluate('window.freezeAuthoredFrame=false')
    if proof:row['oracles'].append({'point':[x,y],**proof})
   assert len(row['oracles'])>=4,row['oracles']
   assert all(o['max']<=1 and o['mean']<=.0001 and o['alpha']<=1 for o in row['oracles']),row['oracles']
   assert sum(o['afterArea'] for o in row['oracles'])<.2*sum(o['beforeArea'] for o in row['oracles']),row['oracles']
  row['after']=stage.evaluate('s=>s.sceneV2Stats()')
  page.evaluate("document.querySelector('#realm-v2-scene').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
  page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='native-fallback'",timeout=15000);assert stage.locator('[data-scene-v2-source]').count()==0
  page.mouse.move(*point(600,420));page.wait_for_function("!document.querySelector('#layered-player').hidden")
  assert not errors,errors;row['valid']=True
 except Exception as e:
  row.update(valid=False,error=str(e))
  try:row['failureState']=stage.evaluate("""s=>({stats:s.sceneV2Stats?.(),dataset:{...s.dataset},furniture:s.furnitureLoadStats?.(),marks:Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,e.startTime]))})""")
  except Exception:pass
 finally:
  result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');print(shape,mode,row.get('moving'),row['oracles'],str(row.get('error',''))[:1000],flush=True);page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome')
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   for mode in (['control','crop'] if shape=='windows' else ['crop','control']):run(b,shape,w,h,dpr,mode)
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==4 and all(s['valid'] for s in result['samples']),[(s['shape'],s['mode'],s['valid']) for s in result['samples']]
