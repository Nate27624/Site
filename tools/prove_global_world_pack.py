"""Actual hosted Chrome: verify early capability routing and static asset decode.
No physical device FPS claim. Compare identical artifacts with only measure changed.
"""
import argparse,json,platform,time,math
from io import BytesIO
from PIL import Image
from check_native_bistro_fidelity import GATE,diff
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='2c70f5692d9d',info
server=server_for(a.root.resolve())
query='view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects'
result={'artifact':info,'os':platform.platform(),'physicalDeviceVerified':False,'samples':[]}
state=r"""()=>{const s=document.querySelector('#layered-stage'),p=s.sceneV2Stats(),marks=Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,e.startTime]));
return {mode:s.dataset.sceneV2,kitchen:s.dataset.kitchenPresentation,painted:s.dataset.scenePainted,scene:p,static:s.staticEffectCoordinatorStats(),marks,staticRequests:performance.getEntriesByType('resource').filter(e=>/\/static-body-atlas\//.test(e.name)).length,hidden:s.querySelectorAll('[data-scene-v2-source]').length,kitchenSource:s.dataset.kitchenPresentationSource,kitchenProgress:s.kitchenPresentationProgress??null,firstPointer:window.firstAtlasPointer??null,pointerVisibleAt:window.firstAtlasPointerVisible??null};}"""
def run(browser,shape,w,h,dpr,mode,cache,ctx,page):
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 row={'shape':shape,'mode':mode,'cache':cache,'errors':errors}
 try:
  if mode=='fallback':page.route('**/static-body-atlas/world.webp*',lambda route:route.abort())
  page.goto(f'http://127.0.0.1:{server.server_port}/?{query}&measure=static-atlas-early-world&kitchenPresent=early-native-source'+('&debug=individual-static-pack' if mode=='baseline' else ''),wait_until='domcontentloaded',timeout=120000)
  # Ordinary continuous pointer motion during startup, rather than a lone
  # event before the avatar's listeners are initialized.
  for i in range(100):
   page.mouse.move(w*(.40+(i%7)*.007),h*(.63+(i%5)*.006))
   if page.evaluate("window.firstAtlasPointerVisible!=null"):break
   page.wait_for_timeout(50)
  page.wait_for_function("window.firstAtlasPointerVisible!=null",timeout=8000)
  page.wait_for_function("()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&['active','native-fallback'].includes(s.dataset.sceneV2)}",timeout=90000)
  initial=page.evaluate(state)
  if initial['mode']=='native-fallback':
   page.wait_for_function("()=>{const s=document.querySelector('#layered-stage');return s.staticEffectCoordinatorStats()?.regions.every(r=>r.members>0)&&document.querySelector('#arched-kitchen')?.bistroCompositeStats?.().members===20}",timeout=90000)
  s=page.evaluate(state);row['state']=s;probe=s['scene']['earlyProbe'];marks=s['marks'];regions=s['static']['regions']
  assert probe['requested'] and probe['at'] is not None,s
  if s['mode']=='native-fallback':
   assert s['hidden']==0 and [r['members'] for r in regions]==[9,10,9,7,17] ,s
   assert (s['staticRequests']==1 if mode=='early' else s['staticRequests']==5 if mode=='baseline' else s['staticRequests'] in (5,6)),s
   assert all(r['sheetRoute']==('global' if mode=='early' else 'individual' if mode=='baseline' else 'individual-fallback') for r in regions),s
   assert all(r['decodedAt']>=r['requestedAt'] for r in regions),s
   if mode in ('early','baseline','fallback'):
    assert probe['at']<marks['realm-scene-painted'] and all(r['requestedAt']<marks['realm-scene-painted'] for r in regions),s
    first=sum(r['firstFixedSkipped']+r['firstSplitSkipped'] for r in regions)
    row['firstBodyPaintsBypassed']=first
    assert s['kitchenSource']=='prepared-png-pack-early' and s['kitchenProgress']['earlyDirect']==35 and s['kitchenProgress']['encoded']==0,s
    if mode=='early':assert first>=20 and any(r['earlyInstalledAt'] is not None and r['earlyInstalledAt']<marks['realm-scene-painted'] and r['firstFixedSkipped']+r['firstSplitSkipped']>0 for r in regions),s
  else:
   assert s['mode']=='active' and s['scene']['active'] and s['hidden']>0 and s['staticRequests']==0 and s['kitchenSource']=='retained-gpu-canvases' and all(r['assets']==0 for r in regions),s
   assert probe['at']<marks['realm-scene-painted'],s
  rect=page.locator('#layered-stage').bounding_box();point=lambda x,y:(rect['x']+rect['width']*x/1344,rect['y']+rect['height']*y/756)
  page.mouse.move(*point(610,410));page.wait_for_function("()=>{const p=document.querySelector('#layered-player');return !p.hidden&&getComputedStyle(p).visibility==='visible'&&Number(getComputedStyle(p).opacity)>0}")
  host=page.locator('#daily-deep-dive');t=host.locator('.trigger').bounding_box();menu=host.locator('dialog')
  page.mouse.move(t['x']+t['width']/2,t['y']+t['height']/2);expect(menu).to_be_visible(timeout=15000)
  page.mouse.move(*point(1020,550));expect(menu).to_be_hidden(timeout=15000)
  before=page.evaluate("Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)")
  page.mouse.click(*point(298,574));page.wait_for_function("n=>Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)===n",arg=before+1)
  if s['mode']=='native-fallback':
   # Trusted shelf and journal body clicks still work before any manual
   # source restoration. These are original browser pointer events.
   for id,fx,fy in [('observatory-library',.45,.35),('open-journal',.5,.35),('garden-glass',.5,.2),('desk-lamp',.5,.5),('lab-gear',.5,.5)]:
    rr=page.locator('#layered-'+id).bounding_box()
    for x,y in [(fx,fy),(.5,.5),(.3,.4),(.7,.4),(.2,.6),(.8,.6),(.5,.8),(.5,.3)]:
     page.mouse.click(rr['x']+rr['width']*x,rr['y']+rr['height']*y)
     try:
      page.wait_for_function("id=>{const q=document.querySelector('#layered-stage').staticAtlasLastInteraction;return q?.id===id&&performance.now()-q.time<1000}",arg=id,timeout=1500);break
     except Exception:pass
    else:raise AssertionError('No trusted click '+id)
   page.evaluate("document.getAnimations().forEach(a=>a.pause())")
   page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
   shot=lambda:Image.open(BytesIO(page.screenshot(scale='device',timeout=30000))).convert('RGB')
   x=shot()
   row['restoration']=[]
   for r in regions:
    l,t,rr,bb=r['bounds'];crop=(max(0,math.floor(l*dpr)),max(0,math.floor(t*dpr)),min(x.width,math.ceil(rr*dpr)),min(x.height,math.ceil(bb*dpr)))
    page.evaluate("id=>document.querySelector('#layered-stage')[id+'StaticEffectsInspectNative']()",r['id'])
    page.wait_for_timeout(100);y=shot()
    close=diff(x.crop(crop),y.crop(crop));full=diff(x,y)
    row['restoration'].append({'room':r['id'],'full':full,'close':close})
    assert full['mean']<.25 and close['mean']<3.5 and close['fractionAbove10']<.15,(r['id'],close,full)
    x=y
   page.evaluate("window.freezeAuthoredFrame=false;document.getAnimations().forEach(a=>a.play())")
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
    ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr);ctx.add_init_script('performance.setResourceTimingBufferSize(2000)');ctx.add_init_script(GATE);ctx.add_init_script("addEventListener('pointermove',e=>{if(!e.isTrusted||window.firstAtlasPointer!=null)return;window.firstAtlasPointer=performance.now();requestAnimationFrame(function f(){const p=document.querySelector('#layered-player');if(p&&!p.hidden&&getComputedStyle(p).visibility==='visible'&&Number(getComputedStyle(p).opacity)>0){window.firstAtlasPointerVisible=performance.now();return;}requestAnimationFrame(f);});},true)");page=ctx.new_page()
    try:
     for cache in ('cold','warm'):run(b,shape,w,h,dpr,mode,cache,ctx,page)
    finally:ctx.close()
  ctx=b.new_context(viewport={'width':1280,'height':720},device_scale_factor=2);ctx.add_init_script('performance.setResourceTimingBufferSize(2000)');ctx.add_init_script(GATE);ctx.add_init_script("addEventListener('pointermove',e=>{if(!e.isTrusted||window.firstAtlasPointer!=null)return;window.firstAtlasPointer=performance.now();requestAnimationFrame(function f(){const p=document.querySelector('#layered-player');if(p&&!p.hidden&&getComputedStyle(p).visibility==='visible'&&Number(getComputedStyle(p).opacity)>0){window.firstAtlasPointerVisible=performance.now();return;}requestAnimationFrame(f);});},true)");page=ctx.new_page()
  try:run(b,'compact',1280,720,2,'fallback','cold',ctx,page)
  finally:ctx.close()
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==9 and all(r.get('valid') for r in result['samples']),result
