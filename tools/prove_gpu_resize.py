"""Exercise real viewport/DPR resize and native fallback on the shared sharp GPU renderer."""
import argparse,json,time
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright,expect
from check_native_bistro_fidelity import GATE
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--accelerated',action='store_true');a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='ea77f5e01d5c',info
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'softwareGpuLab':not a.accelerated,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source'
def state(page):
 return page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),c=document.querySelector('#realm-v2-scene');return {scene:s.sceneV2Stats(),mode:s.dataset.sceneV2,css:[innerWidth,innerHeight,devicePixelRatio],buffer:c?[c.width,c.height]:null,sameCanvas:c===window.initialCanvas,visible:!!c&&!c.hidden,rect:c?.getBoundingClientRect().toJSON(),native:s.querySelectorAll('[data-scene-v2-source]').length,observed:window.resizeObservations??[]}}""")
def capture(page,name):
 path=a.out/(name+'.png');page.screenshot(path=str(path),scale='device',timeout=60000);return Image.open(path).convert('RGB')
def diff(x,y):
 assert x.size==y.size
 d=ImageChops.difference(x,y);peak=ImageChops.lighter(ImageChops.lighter(d.getchannel('R'),d.getchannel('G')),d.getchannel('B'));return {'mean':sum(ImageStat.Stat(d).mean)/3,'fractionAbove10':sum(peak.histogram()[11:])/(x.width*x.height),'max':peak.getextrema()[1],'size':x.size}
def run(browser,shape,w,h,dpr,mode):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='reduce');errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.add_init_script(GATE)
 row={'shape':shape,'mode':mode,'errors':errors,'resizes':[]}
 try:
  batch=('scene-v2-sharp-gpu-resize' if mode=='reuse' else 'scene-v2-sharp-gpu-composite')+('' if a.accelerated else '-lab')
  page.goto(f'http://127.0.0.1:{server.server_port}/?{query}&batch={batch}',wait_until='domcontentloaded',timeout=120000)
  stage=page.locator('#layered-stage')
  page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='active'",timeout=90000)
  page.evaluate("""()=>{window.initialCanvas=document.querySelector('#realm-v2-scene');window.resizeObservations=[];let last='';const sample=()=>{const s=document.querySelector('#layered-stage'),c=document.querySelector('#realm-v2-scene'),now=[s.dataset.sceneV2,c===window.initialCanvas,!!c&&!c.hidden,c?.width,c?.height,innerWidth,innerHeight,devicePixelRatio];const key=JSON.stringify(now);if(key!==last){last=key;window.resizeObservations.push({at:performance.now(),state:now})}requestAnimationFrame(sample)};requestAnimationFrame(sample)}""")
  row['initial']=state(page)
  def point(x,y):
   r=stage.bounding_box();return r['x']+r['width']*x/1344,r['y']+r['height']*y/756
  cdp=page.context.new_cdp_session(page)
  def metrics(nw,nh,nd):
   old=state(page);t=time.monotonic()
   density=min(max(1,nd),(2500000/(nw*nh))**.5,3072/nw,3072/nh)
   expected=[int(nw*density),int(nh*density)]
   cdp.send('Emulation.setDeviceMetricsOverride',{'width':nw,'height':nh,'deviceScaleFactor':nd,'mobile':False})
   page.wait_for_function("""([w,h,d,prior,reuse,expected])=>{const s=document.querySelector('#layered-stage'),v=s?.sceneV2Stats?.(),c=document.querySelector('#realm-v2-scene');if(innerWidth!==w||innerHeight!==h||Math.abs(devicePixelRatio-d)>.01||s?.dataset.sceneV2!=='active'||!c||c.hidden||c.width!==expected[0]||c.height!==expected[1])return false;return reuse?v.graphResizes>prior.graphResizes&&v.frames>prior.frames:v.graphPrepares>prior.graphPrepares}""",arg=[nw,nh,nd,old['scene'],mode=='reuse',expected],timeout=90000)
   # Replayed source geometry must correspond to the new drawing buffer.
   page.wait_for_timeout(100)
   cur=state(page);cur['elapsedMs']=(time.monotonic()-t)*1000
   assert cur['buffer']==[cur['scene']['internalWidth'],cur['scene']['internalHeight']],cur
   assert cur['buffer']==expected,cur
   assert abs(cur['rect']['width']-nw)<1 and abs(cur['rect']['height']-nh)<1 and abs(cur['rect']['x'])<1 and abs(cur['rect']['y'])<1,cur
   if mode=='reuse':
    assert cur['sameCanvas'] and cur['scene']['graphPrepares']==row['initial']['scene']['graphPrepares'] and cur['scene']['atlasMembers']==row['initial']['scene']['atlasMembers'],cur
    assert cur['scene']['retained']['rasterResizes']>=1 and cur['scene']['prime']==row['initial']['scene']['prime'],cur
   row['resizes'].append(cur)
  # Change density alone (a frequent zoom situation), then viewport, then recover.
  if mode=='reuse':metrics(w,h,1.0)
  else:metrics(w-32,h-16,1.0)
  metrics(w-96,h+32,1.5);metrics(w,h,dpr)
  page.mouse.move(*point(610,410));page.wait_for_function("!document.querySelector('#layered-player').hidden")
  host=page.locator('#daily-deep-dive');t=host.locator('.trigger').bounding_box();page.mouse.move(t['x']+t['width']/2,t['y']+t['height']/2);expect(host.locator('dialog')).to_be_visible(timeout=15000)
  page.mouse.move(*point(1020,550));expect(host.locator('dialog')).to_be_hidden(timeout=15000)
  n=stage.evaluate("s=>Number(s.dataset.pondFeeds||0)");page.mouse.click(*point(298,574));page.wait_for_function("n=>Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)===n",arg=n+1)
  page.mouse.click(*point(255,463));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='playing'",timeout=25000)
  page.mouse.move(*point(800,570));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='idle'",timeout=20000)
  page.evaluate("document.getAnimations().forEach(a=>a.pause())")
  page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
  row['final']=state(page)
  if mode=='reuse':
   assert row['final']['sameCanvas'] and all(o['state'][0]=='active' and o['state'][1] and o['state'][2] for o in row['final']['observed']),row['final']
  x=capture(page,f'{shape}-{mode}-gpu')
  page.evaluate("document.querySelector('#realm-v2-scene').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
  page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='native-fallback'",timeout=15000)
  assert stage.locator('[data-scene-v2-source]').count()==0 and page.locator('#realm-v2-scene').count()==0
  page.wait_for_timeout(150);y=capture(page,f'{shape}-{mode}-native');row['samePoseNative']=diff(x,y)
  page.evaluate("window.freezeAuthoredFrame=false")
  page.mouse.move(*point(600,420));page.wait_for_function("!document.querySelector('#layered-player').hidden")
  assert not errors,errors;row['valid']=True
 except Exception as e:
  row.update(valid=False,error=str(e))
  try:row['failureState']=state(page)
  except Exception:pass
 finally:
  result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');print(shape,mode,[(x['buffer'],round(x['elapsedMs']),x['scene']['graphPrepares']) for x in row['resizes']],row.get('samePoseNative'),str(row.get('error',''))[:800],flush=True);page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');result['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo').get('gpu',{})
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   for mode in (['original','reuse'] if shape=='windows' else ['reuse','original']):run(b,shape,w,h,dpr,mode)
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==4 and all(s['valid'] for s in result['samples']),[(s['shape'],s['mode'],s['valid']) for s in result['samples']]
for shape in ('windows','compact'):
 old=next(s['samePoseNative'] for s in result['samples'] if s['shape']==shape and s['mode']=='original');new=next(s['samePoseNative'] for s in result['samples'] if s['shape']==shape and s['mode']=='reuse');assert new['mean']<=old['mean']+.15 and new['fractionAbove10']<=old['fractionAbove10']+.002,(shape,old,new)
