"""Prove the broad fixed world plate and corrected moving source overlay.
Use actual trusted interactions and a frozen same-pose full replay oracle.
Hosted Chrome is not the user's physical Windows laptop.
"""
import argparse,json,math,platform
from io import BytesIO
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright,expect
from check_native_bistro_fidelity import GATE,diff
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT,trusted_window,stats as frame_stats
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='f2a722a03e2b',info
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'os':platform.platform(),'samples':[],'baselineSamples':[]}
base='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat'
state="""()=>{const s=document.querySelector('#layered-stage');return {scene:s.sceneV2Stats(),mode:s.dataset.sceneV2,kitchen:s.dataset.kitchenPresentation,hidden:s.querySelectorAll('[data-scene-v2-source]').length,world:!!s.querySelector('#realm-v2-scene'),base:!!s.querySelector('#realm-static-world-plate'),marks:Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,e.startTime])),player:!s.querySelector('#layered-player').hidden}}"""
active="document.querySelector('#layered-stage')?.dataset.sceneV2==='active'"
def wait_ready(page,mode):
 page.goto(f'http://127.0.0.1:{server.server_port}/?{base}&batch={mode}',wait_until='domcontentloaded',timeout=120000)
 page.wait_for_function("()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&['active','native-fallback'].includes(s.dataset.sceneV2)&&s.dataset.kitchenPresentation==='settled'}",timeout=90000)
 return page.evaluate(state)
def freeze(page):
 page.evaluate("document.getAnimations().forEach(a=>a.pause())")
 page.wait_for_timeout(100)
 page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
def unfreeze(page):
 page.evaluate("window.freezeAuthoredFrame=false;document.getAnimations().forEach(a=>a.play())")
def oracle(page):
 return page.evaluate("document.querySelector('#layered-stage').dirtyWorldFullPaintProof()")
def within(result):return result['mean']<.25 and result['fractionAbove10']<.025
def shot(page,path):
 return Image.open(BytesIO(page.screenshot(path=str(path),scale='device',timeout=60000))).convert('RGB')
