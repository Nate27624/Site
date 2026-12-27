"""Actual browser matched native and lossless prebuilt foundation pixels,
plus source startup paint timing. Same artifact in both arms."""
import argparse,base64,hashlib,json,math
from pathlib import Path
from io import BytesIO
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from check_native_bistro_fidelity import GATE,QUERY,diff
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='d0689327ddf5',info
server=server_for(a.root.resolve());samples=[]
SOURCE="""()=>{const s=document.querySelector('#layered-stage'),c=document.querySelector('#layered-kitchen-foundation');return {png:c.toDataURL('image/png'),rect:c.getBoundingClientRect().toJSON(),ready:s.kitchenFoundationReady(),source:s.dataset.kitchenFoundationSource,marks:Object.fromEntries(performance.getEntriesByType('mark').map(m=>[m.name,m.startTime]))}}"""
def get(page):
 s=page.evaluate(SOURCE);raw=base64.b64decode(s.pop('png').split(',')[1]);im=Image.open(BytesIO(raw)).convert('RGBA')
 s['pngSHA']=hashlib.sha256(raw).hexdigest();s['pixelSHA']=hashlib.sha256(im.tobytes()).hexdigest();return s,im
def run(page,shape,mode,cache,dpr):
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 row={'shape':shape,'mode':mode,'cache':cache,'errors':errors}
 try:
  page.goto(f'http://127.0.0.1:{server.server_port}/?{QUERY}'+('&measure=static-foundation-image' if mode=='prepared' else ''),wait_until='domcontentloaded',timeout=120000)
  page.wait_for_function("()=>{const s=document.querySelector('#layered-stage');return s.dataset.scenePainted==='true'&&s.dataset.kitchenPresentation==='settled'&&s.kitchenFoundationReady()}",timeout=90000)
  first,source=get(page);row['state']=first
  assert first['source']==mode and first['ready'],first
  if mode=='native':assert first['pixelSHA']=='6d19af16fdaa5adc05720232ef87cebbfbf03dfc01887b26bb0dac773c9b86e5',first
  marks=first['marks'];row['sourcePaintMs']=marks['realm-kitchen-foundation-ready']-marks['realm-kitchen-foundation-start']
  pan=page.locator('[data-kitchen-part=hanging-pan-0]');r=pan.bounding_box();page.mouse.click(r['x']+r['width']*.5,r['y']+r['height']*.67)
  page.wait_for_function("Math.abs(parseFloat(document.querySelector('[data-kitchen-part=hanging-pan-0]').style.rotate))>2",timeout=10000)
  now,_=get(page);assert now['pixelSHA']==first['pixelSHA']
  if mode=='prepared':
   page.evaluate("document.getAnimations().forEach(a=>a.pause())")
   page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
   shot=lambda:Image.open(BytesIO(page.screenshot(scale='device',timeout=30000))).convert('RGB')
   x=shot()
   page.evaluate("document.querySelector('#layered-stage').kitchenFoundationInspectNative()")
   second,native=get(page);y=shot()
   assert second['source']=='native',second
   delta=ImageChops.difference(source,native)
   row['sourceDiff']={'equal':source.tobytes()==native.tobytes(),'mean':sum(ImageStat.Stat(delta).mean)/4,'extrema':delta.getextrema()}
   source.save(a.out/f'{shape}-{cache}-prepared-source.png');native.save(a.out/f'{shape}-{cache}-native-source.png')
   row['full']=diff(x,y);assert row['full']['mean']<.05 and row['sourceDiff']['equal'],row
   x.save(a.out/f'{shape}-{cache}-prepared.png');y.save(a.out/f'{shape}-{cache}-native.png')
   page.evaluate("window.freezeAuthoredFrame=false;document.getAnimations().forEach(a=>a.play())")
  assert not errors,errors;row['valid']=True
 except Exception as e:
  row.update(valid=False,error=str(e))
  try:row['failureStage']=page.evaluate("()=>({...document.querySelector('#layered-stage')?.dataset})")
  except Exception:pass
 finally:
  samples.append(row);(a.out/'results.json').write_text(json.dumps({'artifact':info,'samples':samples,'physicalDeviceVerified':False},indent=2)+'\n');print(shape,mode,cache,row.get('valid'),row.get('sourcePaintMs'),row.get('error'),flush=True)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome')
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   for mode in ('native','prepared') if shape=='windows' else ('prepared','native'):
    ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr);ctx.add_init_script(GATE);page=ctx.new_page()
    try:
     for cache in ('cold','warm'):run(page,shape,mode,cache,dpr)
    finally:ctx.close()
  b.close()
finally:server.shutdown();server.server_close()
assert len(samples)==8 and all(r.get('valid') for r in samples),samples
