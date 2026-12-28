"""Compare bounded raster densities in the exact same GPU scene and frozen artwork."""
import argparse,io,json
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from check_native_bistro_fidelity import GATE
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT,trusted_window,stats as frame_stats
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--accelerated',action='store_true');a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='2792315b24a0',info
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'softwareGpuLab':not a.accelerated,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&debug=1'
def state(page):
 return page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),c=document.querySelector('#realm-v2-scene');return {scene:s.sceneV2Stats(),mode:s.dataset.sceneV2,sameCanvas:c===window.initialCanvas,visible:!c.hidden}}""")
def diff(x,y):
 assert x.size==y.size
 d=ImageChops.difference(x,y);peak=ImageChops.lighter(ImageChops.lighter(d.getchannel('R'),d.getchannel('G')),d.getchannel('B'));return {'mean':sum(ImageStat.Stat(d).mean)/3,'fractionAbove10':sum(peak.histogram()[11:])/(x.width*x.height),'max':peak.getextrema()[1]}
def run(browser,shape,w,h,dpr):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.add_init_script(GATE);page.add_init_script('('+INIT+')()')
 row={'shape':shape,'errors':errors,'benchmarks':[],'visual':[]}
 try:
  batch='scene-v2-sharp-gpu-resize'+('' if a.accelerated else '-lab')
  page.goto(f'http://127.0.0.1:{server.server_port}/?{query}&batch={batch}',wait_until='domcontentloaded',timeout=120000)
  stage=page.locator('#layered-stage')
  page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='active'",timeout=90000)
  page.evaluate("window.initialCanvas=document.querySelector('#realm-v2-scene')")
  row['initial']=state(page)
  def density(cap):
   old=state(page)['scene'];assert page.evaluate("d=>document.querySelector('#layered-stage').sceneV2RasterProof(d)",cap)
   cur=state(page);assert cur['sameCanvas'] and cur['visible'] and cur['mode']=='active' and cur['scene']['graphPrepares']==row['initial']['scene']['graphPrepares'] and cur['scene']['atlasMembers']==row['initial']['scene']['atlasMembers'],cur
   effective=min(dpr,cap or dpr,(2500000/(w*h))**.5,3072/w,3072/h)
   assert cur['scene']['internalWidth']==int(w*effective) and cur['scene']['internalHeight']==int(h*effective),cur
   return cur
  # Render only the current authored pose at another output density. Native
  # overlays, pointer, CSS placement, and source texture pixels stay fixed.
  page.evaluate("document.getAnimations().forEach(a=>a.pause())")
  page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
  def capture():
   page.wait_for_timeout(150);return Image.open(io.BytesIO(page.screenshot(scale='device',timeout=60000))).convert('RGB')
  density(None);baseline=capture()
  # Preserve a reviewable artwork crop, not multi-megabyte duplicated scenes.
  b=stage.bounding_box();box=tuple(map(round,[(b['x']+b['width']*.64)*dpr,(b['y']+b['height']*.32)*dpr,(b['x']+b['width']*.90)*dpr,(b['y']+b['height']*.58)*dpr]))
  box=(max(0,box[0]),max(0,box[1]),min(baseline.width,box[2]),min(baseline.height,box[3]))
  baseline.crop(box).save(a.out/f'{shape}-sharp.png')
  for cap in [1.25,1.0,None]:
   cur=density(cap);x=capture();x.crop(box).save(a.out/f'{shape}-{cap}.png')
   sample={'cap':cap,'full':diff(baseline,x),'study':diff(baseline.crop(box),x.crop(box)),'pixels':cur['scene']['internalWidth']*cur['scene']['internalHeight']};row['visual'].append(sample)
  # Strict restoration proves the diagnostic did not change source art.
  assert row['visual'][-1]['full']['mean']<=.01 and row['visual'][-1]['full']['fractionAbove10']<=.0001,row['visual']
  page.evaluate("window.freezeAuthoredFrame=false;document.getAnimations().forEach(a=>a.play())")
  rect=stage.bounding_box();page.mouse.move(rect['x']+rect['width']*.5,rect['y']+rect['height']*.5);page.wait_for_function("!document.querySelector('#layered-player').hidden")
  order=[None,1.25,1.,1.,1.25,None] if shape=='windows' else [1.,1.25,None,None,1.25,1.]
  for cap in order:
   prior=density(cap);page.wait_for_timeout(300)
   m=trusted_window(page,4500);cur=state(page);sc=cur['scene'];old=prior['scene']
   row['benchmarks'].append({'cap':cap,'fps':frame_stats(m['gaps'],m['elapsed']),'pixels':sc['internalWidth']*sc['internalHeight'],'worldFrames':sc['frames']-old['frames'],'uploads':sc['uploads']-old['uploads'],'uploadPixels':sc['uploadPixels']-old['uploadPixels'],'sameCanvas':cur['sameCanvas']})
  assert all(r['sameCanvas'] for r in row['benchmarks']) and not errors,errors
  row['valid']=True
 except Exception as e:
  row.update(valid=False,error=str(e))
  try:row['failureState']=state(page)
  except Exception:pass
 finally:
  result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');print(shape,row['visual'],[(m['cap'],m['fps']['fps'],m['fps']['sample_ok']) for m in row['benchmarks']],str(row.get('error',''))[:1000],flush=True);page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');result['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo').get('gpu',{})
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:run(b,shape,w,h,dpr)
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==2 and all(s['valid'] for s in result['samples']),[(s['shape'],s['valid']) for s in result['samples']]
