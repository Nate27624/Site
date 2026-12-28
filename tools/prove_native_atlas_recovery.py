"""A failed immutable room sheet must not remove its original artwork."""
import argparse,json,platform,io
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from check_native_bistro_fidelity import GATE,diff
from native_device_gate import QUERY
P=argparse.ArgumentParser();P.add_argument('--root',type=Path,required=True);P.add_argument('--out',type=Path,required=True);A=P.parse_args();A.out.mkdir(parents=True,exist_ok=True);S=server_for(A.root.resolve())
R={'artifact':artifact(A.root),'host':platform.platform(),'physicalDeviceVerified':False,'rows':[]}
ROOM='library'
TARGET='library.webp'
IDS=[x['id'] for x in json.loads((Path(__file__).resolve().parents[1]/'assets/layered/static-body-atlas/library.json').read_text())['sourceGeometry']]
STATE="""()=>{const s=document.querySelector('#layered-stage');return {dataset:{...s.dataset},scene:s.sceneV2Stats(),owners:s.staticEffectCoordinatorStats(),early:s.kitchenPresentationProgress,foundation:s.foundationLoadStats(),furniture:s.furnitureLoadStats()}}"""
READY="""fault=>{const s=document.querySelector('#layered-stage'),o=s?.staticEffectCoordinatorStats?.(),r=o?.regions.find(x=>x.id==='library');
return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&s.kitchenPresentationProgress?.earlyDirect===35&&o?.sourceOwners===52&&o.regions.filter(x=>x.id!=='library').every(x=>x.members>0&&!x.failed)&&
(fault==='terminal'?r.members===0&&r.failed&&r.atlasLoad?.status==='failed':r.members>0&&!r.failed&&r.atlasLoad?.status==='ready')}"""
def shot(p):return Image.open(io.BytesIO(p.screenshot(scale='device',animations='allow',timeout=60000))).convert('RGB')
def save():(A.out/'results.json').write_text(json.dumps(R,indent=2))
def run(b,fault,w,h,dpr):
 p=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);p.add_init_script(GATE)
 errors=[];failed=[];count=0;p.on('pageerror',lambda e:errors.append(str(e)));p.on('requestfailed',lambda r:failed.append({'url':r.url,'failure':r.failure}))
 row={'fault':fault,'shape':[w,h,dpr],'errors':errors,'requestsFailed':failed,'valid':False};R['rows'].append(row)
 try:
  def handle(route):
   nonlocal count
   count+=1
   if fault=='terminal' or fault=='once' and count==1:route.abort('connectionfailed')
   else:route.continue_()
  p.route('**/static-body-atlas/library.webp*',handle)
  p.goto(f'http://127.0.0.1:{S.server_port}/?{QUERY}',wait_until='domcontentloaded',timeout=120000)
  p.wait_for_function(READY,arg=fault,timeout=45000)
  x=p.evaluate(STATE);row['ready']=x;r=next(r for r in x['owners']['regions'] if r['id']==ROOM)
  assert x['scene']['nativeSelected'] and not x['scene']['failure'] and not x['scene']['graphPrepares'],x
  assert count==(1 if fault=='healthy' else 2) and r['atlasLoad']['attempts']==count,(count,r)
  if fault=='terminal':
   assert p.evaluate("""ids=>ids.every(id=>{let e=document.getElementById('layered-'+id);return e&&!e.hidden&&getComputedStyle(e).visibility==='visible'&&e.getBoundingClientRect().width>0})&&!document.querySelector('#offline-library-static-base')""",IDS)
  # Click the journal in its exact live location. The original native
  # interaction owner must remain callable even after terminal atlas loss.
  el=p.locator('#layered-open-journal');rect=el.bounding_box()
  p.mouse.click(rect['x']+rect['width']*.5,rect['y']+rect['height']*.35)
  p.wait_for_function("()=>{const s=document.querySelector('#layered-stage');return s.staticAtlasLastInteraction?.id==='open-journal'&&performance.now()-s.staticAtlasLastInteraction.time<2000}",timeout=12000)
  p.mouse.move(30,30);p.wait_for_timeout(350)
  p.evaluate("document.getAnimations().forEach(a=>a.pause())")
  p.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
  a=shot(p)
  for obj in x['owners']['regions']:
   if obj['members']:p.evaluate("id=>document.querySelector('#layered-stage')[id+'StaticEffectsInspectNative']()",obj['id'])
  p.wait_for_timeout(150);z=shot(p);row['restore']=diff(a,z)
  assert row['restore']['mean']<.25 and row['restore']['fractionAbove10']<.005,row['restore']
  a.save(A.out/f'{w}-{fault}-presented.png');z.save(A.out/f'{w}-{fault}-restored.png')
  assert not errors,errors
  assert all('/static-body-atlas/library.webp' in f['url'] and f['failure']=='net::ERR_CONNECTION_FAILED' for f in failed),failed
  row['valid']=True
 except Exception as e:
  row['error']=str(e)[:6000]
  try:row['end']=p.evaluate(STATE);p.screenshot(path=str(A.out/f'{w}-{fault}-failure.png'))
  except Exception:pass
 finally:
  row['requests']=count;save();print(w,fault,row['valid'],count,row.get('restore'),row.get('error','')[:800],flush=True);p.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome')
  for w,h,dpr,fault in [(1536,791,2.5,'healthy'),(1536,791,2.5,'once'),(1536,791,2.5,'terminal'),(1280,720,2,'once')]:run(b,fault,w,h,dpr)
  b.close()
finally:S.shutdown();S.server_close()
assert len(R['rows'])==4 and all(r['valid'] for r in R['rows']),[(r['fault'],r.get('error')) for r in R['rows'] if not r['valid']]
