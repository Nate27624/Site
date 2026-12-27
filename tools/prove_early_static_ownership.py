"""Actual hosted Chrome: verify early capability routing and static asset decode.
No physical device FPS claim. Compare identical artifacts with only measure changed.
"""
import argparse,json,platform,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='4820115a0143',info
server=server_for(a.root.resolve())
query='view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects'
result={'artifact':info,'os':platform.platform(),'physicalDeviceVerified':False,'samples':[]}
state=r"""()=>{const s=document.querySelector('#layered-stage'),p=s.sceneV2Stats(),marks=Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,e.startTime]));
return {mode:s.dataset.sceneV2,kitchen:s.dataset.kitchenPresentation,painted:s.dataset.scenePainted,scene:p,static:s.staticEffectCoordinatorStats(),marks,staticRequests:performance.getEntriesByType('resource').filter(e=>/\/(workshop|study)-static-effects\//.test(e.name)).length,hidden:s.querySelectorAll('[data-scene-v2-source]').length};}"""
def run(browser,shape,w,h,dpr,mode,cache,ctx,page):
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 row={'shape':shape,'mode':mode,'cache':cache,'errors':errors}
 try:
  page.goto(f'http://127.0.0.1:{server.server_port}/?{query}'+('&measure=static-early' if mode=='early' else ''),wait_until='domcontentloaded',timeout=120000)
  page.wait_for_function("()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&['active','native-fallback'].includes(s.dataset.sceneV2)}",timeout=90000)
  initial=page.evaluate(state)
  if initial['mode']=='native-fallback':
   page.wait_for_function("()=>{const s=document.querySelector('#layered-stage');return s.staticEffectCoordinatorStats()?.regions.every(r=>r.members>0)&&document.querySelector('#arched-kitchen')?.bistroCompositeStats?.().members===20}",timeout=90000)
  s=page.evaluate(state);row['state']=s;probe=s['scene']['earlyProbe'];marks=s['marks'];regions=s['static']['regions']
  assert probe['requested']==(mode=='early') and probe['attempted']==(mode=='early'),s
  if s['mode']=='native-fallback':
   assert s['hidden']==0 and [r['members'] for r in regions]==[17,9] and s['staticRequests']==25,s
   assert all(r['decodedAt']>=r['requestedAt'] for r in regions),s
   if mode=='early':
    assert probe['at']<marks['realm-scene-painted'] and all(r['requestedAt']<marks['realm-scene-painted'] for r in regions),s
   else:assert all(r['requestedAt']>=marks['realm-scene-painted'] for r in regions),s
  else:
   assert s['mode']=='active' and s['scene']['active'] and s['hidden']>0 and s['staticRequests']==0 and all(r['assets']==0 for r in regions),s
   if mode=='early':assert probe['at']<marks['realm-scene-painted'],s
  rect=page.locator('#layered-stage').bounding_box();point=lambda x,y:(rect['x']+rect['width']*x/1344,rect['y']+rect['height']*y/756)
  page.mouse.move(*point(610,410));page.wait_for_function("()=>{const p=document.querySelector('#layered-player');return !p.hidden&&getComputedStyle(p).visibility==='visible'&&Number(getComputedStyle(p).opacity)>0}")
  host=page.locator('#daily-deep-dive');t=host.locator('.trigger').bounding_box();menu=host.locator('dialog')
  page.mouse.move(t['x']+t['width']/2,t['y']+t['height']/2);expect(menu).to_be_visible(timeout=15000)
  page.mouse.move(*point(1020,550));expect(menu).to_be_hidden(timeout=15000)
  before=page.evaluate("Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)")
  page.mouse.click(*point(298,574));page.wait_for_function("n=>Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)===n",arg=before+1)
  assert not errors,errors;row['valid']=True
  page.screenshot(path=str(a.out/f'{shape}-{mode}-{cache}.png'),scale='device',timeout=30000)
 except Exception as e:
  row.update(valid=False,error=str(e))
  try:row['failureState']=page.evaluate(state)
  except Exception:pass
 finally:
  result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');print(shape,mode,cache,row.get('valid'),row.get('error'),flush=True)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');result['browser']=b.version;result['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo').get('gpu',{})
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   for mode in ('baseline','early') if shape=='windows' else ('early','baseline'):
    ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr);ctx.add_init_script('performance.setResourceTimingBufferSize(2000)');page=ctx.new_page()
    try:
     for cache in ('cold','warm'):run(b,shape,w,h,dpr,mode,cache,ctx,page)
    finally:ctx.close()
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==8 and all(r.get('valid') for r in result['samples']),result
