"""GPU retained-world proof with real pointer actions and frozen full-pose
GPU framebuffer oracle. Hosted software WebGL LAB, not Intel device FPS."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from check_native_bistro_fidelity import GATE
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT,trusted_window,stats as frame_stats
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--accelerated',action='store_true');a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='b7a90f0e331e',info
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'softwareGpuLab':not a.accelerated,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source'
def state(page):
 return page.evaluate("""()=>{const s=document.querySelector('#layered-stage');return {scene:s.sceneV2Stats(),mode:s.dataset.sceneV2,kitchen:s.dataset.kitchenPresentation,marks:Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,e.startTime]))}}""")
def oracle(page,tag):
 page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
 data=page.evaluate("document.querySelector('#layered-stage').sceneV2DamageOracle()")
 page.evaluate("window.freezeAuthoredFrame=false")
 return {'pose':tag,**data}
def run(browser,shape,w,h,dpr,mode):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);errors=[];console=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:console.append(m.text) if m.type=='error' else None);page.add_init_script(GATE);page.add_init_script('('+INIT+')()');row={'shape':shape,'mode':mode,'errors':errors,'consoleErrors':console,'oracles':[]}
 try:
  batch=('scene-v2-sharp-gpu-damage-direct' if mode=='damage' else 'scene-v2-sharp-gpu-composite')+('' if a.accelerated else '-lab')
  page.goto(f'http://127.0.0.1:{server.server_port}/?{query}&batch={batch}',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='active'",timeout=90000)
  row['ready']=state(page);stage=page.locator('#layered-stage')
  attrs=page.evaluate("document.querySelector('#realm-v2-scene').getContext('webgl2').getContextAttributes()");row['contextAttributes']=attrs
  if mode=='damage':assert attrs['preserveDrawingBuffer'] and attrs['stencil'],attrs
  def point(x,y):
   r=stage.bounding_box();return r['x']+r['width']*x/1344,r['y']+r['height']*y/756
  page.mouse.move(*point(610,410));page.wait_for_function("!document.querySelector('#layered-player').hidden")
  page.wait_for_timeout(500)
  if mode=='damage':row['oracles'].append(oracle(page,'idle'))
  m=trusted_window(page,4000);row['moving']=frame_stats(m['gaps'],m['elapsed']);row['afterMovement']=state(page)
  if mode=='damage':row['oracles'].append(oracle(page,'pointer-motion'))
  host=page.locator('#daily-deep-dive');t=host.locator('.trigger').bounding_box();page.mouse.move(t['x']+t['width']/2,t['y']+t['height']/2);expect(host.locator('dialog')).to_be_visible(timeout=15000)
  page.mouse.move(*point(1020,550));expect(host.locator('dialog')).to_be_hidden(timeout=15000)
  before=stage.evaluate("s=>Number(s.dataset.pondFeeds||0)");page.mouse.click(*point(298,574));page.wait_for_function("n=>Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)===n",arg=before+1)
  page.wait_for_timeout(300)
  if mode=='damage':row['oracles'].append(oracle(page,'pond-feed'))
  page.mouse.click(*point(255,463));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='playing'",timeout=25000)
  if mode=='damage':row['oracles'].append(oracle(page,'wii'))
  page.mouse.move(*point(800,570));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='idle'",timeout=20000)
  row['phaseStats']=state(page)
  if mode=='damage':
   damage=row['phaseStats']['scene']['retained']['damage']
   assert damage['mode']=='retained-default' and damage['blits']==0 and damage['partialFrames']>2 and damage['dirtyPixels']<damage['frames']*damage['width']*damage['height'],damage
   assert all(o['mismatched']==0 and o['error']==0 for o in row['oracles']),row['oracles']
   page.set_viewport_size({'width':w-64,'height':h-48});page.wait_for_timeout(100)
   page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='active'",timeout=90000)
   page.mouse.move(*point(640,340));page.wait_for_timeout(200);row['oracles'].append(oracle(page,'after-resize'))
   assert row['oracles'][-1]['mismatched']==0 and row['oracles'][-1]['error']==0,row['oracles'][-1]
   page.evaluate("""()=>{const c=document.querySelector('#realm-v2-scene'),gl=c.getContext('webgl2');gl.getExtension('WEBGL_lose_context').loseContext();}""")
   page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='native-fallback'",timeout=15000)
   assert stage.locator('[data-scene-v2-source]').count()==0 and page.locator('#realm-v2-scene').count()==0
   page.mouse.move(*point(600,420));page.wait_for_function("!document.querySelector('#layered-player').hidden");row['contextLossRestored']=True
   row['fallback']=state(page)
  assert not errors,errors
  row['valid']=True
 except Exception as e:
  row.update(valid=False,error=str(e))
  try:row['failureState']=state(page)
  except Exception:pass
 finally:
  result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');print(shape,mode,row.get('moving'),row.get('oracles'),row.get('phaseStats',{}).get('scene',{}).get('retained',{}).get('damage'),str(row.get('error',''))[:1000],flush=True);page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');result['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo').get('gpu',{})
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   for mode in (['original','damage'] if shape=='windows' else ['damage','original']):run(b,shape,w,h,dpr,mode)
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==4 and all(s['valid'] for s in result['samples']),[(s['shape'],s['mode'],s['valid']) for s in result['samples']]
