"""Measure how much of real GPU scene can be retained as a static world plate.
This is a geometry/workload estimate, not a physical frame-rate claim."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT,trusted_window
from check_native_bistro_fidelity import GATE
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--accelerated',action='store_true');a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='ff6aac7fad24',info
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&debug=1'
def run(browser,shape,w,h,dpr):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script('('+INIT+')()');page.add_init_script(GATE);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));row={'shape':shape,'errors':errors}
 try:
  batch='scene-v2-sharp-gpu-fixed-world-control'+('' if a.accelerated else '-lab')
  page.goto(f'http://127.0.0.1:{server.server_port}/?{query}&batch={batch}',wait_until='domcontentloaded',timeout=120000)
  stage=page.locator('#layered-stage');page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='active'",timeout=90000)
  def point(x,y):
   r=stage.bounding_box();return r['x']+r['width']*x/1344,r['y']+r['height']*y/756
  page.mouse.move(*point(610,410));page.wait_for_function("!document.querySelector('#layered-player').hidden")
  stage.evaluate("""s=>{window.worldSnapshots=[];window.worldTimer=setInterval(()=>{const q=s.sceneV2StaticWorldSnapshot();if(q)worldSnapshots.push(q)},100)}""")
  trusted_window(page,5000)
  row['ordinary']=stage.evaluate("s=>{clearInterval(window.worldTimer);return s.sceneV2AnalyzeStaticWorld(worldSnapshots)}")
  assert row['ordinary']['samples']>=10,row['ordinary']
  def oracle(label,ids):
   page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
   try:f=stage.evaluate('(s,ids)=>s.sceneV2StaticWorldOracle(ids)',ids)
   finally:page.evaluate('window.freezeAuthoredFrame=false')
   row[label]=f
  oracle('ordinaryFramebuffer',row['ordinary']['stableIds'])
  n=stage.evaluate("s=>Number(s.dataset.pondFeeds||0)");page.mouse.click(*point(298,574));page.wait_for_function("n=>Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)===n",arg=n+1)
  stage.evaluate("s=>worldSnapshots.push(s.sceneV2StaticWorldSnapshot())")
  page.mouse.click(*point(255,463));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='playing'",timeout=25000)
  stage.evaluate("s=>worldSnapshots.push(s.sceneV2StaticWorldSnapshot())")
  page.mouse.move(*point(800,570));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='idle'",timeout=20000)
  stage.evaluate("s=>worldSnapshots.push(s.sceneV2StaticWorldSnapshot())")
  stage.evaluate("s=>s.addEventListener('open-mailbox',()=>window.openedMailbox=true,{once:true})")
  page.mouse.click(*point(733,675));page.wait_for_function("window.openedMailbox===true",timeout=10000);page.keyboard.press('Escape')
  stage.evaluate("s=>worldSnapshots.push(s.sceneV2StaticWorldSnapshot())")
  row['withInteractions']=stage.evaluate("s=>s.sceneV2AnalyzeStaticWorld(worldSnapshots)")
  oracle('interactionFramebuffer',row['withInteractions']['stableIds'])
  for label in ['ordinaryFramebuffer','interactionFramebuffer']:
   f=row[label];assert f and f['supported'] and f['mean']<=.10 and f['fractionAbove10']<=.0005 and f['alpha']<=3,f
  row['valid']=not errors
 except Exception as e:
  row.update(valid=False,error=str(e))
  try:row['failureState']=page.evaluate("document.querySelector('#layered-stage')?.sceneV2Stats()")
  except Exception:pass
 finally:
  result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n')
  for k in ['ordinary','withInteractions']:
   d=row.get(k)
   if d:print(shape,k,d['samples'],d['visible'],d['observedStable'],[(m,{x:d[m][x] for x in ['staticCount','staticPixels','dynamicPixels','basePixels','correctionSamples','sharedCorrectionPixels','estimatedSavings']}) for m in ['known','observed']],flush=True)
  print(shape,row.get('ordinaryFramebuffer'),row.get('interactionFramebuffer'),row['valid'],str(row.get('error',''))[:1000],flush=True);page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel="chrome",args=["--enable-unsafe-swiftshader"])
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:run(b,shape,w,h,dpr)
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==2 and all(s['valid'] for s in result['samples']),[(s['shape'],s['valid']) for s in result['samples']]
