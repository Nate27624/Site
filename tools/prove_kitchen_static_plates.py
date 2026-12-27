"""Actual registered legacy kitchen plate proof, not physical laptop FPS."""
import argparse,json,math
from io import BytesIO
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright,expect
from check_native_bistro_fidelity import GATE,diff
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT,trusted_window,stats as frame_stats
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='690044cf7f79',info
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source'
ready="""()=>{const s=document.querySelector('#layered-stage');return s?.dataset.sceneV2==='native-fallback'&&s.dataset.scenePainted==='true'&&s.dataset.kitchenPresentationSource==='prepared-png-pack-early'&&s.staticEffectCoordinatorStats()?.regions.every(r=>r.members>0)&&document.querySelector('#arched-kitchen')?.bistroCompositeStats?.().members===20}"""
plate_ready="""()=>{const p=document.querySelector('#kitchen-sprites')?.staticPlateStats?.();return p?.groups.every(g=>g.active||g.failed)&&p.members>=7}"""
def state(page):
 return page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),k=document.querySelector('#kitchen-sprites');return {plates:k.staticPlateStats?.()??null,early:s.kitchenPresentationProgress,shape:s.getBoundingClientRect().toJSON(),layout:s.classList.contains('layout-editing'),mode:s.dataset.sceneV2}}""")
def hashes(page):
 return page.evaluate("""()=>{const r=window.kitchenRig,p=r.root.staticPlateStats();return p.groups.filter(g=>g.active).flatMap(g=>g.ids).map(id=>{
 const e=id==='legacy-backing'?r.base:r.byId.get(id).sprite,c=document.createElement('canvas');c.width=e.naturalWidth||e.width;c.height=e.naturalHeight||e.height;c.getContext('2d').drawImage(e,0,0);return [id,c.toDataURL(),e.style.visibility]})}""")
def sample(browser,shape,w,h,dpr,mode):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.add_init_script(GATE);page.add_init_script('('+INIT+')()');row={'shape':shape,'mode':mode,'errors':errors}
 try:
  page.goto(f'http://127.0.0.1:{server.server_port}/?{query}'+('&debug=kitchen-plates' if mode=='plates' else ''),wait_until='domcontentloaded',timeout=120000)
  page.wait_for_function(ready,timeout=90000)
  if mode=='plates':page.wait_for_function(plate_ready,timeout=30000)
  row['before']=state(page)
  stage=page.locator('#layered-stage');root=page.locator('#kitchen-sprites');rect=stage.bounding_box();point=lambda x,y:(rect['x']+rect['width']*x/1344,rect['y']+rect['height']*y/756)
  page.mouse.move(*point(610,410));page.wait_for_function("!document.querySelector('#layered-player').hidden")
  page.wait_for_timeout(600);m=trusted_window(page,3000);row['moving']=frame_stats(m['gaps'],m['elapsed']);row['trustedInput']={k:m[k] for k in ('issued','delivered','untrusted')};row['afterMovement']=state(page)
  if mode=='plates':
   assert row['before']['plates']['members']==row['afterMovement']['plates']['members'] and row['before']['plates']['sourceDraws']==row['afterMovement']['plates']['sourceDraws'],row
   pan=page.locator('[data-kitchen-part=hanging-pan-0]');rr=pan.bounding_box();page.mouse.click(rr['x']+rr['width']*.5,rr['y']+rr['height']*.67)
   page.wait_for_function("Math.abs(parseFloat(document.querySelector('[data-kitchen-part=hanging-pan-0]').style.rotate))>2",timeout=10000)
   anchor=stage.evaluate('s=>s.kitchenStoolSeat(0)');page.mouse.click(*point(anchor['x'],anchor['y']));expect(stage.locator('#layered-player')).to_have_attribute('data-seat','seated',timeout=15000)
   page.mouse.move(*point(800,580));expect(stage.locator('#layered-player')).not_to_have_attribute('data-seat','seated',timeout=15000)
   page.wait_for_timeout(150);row['afterInteractions']=state(page);assert row['afterInteractions']['plates']['members']>=7,row
   page.evaluate("document.getAnimations().forEach(a=>a.pause())")
   page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
   pixels=hashes(page);assert len(pixels)>=7 and all(x[2]=='hidden' for x in pixels)
   box=root.bounding_box()
   shot=lambda name:Image.open(BytesIO(page.screenshot(path=str(a.out/f'{shape}-{name}.png'),scale='device',timeout=60000))).convert('RGB')
   x=shot('plates');root.evaluate('r=>r.inspectKitchenNativePlates()');page.wait_for_timeout(100);y=shot('native')
   after=page.evaluate("""ids=>{const r=window.kitchenRig;return ids.map(id=>{const e=id==='legacy-backing'?r.base:r.byId.get(id).sprite,c=document.createElement('canvas');c.width=e.naturalWidth||e.width;c.height=e.naturalHeight||e.height;c.getContext('2d').drawImage(e,0,0);return [id,c.toDataURL(),e.style.visibility]})}""",[v[0] for v in pixels])
   assert [x[:2] for x in pixels]==[x[:2] for x in after] and all(x[2]!='hidden' for x in after)
   crop=(max(0,math.floor(box['x']*dpr)),max(0,math.floor(box['y']*dpr)),min(x.width,math.ceil((box['x']+box['width'])*dpr)),min(x.height,math.ceil((box['y']+box['height'])*dpr)))
   row.update(full=diff(x,y),close=diff(x.crop(crop),y.crop(crop)),exactSourcePixels=len(after),trustedPan=True,trustedStool=True,restored=state(page))
   assert row['restored']['plates']['members']==0 and row['full']['mean']<.25 and row['close']['mean']<3.5 and row['close']['fractionAbove10']<.15,row
  assert not errors,errors;row['valid']=True
 except Exception as e:
  row.update(valid=False,error=str(e))
  try:row['failureState']=state(page)
  except Exception:pass
 finally:
  result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');print(shape,mode,row.get('moving'),row.get('full'),row.get('close'),'plates',row.get('before',{}).get('plates'),'error',str(row.get('error',''))[:1800],flush=True);page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');result['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo').get('gpu',{})
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   for mode in (['native','plates'] if shape=='windows' else ['plates','native']):sample(b,shape,w,h,dpr,mode)
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==4 and all(r['valid'] for r in result['samples']),[(r['shape'],r['mode'],r['valid']) for r in result['samples']]
