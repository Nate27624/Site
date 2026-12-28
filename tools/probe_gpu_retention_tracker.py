"""Observe actual GPU records and shadow-independent static cache admission/invalidation.
Diagnostic only: no rendering changes or physical performance claim."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT,trusted_window
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='4f304ef88bdf',info
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&debug=1&batch=scene-v2-sharp-gpu-fixed-world-control-lab'
def run(browser,shape,w,h,dpr):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script('('+INIT+')()');errors=[];page.on('pageerror',lambda e:errors.append(str(e)));row={'shape':shape,'errors':errors}
 try:
  page.goto(f'http://127.0.0.1:{server.server_port}/?{query}',wait_until='domcontentloaded',timeout=120000)
  stage=page.locator('#layered-stage');page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='active'",timeout=90000)
  def point(x,y):
   r=stage.bounding_box();return r['x']+r['width']*x/1344,r['y']+r['height']*y/756
  page.mouse.move(*point(610,410));page.wait_for_function("!document.querySelector('#layered-player').hidden")
  stage.evaluate("""s=>{s.sceneV2RetentionTrackerProof(true);window.cacheTimeline=[];window.cacheTimer=setInterval(()=>{const t=s.sceneV2RetentionTrackerProof();if(t)cacheTimeline.push(t)},100)}""")
  trusted_window(page,7000)
  row['ordinary']=page.evaluate('cacheTimeline.slice()')
  assert len(row['ordinary'])>=16
  n=stage.evaluate("s=>Number(s.dataset.pondFeeds||0)");page.mouse.click(*point(298,574));page.wait_for_function("n=>Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)===n",arg=n+1)
  page.mouse.click(*point(255,463));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='playing'",timeout=25000)
  page.mouse.move(*point(800,570));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='idle'",timeout=20000);trusted_window(page,5000)
  row['all']=page.evaluate("()=>{clearInterval(cacheTimer);return cacheTimeline.slice()}")
  row['valid']=not errors
 except Exception as e:
  row.update(valid=False,error=str(e))
  try:row['failureState']=page.evaluate("document.querySelector('#layered-stage')?.sceneV2Stats()")
  except Exception:pass
 finally:
  result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n')
  for k in ['ordinary','all']:
   d=row.get(k,[]);print(shape,k,len(d),'activeSamples',sum(t['stats']['active'] for t in d),'activationCounts',[(t['proposed'],t.get('layout')) for t in d if t['activated']],'deopts',[t['status']['reason'] for t in d if t['prior']['active'] and not t['status']['valid']],flush=True)
  print(shape,row['valid'],str(row.get('error',''))[:1000],flush=True);page.close()
try:
 with sync_playwright() as pw:
  # Explicit hosted software WebGL diagnostic: use software GPU if the
  # virtual host has no usable default GL driver. Never a device claim.
  b=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:run(b,shape,w,h,dpr)
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==2 and all(s['valid'] for s in result['samples']),[(s['shape'],s['valid']) for s in result['samples']]