def run(browser,shape,w,h,dpr,mode):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.add_init_script(GATE);page.add_init_script('('+INIT+')()')
 row={'shape':shape,'mode':mode,'errors':errors}
 try:
  row['ready']=wait_ready(page,mode)
  assert row['ready']['scene']['backend']=='static-plate-world' and row['ready']['base'] and row['ready']['hidden']>=100,row['ready']
  s=page.locator('#layered-stage');r=s.bounding_box();point=lambda x,y:(r['x']+x*r['width']/1344,r['y']+y*r['height']/756)
  page.mouse.move(*point(610,410));page.wait_for_function("!document.querySelector('#layered-player').hidden")
  page.wait_for_timeout(1000)
  pacing=trusted_window(page,3000);row['moving']=frame_stats(pacing['gaps'],pacing['elapsed']);row['trustedInput']={k:pacing[k] for k in ('issued','delivered','untrusted')}
  row['afterMovement']=page.evaluate(state)
  assert row['afterMovement']['scene']['cache']['fixed']>=40 and row['afterMovement']['scene']['cache']['patchPaints']>0,row['afterMovement']
  freeze(page);row['idleOracle']=oracle(page);unfreeze(page);assert within(row['idleOracle']),'Idle retained pixels differ from full replay'
  host=page.locator('#daily-deep-dive');t=host.locator('.trigger').bounding_box();menu=host.locator('dialog')
  page.mouse.move(t['x']+t['width']/2,t['y']+t['height']/2);expect(menu).to_be_visible(timeout=15000)
  page.mouse.move(*point(1020,550));expect(menu).to_be_hidden(timeout=15000)
  before=s.evaluate("s=>Number(s.dataset.pondFeeds||0)")
  page.mouse.click(*point(298,574));page.wait_for_function("n=>Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)===n",arg=before+1)
  freeze(page);row['pondOracle']=oracle(page);unfreeze(page);assert within(row['pondOracle']),'Pond reaction retained pixels differ from full replay'
  pan=page.locator('[data-kitchen-part=hanging-pan-0]');rr=pan.bounding_box();page.mouse.click(rr['x']+rr['width']*.5,rr['y']+rr['height']*.67)
  page.wait_for_function("Math.abs(parseFloat(document.querySelector('[data-kitchen-part=hanging-pan-0]').style.rotate))>2",timeout=10000)
  freeze(page);row['panOracle']=oracle(page);unfreeze(page);assert within(row['panOracle']),'Pan retained pixels differ from full replay'
  anchor=s.evaluate('s=>s.kitchenStoolSeat(0)');page.mouse.click(*point(anchor['x'],anchor['y']))
  expect(s.locator('#layered-player')).to_have_attribute('data-seat','seated',timeout=15000)
  page.mouse.move(*point(800,580));expect(s.locator('#layered-player')).not_to_have_attribute('data-seat','seated',timeout=15000)
  row['interactions']=True
  # Same frozen scene graph/painter state: original native presentation must
  # remain immediately recoverable, not a different time or lower-density art.
  page.mouse.move(*point(610,415));page.wait_for_timeout(300)
  freeze(page);row['finalOracle']=oracle(page)
  stem=f'{shape}-{mode}';x=shot(page,a.out/f'{stem}-cpu.png')
  page.evaluate("document.querySelector('#layered-stage').dirtyWorldInspectNative()")
  page.wait_for_timeout(180);y=shot(page,a.out/f'{stem}-native.png')
  row['nativeRestore']=page.evaluate(state);row['nativeDiff']=diff(x,y)
  assert row['nativeRestore']['hidden']==0 and not row['nativeRestore']['world'] and not row['nativeRestore']['base'] and row['nativeRestore']['player'],row['nativeRestore']
  assert within(row['finalOracle']) and not errors,(row,errors)
  row['nativeFidelityPassed']=row['nativeDiff']['mean']<.25 and row['nativeDiff']['fractionAbove10']<.025
  row['valid']=True
 except Exception as e:
  row['valid']=False;row['error']=str(e)
  try:row['failureState']=page.evaluate(state)
  except Exception:pass
 finally:
  result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n')
  print(shape,mode,'valid',row.get('valid'),'oracle',[row.get(k) for k in ('idleOracle','pondOracle','panOracle','finalOracle')],'visual',row.get('nativeDiff'),'moving',row.get('moving'),'error',str(row.get('error',''))[:1600],flush=True);page.close()
def baseline(browser,shape,w,h,dpr):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script('('+INIT+')()')
 row={'shape':shape,'mode':'native-fallback'}
 try:
  row['ready']=wait_ready(page,'scene-v2-sharp-gpu-composite')
  assert row['ready']['mode']=='native-fallback',row['ready']
  page.wait_for_function("document.querySelector('#arched-kitchen')?.bistroCompositeStats?.().members===20",timeout=90000)
  rect=page.locator('#layered-stage').bounding_box();page.mouse.move(rect['x']+rect['width']*.48,rect['y']+rect['height']*.6)
  page.wait_for_timeout(1000)
  sample=trusted_window(page,3000);row['moving']=frame_stats(sample['gaps'],sample['elapsed']);row['trustedInput']={k:sample[k] for k in ('issued','delivered','untrusted')}
  row['valid']=True
 except Exception as e:row.update(valid=False,error=str(e))
 finally:
  result['baselineSamples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');page.close();print('baseline',shape,row.get('moving'),row.get('error'),flush=True)
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome');result['browser']=browser.version;result['gpu']=browser.new_browser_cdp_session().send('SystemInfo.getInfo').get('gpu',{})
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   if shape=='windows':baseline(browser,shape,w,h,dpr)
   for mode in (['scene-v2-static-plate-native-lab','scene-v2-static-plate-lab'] if shape=='windows' else ['scene-v2-static-plate-lab','scene-v2-static-plate-native-lab']):
    run(browser,shape,w,h,dpr,mode)
   if shape=='compact':baseline(browser,shape,w,h,dpr)
  browser.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==4 and all(s.get('valid') and s.get('nativeFidelityPassed') for s in result['samples']),[(s['shape'],s['mode'],s.get('valid'),s.get('nativeDiff'),str(s.get('error',''))[:200]) for s in result['samples']]
