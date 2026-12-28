"""Inject real first network failures for sky and house and verify visible exact artwork readiness."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT,startup_check
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='8f262ec1fc33',info
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&debug=1'
def run(browser,shape,w,h,dpr,inject):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script('('+INIT+')()');errors=[];console=[];failed=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda e:console.append(e.text) if e.type=='error' else None);page.on('requestfailed',lambda r:failed.append({'url':r.url,'failure':r.failure}));counts={'sky':0,'house':0};row={'shape':shape,'injected':inject,'errors':errors,'console':console,'failedRequests':failed}
 try:
  def handler(route):
   id='sky' if '/sky.webp' in route.request.url else 'house';counts[id]+=1
   if inject and counts[id]==1:route.abort('connectionfailed')
   else:route.continue_()
  page.route('**/assets/layered/sky.webp*',handler);page.route('**/assets/layered/raw.webp*',handler)
  batch='scene-v2-sharp-gpu-static-release'+('-lab' if shape=='windows' else '')
  page.goto(f'http://127.0.0.1:{server.server_port}/?{query}&batch={batch}',wait_until='domcontentloaded',timeout=120000)
  stage=page.locator('#layered-stage');page.wait_for_function("()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&s.realmFoundationPartsReady?.()&&['active','native-fallback'].includes(s.dataset.sceneV2)}",timeout=90000)
  row['ready']=stage.evaluate("""s=>({foundation:s.foundationLoadStats(),furniture:s.furnitureLoadStats(),state:s.dataset.sceneV2,errors:s.dataset.foundationError??null,marks:Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,e.startTime])),images:['house','sky','dome','greenhouse'].map(id=>{const e=document.querySelector('#layered-'+id);return {id,w:e.naturalWidth,h:e.naturalHeight,complete:e.complete,hidden:e.hidden,src:e.currentSrc}})})""")
  row['startup']=startup_check(page)
  foundation=row['ready']['foundation']
  assert not row['ready']['errors'] and all(foundation[id]['status']=='ready' for id in ['house','sky','dome','greenhouse']),row['ready']
  assert all(im['complete'] and im['w']==1344 and im['h']==756 and not im['hidden'] for im in row['ready']['images']),row['ready']
  if inject:assert counts['sky']>=2 and counts['house']>=2 and foundation['sky']['attempts']==2 and foundation['house']['attempts']==2,(counts,foundation)
  else:assert foundation['sky']['attempts']==1 and foundation['house']['attempts']==1,foundation
  b=stage.bounding_box();page.mouse.move(b['x']+b['width']*.5,b['y']+b['height']*.5);page.wait_for_function("!document.querySelector('#layered-player').hidden")
  host=page.locator('#daily-deep-dive');t=host.locator('.trigger').bounding_box();page.mouse.move(t['x']+t['width']/2,t['y']+t['height']/2);expect(host.locator('dialog')).to_be_visible(timeout=15000)
  assert not errors,errors;row['valid']=True
 except Exception as e:
  row.update(valid=False,error=str(e))
  try:row['failureState']=page.evaluate("""()=>{const s=document.querySelector('#layered-stage');return {dataset:{...s.dataset},foundation:s.foundationLoadStats?.(),furniture:s.furnitureLoadStats?.(),scene:s.sceneV2Stats?.(),marks:Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,e.startTime]))}}""")
  except Exception:pass
 finally:
  row['requests']=counts;result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');print(shape,inject,row.get('ready',{}).get('foundation'),row['requests'],row.get('startup'),str(row.get('error',''))[:1000],flush=True);page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome')
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   for inject in ([False,True] if shape=='windows' else [True,False]):run(b,shape,w,h,dpr,inject)
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==4 and all(s['valid'] for s in result['samples']),[(s['shape'],s['injected'],s['valid']) for s in result['samples']]
