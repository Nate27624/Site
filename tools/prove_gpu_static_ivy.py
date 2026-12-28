"""One immutable ivy image and geometric sway, checked against the original painter."""
import argparse,json
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from check_native_bistro_fidelity import GATE
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT,trusted_window,stats as frame_stats
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--accelerated',action='store_true');a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='8e9687bfd5e0',info
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'softwareGpuLab':not a.accelerated,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&debug=1'
def state(page):
 return page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),c=s.querySelector('[data-kitchen-part="gateway-ivy"]');return {scene:s.sceneV2Stats(),mode:s.dataset.sceneV2,ivy:{size:[c.width,c.height],rotate:c.style.rotate,static:c.dataset.staticIvy??null,origin:c.style.transformOrigin,box:c.getBoundingClientRect().toJSON()}}}""")
def diff(x,y):
 d=ImageChops.difference(x,y);peak=ImageChops.lighter(ImageChops.lighter(d.getchannel('R'),d.getchannel('G')),d.getchannel('B'));return {'mean':sum(ImageStat.Stat(d).mean)/3,'fractionAbove10':sum(peak.histogram()[11:])/(x.width*x.height),'max':peak.getextrema()[1]}
def run(browser,shape,w,h,dpr,mode):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.add_init_script(GATE);page.add_init_script('('+INIT+')()')
 row={'shape':shape,'mode':mode,'errors':errors}
 try:
  batch=('scene-v2-sharp-gpu-static-ivy' if mode=='static' else 'scene-v2-sharp-gpu-composite')+('' if a.accelerated else '-lab')
  page.goto(f'http://127.0.0.1:{server.server_port}/?{query}&batch={batch}',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='active'",timeout=90000)
  stage=page.locator('#layered-stage');ivy=stage.locator('[data-kitchen-part="gateway-ivy"]')
  row['ready']=state(page)
  if mode=='static':
   row['sourceOracle']=ivy.evaluate("c=>c.gatewayIvyProof([-.011,-.00825,-.0055,-.00275,0,.00275,.0055,.00825,.011])")
   old=ivy.evaluate('c=>c.toDataURL()')
   prior=ivy.evaluate('c=>c.style.rotate')
  b=stage.bounding_box();page.mouse.move(b['x']+b['width']*.5,b['y']+b['height']*.5)
  m=trusted_window(page,4500);row['moving']=frame_stats(m['gaps'],m['elapsed']);row['afterMovement']=state(page)
  if mode=='static':
   assert ivy.evaluate('c=>c.toDataURL()')==old and ivy.evaluate('c=>c.style.rotate')!=prior
   assert all(x['mean']<=.50 and x['fractionAbove10']<=.02 for x in row['sourceOracle']),row['sourceOracle']
   row['immutableDuringMovement']=True
  else:assert row['ready']['ivy']['static'] is None
  # Test actual original-GPU versus original/current native fallback at same pose.
  page.evaluate("document.getAnimations().forEach(a=>a.pause())");page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
  box=ivy.bounding_box();clip={k:box[k] for k in ('x','y','width','height')}
  def grab(kind):
   path=a.out/f'{shape}-{mode}-{kind}.png';page.screenshot(path=str(path),clip=clip,scale='device',timeout=30000);return Image.open(path).convert('RGB')
  x=grab('gpu')
  page.evaluate("document.querySelector('#realm-v2-scene').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
  page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='native-fallback'",timeout=15000)
  assert stage.locator('[data-scene-v2-source]').count()==0 and page.locator('#realm-v2-scene').count()==0
  page.wait_for_timeout(100);row['nativeDiff']=diff(x,grab('native'))
  page.evaluate("window.freezeAuthoredFrame=false")
  if mode=='static':
   page.wait_for_function("r=>document.querySelector('[data-kitchen-part=\"gateway-ivy\"]').style.rotate!==r",arg=row['afterMovement']['ivy']['rotate'],timeout=8000)
   assert ivy.evaluate('c=>c.toDataURL()')==old
  assert not errors,errors;row['valid']=True
 except Exception as e:
  row.update(valid=False,error=str(e))
  try:row['failureState']=state(page)
  except Exception:pass
 finally:
  result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');print(shape,mode,row.get('moving'),row.get('sourceOracle'),row.get('nativeDiff'),str(row.get('error',''))[:1000],flush=True);page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');result['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo').get('gpu',{})
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   for mode in (['original','static'] if shape=='windows' else ['static','original']):run(b,shape,w,h,dpr,mode)
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==4 and all(s['valid'] for s in result['samples']),[(s['shape'],s['mode'],s['valid']) for s in result['samples']]
for shape in ('windows','compact'):
 old=next(s['nativeDiff'] for s in result['samples'] if s['shape']==shape and s['mode']=='original');new=next(s['nativeDiff'] for s in result['samples'] if s['shape']==shape and s['mode']=='static');assert new['mean']<=old['mean']+.5 and new['fractionAbove10']<=old['fractionAbove10']+.01,(shape,old,new)
