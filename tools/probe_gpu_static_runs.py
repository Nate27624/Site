"""Read the actual retained painter graph, measuring only profitable contiguous static bands."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT,trusted_window,stats as frame_stats
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--accelerated',action='store_true');a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='697fa93c8090',info
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&debug=1'
def run(browser,shape,w,h,dpr):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script('('+INIT+')()');errors=[];page.on('pageerror',lambda e:errors.append(str(e)));row={'shape':shape,'errors':errors,'states':[]}
 try:
  batch='scene-v2-sharp-gpu-fixed-world-control'+('' if a.accelerated else '-lab')
  page.goto(f'http://127.0.0.1:{server.server_port}/?{query}&batch={batch}',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='active'",timeout=90000)
  stage=page.locator('#layered-stage')
  def state(name):
   q=stage.evaluate("""s=>({stats:s.sceneV2Stats(),plan:s.sceneV2StaticRunPlan()})""");row['states'].append({'name':name,**q});assert q['plan'] and q['plan']['visible']>100
  state('startup')
  def point(x,y):
   r=stage.bounding_box();return r['x']+r['width']*x/1344,r['y']+r['height']*y/756
  page.mouse.move(*point(610,410));page.wait_for_function("!document.querySelector('#layered-player').hidden")
  m=trusted_window(page,3500);row['moving']=frame_stats(m['gaps'],m['elapsed']);state('afterMotion')
  page.mouse.click(*point(255,463));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='playing'",timeout=25000);state('wii')
  page.mouse.move(*point(800,570));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='idle'",timeout=20000)
  n=stage.evaluate("s=>Number(s.dataset.pondFeeds||0)");page.mouse.click(*point(298,574));page.wait_for_function("n=>Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)===n",arg=n+1);state('pond')
  page.set_viewport_size({'width':w-72,'height':h+24});page.wait_for_timeout(500);state('resized')
  page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(500);state('returned')
  sig=lambda g:tuple(n['id'] for n in g['members'])
  common=set.intersection(*(set(sig(g) for g in s['plan']['groups']) for s in row['states']))
  row['stableGroups']=[list(g) for g in sorted(common)];row['valid']=not errors
 except Exception as e:row.update(valid=False,error=str(e))
 finally:
  result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');print(shape,[(s['name'],s['plan']['groupCount'],s['plan']['groupedMembers'],s['plan']['estimatedSavedPixels'],s['plan']['visiblePixels']) for s in row['states']],row.get('stableGroups'),row.get('error'),flush=True);page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome')
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:run(b,shape,w,h,dpr)
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==2 and all(s['valid'] for s in result['samples']),[(s['shape'],s['valid']) for s in result['samples']]
