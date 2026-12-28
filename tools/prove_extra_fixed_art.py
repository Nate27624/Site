"""Verify three extra contiguous immutable groups, original pixels and
real controls on hosted native fallback. Not physical Windows FPS."""
import argparse,json,math
from io import BytesIO
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from check_native_bistro_fidelity import GATE,diff
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='2835ab6afb74',info
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source'
extra={'loungeCabinet':3,'pondSoil':2,'mailBase':2}
def state(page):
 return page.evaluate("""()=>{const s=document.querySelector('#layered-stage');return {mode:s.dataset.sceneV2,scene:s.dataset.scenePainted,furniture:s.furnitureLoadStats(),atlas:s.staticEffectCoordinatorStats(),resource:performance.getEntriesByType('resource').filter(e=>/\\/static-body-atlas\\//.test(e.name)).map(e=>e.name),marks:Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,e.startTime]))}}""")
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome')
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   for mode in (['baseline','extra'] if shape=='windows' else ['extra','baseline']):
    page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script(GATE);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));row={'shape':shape,'mode':mode,'errors':errors,'restores':[]}
    try:
     page.goto(f'http://127.0.0.1:{server.server_port}/?{query}'+('&debug=extra-fixed-art' if mode=='extra' else ''),wait_until='domcontentloaded',timeout=120000)
     page.wait_for_function("()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-fallback'&&s.staticEffectCoordinatorStats()?.regions.every(r=>r.members>0)}",timeout=90000)
     s=state(page);row['ready']=s;regions=s['atlas']['regions'];stage=page.locator('#layered-stage')
     assert len(regions)==(8 if mode=='extra' else 5) and s['atlas']['sourceOwners']==(59 if mode=='extra' else 52),s
     assert len(set(s['resource']))==(6 if mode=='extra' else 5),s
     if mode=='extra':
      fixed=[r for r in regions if r['id'] in extra]
      assert all(r['members']==extra[r['id']] and r['presentedSurfaces']==1 and r['commands']==0 for r in fixed),fixed
      row['extraFirstBypassed']=sum(r['firstFixedSkipped'] for r in fixed)
      row['allFirstBypassed']=sum(r['firstFixedSkipped']+r['firstSplitSkipped'] for r in regions)
      r=stage.bounding_box();point=lambda x,y:(r['x']+r['width']*x/1344,r['y']+r['height']*y/756)
      page.mouse.click(*point(255,463));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='playing'",timeout=20000)
      page.mouse.move(*point(800,570));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='idle'",timeout=15000)
      before=stage.evaluate("s=>Number(s.dataset.pondFeeds||0)");page.mouse.click(*point(298,574));page.wait_for_function("n=>Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)===n",arg=before+1)
      stage.evaluate("s=>s.addEventListener('open-mailbox',()=>window.openedMailbox=true,{once:true})")
      page.mouse.click(*point(733,675));page.wait_for_function("window.openedMailbox===true",timeout=10000)
      page.keyboard.press('Escape');page.mouse.move(*point(800,560));page.wait_for_timeout(800)
      page.evaluate("document.getAnimations().forEach(a=>a.pause())")
      page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
      shot=lambda:Image.open(BytesIO(page.screenshot(scale='device',timeout=60000))).convert('RGB')
      for region in fixed:
       id=region['id'];box=page.locator('#offline-'+id+'-static-base').bounding_box();before=shot()
       stage.evaluate("(s,id)=>s[id+'StaticEffectsInspectNative']()",id)
       after=shot();crop=(max(0,int(box['x']*dpr)),max(0,int(box['y']*dpr)),min(before.width,math.ceil((box['x']+box['width'])*dpr)),min(before.height,math.ceil((box['y']+box['height'])*dpr)))
       v={'region':id,'full':diff(before,after),'close':diff(before.crop(crop),after.crop(crop))}
       row['restores'].append(v)
       assert v['full']['mean']<.25 and v['close']['mean']<3.5 and v['close']['fractionAbove10']<.15,v
      row['trustedWiiPondMail']=True
     assert not errors,errors;row['valid']=True
    except Exception as e:
     row.update(valid=False,error=str(e))
     try:row['failureState']=state(page)
     except Exception:pass
    finally:
     result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');print(shape,mode,row.get('valid'),row.get('restores'),str(row.get('error',''))[:1000],flush=True);page.close()
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==4 and all(r['valid'] for r in result['samples'])
