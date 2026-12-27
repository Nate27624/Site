"""Compare identical runtime artifacts with or without direct prepared
kitchen source ownership. The old visual source is the authority; verify
each source's pixels, actual interactions and startup marks.
"""
import argparse,base64,hashlib,json,platform
from pathlib import Path
from io import BytesIO
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright,expect
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='adec23d9d0be',info
server=server_for(a.root.resolve())
query='view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early'
result={'artifact':info,'os':platform.platform(),'physicalDeviceVerified':False,'samples':[],'pixelComparisons':[]}
state="""()=>{const s=document.querySelector('#layered-stage'),r=window.kitchenRig;return {mode:s.dataset.sceneV2,scene:s.sceneV2Stats(),static:s.staticEffectCoordinatorStats(),kitchen:s.dataset.kitchenPresentation,kitchenSource:s.dataset.kitchenPresentationSource,progress:s.kitchenPresentationProgress??null,prepared:r.preparation,direct:r.directPreparedCount,expected:r.directPreparedExpected,deferred:r.deferredStats?.(),visible:r.parts.filter(p=>p.visible).map(p=>({id:p.id,kind:p.sprite.tagName,w:p.w,h:p.h})),marks:Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,e.startTime])),packRequests:performance.getEntriesByType('resource').filter(e=>e.name.includes('kitchen-present.pack')).length}}"""
capture="""()=>{const r=window.kitchenRig;function png(x,w,h){const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(x,0,0,w,h);return c.toDataURL('image/png')}return Object.fromEntries([['$base',png(r.base,r.base.width,r.base.height)],['$room',png(r.room,r.room.width,r.room.height)],...r.parts.filter(p=>p.visible).map(p=>[p.id,png(p.sprite,p.w,p.h)])])}"""
captures={}
def png(s):return Image.open(BytesIO(base64.b64decode(s.split(',')[1]))).convert('RGBA')
def run(page,shape,mode,cache):
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 row={'shape':shape,'mode':mode,'cache':cache,'errors':errors}
 try:
  page.goto(f'http://127.0.0.1:{server.server_port}/?{query}'+('&kitchenPresent=early-native-source' if mode=='direct' else ''),wait_until='domcontentloaded',timeout=120000)
  page.wait_for_function("()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&['active','native-fallback'].includes(s.dataset.sceneV2)}",timeout=90000)
  initial=page.evaluate(state)
  if initial['mode']=='native-fallback':
   page.wait_for_function("()=>{const s=document.querySelector('#layered-stage');return s.dataset.kitchenPresentation==='settled'&&s.staticEffectCoordinatorStats()?.regions.every(r=>r.members>0)&&document.querySelector('#arched-kitchen')?.bistroCompositeStats?.().members===20}",timeout=90000)
  final=page.evaluate(state);row['state']=final
  if final['mode']=='native-fallback':
   assert final['prepared']=='prepared-atlas' and len(final['visible'])==36,final
   if mode=='direct':
    assert final['kitchenSource']=='prepared-png-pack-early' and final['direct']==final['expected']==35 and final['progress']['earlyDirect']==35 and final['progress']['encoded']==0,final
    assert [(p['id'],p['kind']) for p in final['visible'] if p['kind']!='IMG']==[('right-ivy','CANVAS')],final
    assert final['deferred'] and final['deferred']['remaining']>0,final
   else:assert final['direct']==0 and final['kitchenSource']=='prepared-png-pack',final
  else:
   assert final['mode']=='active' and final['scene']['active'] and final['direct']==0 and final['packRequests']==0 and final['kitchenSource']=='retained-gpu-canvases',final
  captures[(shape,mode,cache)]=page.evaluate(capture)
  # Use actual pointer and trusted kitchen interactions, not state injection.
  stage=page.locator('#layered-stage');rect=stage.bounding_box();point=lambda x,y:(rect['x']+x*rect['width']/1344,rect['y']+y*rect['height']/756)
  page.mouse.move(*point(610,410));page.wait_for_function("()=>{const p=document.querySelector('#layered-player');return !p.hidden&&getComputedStyle(p).visibility==='visible'&&Number(getComputedStyle(p).opacity)>0}")
  if final['mode']=='native-fallback':
   pan=page.locator('[data-kitchen-part=hanging-pan-0]');rr=pan.bounding_box();page.mouse.click(rr['x']+rr['width']*.5,rr['y']+rr['height']*.67)
   page.wait_for_function("Math.abs(parseFloat(document.querySelector('[data-kitchen-part=hanging-pan-0]').style.rotate))>2",timeout=10000)
   anchor=stage.evaluate('s=>s.kitchenStoolSeat(0)');page.mouse.click(*point(anchor['x'],anchor['y']))
   expect(stage.locator('#layered-player')).to_have_attribute('data-seat','seated',timeout=15000)
   page.mouse.move(*point(720,580));expect(stage.locator('#layered-player')).not_to_have_attribute('data-seat','seated',timeout=15000)
   # Editor may restore retired parts lazily; prove a retired materializes.
   if mode=='direct':
    stage.evaluate("s=>s.classList.add('layout-editing')")
    page.wait_for_function("window.kitchenRig.deferredStats().remaining===0",timeout=20000)
    stage.evaluate("s=>s.classList.remove('layout-editing')")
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
   for mode in ('control','direct') if shape=='windows' else ('direct','control'):
    ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr);ctx.add_init_script('performance.setResourceTimingBufferSize(2000)');page=ctx.new_page()
    try:
     for cache in ('cold','warm'):run(page,shape,mode,cache)
    finally:ctx.close()
   for cache in ('cold','warm'):
    if (shape,'control',cache) not in captures or (shape,'direct',cache) not in captures:continue
    x,y=(captures[(shape,mode,cache)] for mode in ('control','direct'))
    assert set(x)==set(y)
    for id in x:
     a0,b0=png(x[id]),png(y[id]);assert a0.size==b0.size
     dd=ImageChops.difference(a0,b0);mean=sum(ImageStat.Stat(dd).mean)/4;alpha=dd.getchannel('A').getextrema()[1]
     equal=a0.tobytes()==b0.tobytes()
     result['pixelComparisons'].append({'shape':shape,'cache':cache,'id':id,'equal':equal,'mean':mean,'maxAlpha':alpha})
     assert equal or id=='right-ivy' and mean<.1 and alpha==0,(id,mean,alpha)
  b.close()
finally:
 (a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');server.shutdown();server.server_close()
assert len(result['samples'])==8 and all(r.get('valid') for r in result['samples']) and len(result['pixelComparisons'])==38*4,result
