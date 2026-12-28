"""Verify bounded recovery of the immutable kitchen data at actual startup."""
import argparse,json,platform
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from renderer_acceptance import artifact,server_for
from native_device_gate import QUERY
from benchmark_scene import INIT

P=argparse.ArgumentParser();P.add_argument('--root',type=Path,required=True);P.add_argument('--out',type=Path,required=True);A=P.parse_args()
A.out.mkdir(parents=True,exist_ok=True);S=server_for(A.root.resolve())
R={'artifact':artifact(A.root),'host':platform.platform(),'physicalDeviceVerified':False,'visits':[]}
FILES=('kitchen-rig.json','kitchen-rig-atlas.png','kitchen-rig-owner.png','kitchen-present.json','kitchen-present.pack')
STATE="""()=>{const s=document.querySelector('#layered-stage'),rig=window.kitchenRig;return {dataset:{...s.dataset},scene:s.sceneV2Stats?.(),early:s.kitchenEarlyPrepared,progress:s.kitchenPresentationProgress,owners:s.staticEffectCoordinatorStats?.(),foundation:s.foundationLoadStats?.(),furniture:s.furnitureLoadStats?.(),marks:Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,e.startTime])),gaps:window.__realmTrace?.gaps?.slice(),images:rig?.parts.filter(p=>p.visible&&p.sprite instanceof HTMLImageElement).length,ivyCanvas:rig?.byId.get('right-ivy')?.sprite instanceof HTMLCanvasElement};}"""
def save():(A.out/'results.json').write_text(json.dumps(R,indent=2))
def visit(browser,shape,w,h,dpr,fault):
 p=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
 p.add_init_script('('+INIT+')()');errors=[];failed=[];counts={f:0 for f in FILES};p.on('pageerror',lambda e:errors.append(str(e)));p.on('requestfailed',lambda r:failed.append({'url':r.url,'failure':r.failure}))
 row={'shape':shape,'fault':fault,'valid':False,'errors':errors,'failed':failed,'counts':counts};R['visits'].append(row)
 try:
  def handler(route):
   name=route.request.url.split('?')[0].rsplit('/',1)[-1];counts[name]+=1
   if (fault=='once' and name in FILES[-2:] and counts[name]==1) or (fault=='terminal' and name=='kitchen-present.pack'):route.abort('connectionfailed')
   else:route.continue_()
  for name in FILES:p.route('**/'+name+'*',handler)
  p.goto(f'http://127.0.0.1:{S.server_port}/?{QUERY}',wait_until='domcontentloaded',timeout=120000)
  p.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'&&document.querySelector('#layered-stage').dataset.kitchenReady==='true'",timeout=90000)
  x=p.evaluate(STATE);row['ready']=x
  assert x['scene']['nativeSelected'] and not x['scene']['failure'] and not x['scene']['graphPrepares'],x
  assert x['early']['selected'] and x['early']['preparation']=='prepared-atlas',x
  if fault=='terminal':
   assert x['early']['decoded']==0 and counts['kitchen-present.pack']>=2 and not x['dataset'].get('kitchenPreparedFallback'),x
   # The authored source canvases remain visible while optional conversion
   # waits for readiness and quiet time. No instant canvas encoding burst.
   assert x['dataset'].get('kitchenPresentation') in ('settling','settled'),x
  else:
   p.wait_for_function("document.querySelector('#layered-stage').kitchenPresentationProgress?.earlyDirect===35",timeout=15000)
   x=p.evaluate(STATE);row['ready']=x
   assert x['images']==35 and x['ivyCanvas'] and x['progress']['encoded']==0 and x['early']['decoded']==35 and not x['dataset'].get('kitchenPreparedFallback'),x
   assert all(counts[f]==(2 if fault=='once' and f in FILES[-2:] else 1) for f in FILES),counts
  # A trusted pointer click, seat, and departure are required even on
  # terminal missing-pack fallback. No interaction relies on cache bytes.
  stage=p.locator('#layered-stage');b=stage.bounding_box()
  anchor=stage.evaluate('s=>s.kitchenStoolSeat(0)')
  p.mouse.click(b['x']+anchor['x']*b['width']/1344,b['y']+anchor['y']*b['height']/756)
  expect(p.locator('#layered-player')).to_have_attribute('data-seat','seated',timeout=10000)
  p.mouse.move(b['x']+480*b['width']/1344,b['y']+382*b['height']/756)
  expect(p.locator('#layered-player')).not_to_have_attribute('data-seat','seated',timeout=10000)
  allowed=['kitchen-present.json','kitchen-present.pack'] if fault=='once' else ['kitchen-present.pack'] if fault=='terminal' else []
  unexpected=[r for r in failed if r['url'].split('?')[0].rsplit('/',1)[-1] not in allowed or r['failure']!='net::ERR_CONNECTION_FAILED']
  assert not unexpected,unexpected
  assert not errors,errors
  row['valid']=True
 except Exception as e:
  row['error']=str(e)[:6000]
  try:row['end']=p.evaluate(STATE);p.screenshot(path=str(A.out/f'{shape}-{fault}-failure.png'))
  except Exception:pass
 finally:
  save();print(shape,fault,row['valid'],counts,row.get('ready',{}).get('early'),row.get('error','')[:1000],flush=True);p.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome')
  for shape,w,h,dpr in [('high',1536,791,2.5),('compact',1280,720,2)]:
   for fault in ('healthy','once','terminal'):visit(b,shape,w,h,dpr,fault)
  b.close()
finally:S.shutdown();S.server_close()
assert len(R['visits'])==6 and all(r['valid'] for r in R['visits']),[(r['shape'],r['fault'],r.get('error')) for r in R['visits'] if not r['valid']]
