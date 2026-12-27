"""Exercise exact body ownership on the accelerated renderer path using
hosted Chrome's software WebGL lab. This is a source/flow proof, not Intel
UHD hardware validation or the user's FPS."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from check_native_bistro_fidelity import GATE
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT,trusted_window,stats as frame_stats
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='e3e6502ef81f',info
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'softwareGpuLab':True,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source'
def state(page):
 return page.evaluate("""()=>{const s=document.querySelector('#layered-stage');return {scene:s.sceneV2Stats(),prepared:s.preparedGpuArtStats?.()??null,mode:s.dataset.sceneV2,kitchen:s.dataset.kitchenPresentation,requests:performance.getEntriesByType('resource').filter(e=>e.name.includes('/static-body-atlas/')).length,marks:Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,e.startTime]))}}""")
def run(browser,shape,w,h,dpr,mode):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.add_init_script(GATE);page.add_init_script('('+INIT+')()');row={'shape':shape,'mode':mode,'errors':errors}
 try:
  page.goto(f'http://127.0.0.1:{server.server_port}/?{query}'+('&debug=gpu-prepared-bodies' if mode=='prepared' else ''),wait_until='domcontentloaded',timeout=120000)
  page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='active'",timeout=90000)
  row['ready']=state(page)
  if mode=='prepared':
   page.wait_for_function("()=>document.querySelector('#layered-stage').preparedGpuArtStats()?.regionsReady===5",timeout=30000)
   r=state(page);assert r['requests']==1 and r['prepared']['loaded']==39 and r['prepared']['firstFixed']+r['prepared']['firstSplit']>=10,r
  else:assert row['ready']['requests']==0 and row['ready']['prepared'] is None,row['ready']
  stage=page.locator('#layered-stage');r=stage.bounding_box();point=lambda x,y:(r['x']+r['width']*x/1344,r['y']+r['height']*y/756)
  page.mouse.move(*point(610,410));page.wait_for_function("!document.querySelector('#layered-player').hidden")
  page.wait_for_timeout(500);m=trusted_window(page,3000);row['moving']=frame_stats(m['gaps'],m['elapsed']);row['afterMovement']=state(page)
  host=page.locator('#daily-deep-dive');t=host.locator('.trigger').bounding_box();page.mouse.move(t['x']+t['width']/2,t['y']+t['height']/2);expect(host.locator('dialog')).to_be_visible(timeout=15000)
  page.mouse.move(*point(1020,550));expect(host.locator('dialog')).to_be_hidden(timeout=15000)
  before=stage.evaluate("s=>Number(s.dataset.pondFeeds||0)");page.mouse.click(*point(298,574));page.wait_for_function("n=>Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)===n",arg=before+1)
  if mode=='prepared':
   page.evaluate("document.getAnimations().forEach(a=>a.pause())")
   page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
   row['sourceOracle']=stage.evaluate('s=>s.inspectPreparedGpuSourcePixels()')
   assert len(row['sourceOracle'])>=15 and all(x['mean']<.25 and x['fractionAbove10']<.02 for x in row['sourceOracle']),row['sourceOracle']
   page.evaluate("window.freezeAuthoredFrame=false;document.getAnimations().forEach(a=>a.play())")
  assert state(page)['mode']=='active' and not errors,(state(page),errors)
  row['valid']=True
 except Exception as e:
  row.update(valid=False,error=str(e))
  try:row['failureState']=state(page)
  except Exception:pass
 finally:
  result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');print(shape,mode,row.get('moving'),row.get('afterMovement',{}).get('prepared'),'oracle',row.get('sourceOracle'),'error',str(row.get('error',''))[:1200],flush=True);page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');result['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo').get('gpu',{})
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   for mode in (['native','prepared'] if shape=='windows' else ['prepared','native']):run(b,shape,w,h,dpr,mode)
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==4 and all(s['valid'] for s in result['samples']),[(s['shape'],s['mode'],s['valid']) for s in result['samples']]
