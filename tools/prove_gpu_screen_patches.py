"""Exercise actual three-monitor crop render, same-pose source oracle and device-independent upload counters."""
import argparse,json
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from check_native_bistro_fidelity import GATE
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT,trusted_window,stats as frame_stats
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--accelerated',action='store_true');a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='210eee83c603',info
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'softwareGpuLab':not a.accelerated,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&debug=1'
def state(page):
 return page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),m=document.querySelector('#layered-desk-monitor-ink');return {scene:s.sceneV2Stats(),mode:s.dataset.sceneV2,monitor:m.monitorPatchStats?.()??null,activity:m.dataset.deskActivity,hidden:m.hidden}}""")
def diff(a,b):
 d=ImageChops.difference(a,b);peak=ImageChops.lighter(ImageChops.lighter(d.getchannel('R'),d.getchannel('G')),d.getchannel('B'));return {'mean':sum(ImageStat.Stat(d).mean)/3,'fractionAbove10':sum(peak.histogram()[11:])/(a.width*a.height),'max':peak.getextrema()[1]}
def run(browser,shape,w,h,dpr,mode):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.add_init_script(GATE);page.add_init_script('('+INIT+')()')
 row={'shape':shape,'mode':mode,'errors':errors,'proofs':[]}
 try:
  batch=('scene-v2-sharp-gpu-screen-patches' if mode=='patches' else 'scene-v2-sharp-gpu-composite')+('' if a.accelerated else '-lab')
  page.goto(f'http://127.0.0.1:{server.server_port}/?{query}&batch={batch}',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='active'",timeout=90000)
  stage=page.locator('#layered-stage');display=page.locator('#layered-desk-monitor-ink')
  page.wait_for_function("!document.querySelector('#layered-desk-monitor-ink')?.hidden")
  row['ready']=state(page)
  def point(x,y):
   r=stage.bounding_box();return r['x']+r['width']*x/1344,r['y']+r['height']*y/756
  def proof(label):
   if mode=='patches':
    data=display.evaluate('c=>c.monitorPatchProof()')
    row['proofs'].append({'pose':label,**data})
  page.mouse.move(*point(610,410));page.wait_for_function("!document.querySelector('#layered-player').hidden")
  proof('idle')
  m=trusted_window(page,4500);row['moving']=frame_stats(m['gaps'],m['elapsed']);row['afterMovement']=state(page)
  proof('after-moving')
  for x,y in [(1017,361),(944,360),(990,324)]:
   page.mouse.click(*point(x,y));page.wait_for_function("document.querySelector('#layered-desk-monitor-ink').dataset.deskActivity==='typing'",timeout=10000)
   proof(f'typing-{x}')
   page.wait_for_function("document.querySelector('#layered-desk-monitor-ink').dataset.deskActivity==='idle'",timeout=10000)
  if mode=='patches':
   monitor=row['afterMovement']['monitor'];assert monitor['active'] and monitor['patchPaints']>8 and monitor['nativePaints']<=row['ready']['monitor']['nativePaints']+1 and monitor['pixels']==21979,monitor
   assert all(v['mean']<=.03 and v['max']<=4 and v['alpha']<=4 for v in row['proofs']),row['proofs']
  page.evaluate("document.getAnimations().forEach(a=>a.pause())")
  page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
  clip=display.bounding_box()
  def grab(kind):
   path=a.out/f'{shape}-{mode}-{kind}.png';page.screenshot(path=str(path),clip=clip,scale='device',timeout=30000);return Image.open(path).convert('RGB')
  x=grab('gpu')
  page.evaluate("document.querySelector('#realm-v2-scene').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
  page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='native-fallback'",timeout=15000)
  assert stage.locator('[data-scene-v2-source]').count()==0 and page.locator('#realm-v2-scene').count()==0
  page.wait_for_timeout(150);row['nativeDiff']=diff(x,grab('native'))
  if mode=='patches':
   st=state(page)['monitor'];assert not st['active'] and st['nativePaints']>row['ready']['monitor']['nativePaints'],st
   assert display.evaluate("""c=>{const g=c.getContext('2d'),a=(x,y)=>g.getImageData(Math.floor(x*c.width/771),Math.floor(y*c.height/287),1,1).data[3];return a(104,160)>200&&a(345,55)>200&&a(590,95)>200&&a(77,166)===0&&a(550,90)===0&&a(605,187)===0}""")
  page.evaluate("window.freezeAuthoredFrame=false")
  page.locator('#layered-monitor-motion').evaluate("(e)=>{e.checked=false;e.dispatchEvent(new Event('input'))}")
  page.wait_for_function("document.querySelector('#layered-desk-monitor-ink').hidden")
  assert not errors,errors;row['valid']=True
 except Exception as e:
  row.update(valid=False,error=str(e))
  try:row['failureState']=state(page)
  except Exception:pass
 finally:
  result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');print(shape,mode,row.get('moving'),row.get('afterMovement',{}).get('monitor'),row['proofs'],row.get('nativeDiff'),str(row.get('error',''))[:800],flush=True);page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');result['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo').get('gpu',{})
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   for mode in (['original','patches'] if shape=='windows' else ['patches','original']):run(b,shape,w,h,dpr,mode)
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==4 and all(s['valid'] for s in result['samples']),[(s['shape'],s['mode'],s['valid']) for s in result['samples']]
for shape in ('windows','compact'):
 old=next(s['nativeDiff'] for s in result['samples'] if s['shape']==shape and s['mode']=='original');new=next(s['nativeDiff'] for s in result['samples'] if s['shape']==shape and s['mode']=='patches');assert new['mean']<=old['mean']+.15 and new['fractionAbove10']<=old['fractionAbove10']+.002,(shape,old,new)
