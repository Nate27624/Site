"""Exercise the live static cache and original renderer under matched real input.
Hosted browser diagnostics only, never physical device verification."""
import argparse,json,statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT,trusted_window
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--accelerated',action='store_true');p.add_argument('--local',action='store_true');p.add_argument('--compact-only',action='store_true');p.add_argument('--paired-only',action='store_true');a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root)
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&debug=1'
def run(browser,shape,w,h,dpr,live):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script('('+INIT+')()');errors=[];page.on('pageerror',lambda e:errors.append(str(e)));row={'shape':shape,'live':live,'errors':errors}
 try:
  batch=('scene-v2-sharp-gpu-static-world' if live else 'scene-v2-sharp-gpu-fixed-world-control')+('' if a.accelerated else '-lab')
  page.goto(f'http://127.0.0.1:{server.server_port}/?{query}&batch={batch}',wait_until='domcontentloaded',timeout=120000)
  stage=page.locator('#layered-stage');page.wait_for_function("(()=>{const s=document.querySelector('#layered-stage');return s?.dataset.sceneV2==='active'||!!s?.sceneV2Stats?.().failure})()",timeout=90000)
  assert stage.evaluate("s=>s.dataset.sceneV2==='active'"),stage.evaluate("s=>s.sceneV2Stats()")
  def point(x,y):
   r=stage.bounding_box();return r['x']+r['width']*x/1344,r['y']+r['height']*y/756
  def stats():return stage.evaluate('s=>s.sceneV2Stats()')
  def active():
   page.wait_for_function("(()=>{const c=document.querySelector('#layered-stage')?.sceneV2Stats?.().retained?.liveStaticWorld;return c?.active||c?.disabled})()",timeout=90000)
   c=stats()['retained']['liveStaticWorld'];assert c['active'],c
  def proof(label):
   active()
   f=stage.evaluate('s=>s.sceneV2LiveStaticWorldProof()')
   row[label]=f
   assert f and f['mean']<=.10 and f['fractionAbove10']<=.0005 and f['alpha']<=3,f
  def timed(label,ms):
   before=stats();t=trusted_window(page,ms);after=stats()
   gaps=sorted(t['gaps']);row[label]={'fps':len(gaps)*1000/t['elapsed'],'p95':gaps[max(0,int(len(gaps)*.95)-1)] if gaps else None,'max':max(gaps,default=None),'long':len(t['long']),'delivered':t['delivered'],'before':before,'after':after}
  page.mouse.move(*point(610,410));page.wait_for_function("!document.querySelector('#layered-player').hidden")
  row['startup']=stats()
  timed('initial',7000)
  if live:
   proof('firstProof')
   # Same graph, source atlas, browser context, resolution and route.
   # Native draw path stays fully up to date but is not duplicated when
   # cached. ABBA reduces host-load bias; each window verifies renderer.
   row['paired']=[]
   for i,bypass in enumerate([True,False,False,True]):
    expected=bypass
    assert stage.evaluate('(s,b)=>s.sceneV2SetLiveStaticWorldBypass(b)',bypass)==expected
    page.wait_for_timeout(500)
    label='paired'+str(i)
    timed(label,5000)
    sample=row.pop(label);before=sample['before']['retained'];after=sample['after']['retained']
    bs=before['liveStaticWorld'];end=after['liveStaticWorld']
    sample.update(bypass=bypass,cachedFrames=end['cacheFrames']-bs['cacheFrames'],originalFrames=end['originalFrames']-bs['originalFrames'],skippedOriginalUpdates=after['skippedOriginalUpdates']-before['skippedOriginalUpdates'])
    assert end['active'] and end['deopts']==bs['deopts'],sample
    assert (sample['cachedFrames']==0 and sample['originalFrames']>0) if bypass else (sample['cachedFrames']>0 and sample['originalFrames']==0 and sample['skippedOriginalUpdates']==sample['cachedFrames']),sample
    row['paired'].append(sample)
   assert stage.evaluate('s=>s.sceneV2SetLiveStaticWorldBypass(false)') is False
   proof('pairedProof')
  ivy=page.locator('#arched-kitchen [data-kitchen-part=gateway-ivy]')
  ivyStart=stage.evaluate("s=>s.sceneV2UploadsForLabel('gateway-ivy')")
  ivyPixels=ivy.evaluate('c=>c.toDataURL()')
  timed('moving',5000)
  ivyEnd=stage.evaluate("s=>s.sceneV2UploadsForLabel('gateway-ivy')")
  row['ivyUploads']={k:ivyEnd[k]-ivyStart[k] for k in ivyEnd}
  assert row['ivyUploads']['count']==0 and ivy.evaluate('c=>c.toDataURL()')==ivyPixels,row['ivyUploads']
  if live:proof('movingProof')
  n=stage.evaluate("s=>Number(s.dataset.pondFeeds||0)");page.mouse.click(*point(298,574));page.wait_for_function("n=>Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)===n",arg=n+1)
  page.mouse.click(*point(255,463));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='playing'",timeout=25000)
  page.mouse.move(*point(800,570));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='idle'",timeout=20000)
  trigger=page.locator('#daily-deep-dive').locator('.trigger').bounding_box()
  page.mouse.move(trigger['x']+trigger['width']/2,trigger['y']+trigger['height']/2)
  page.wait_for_function("document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",timeout=20000)
  page.mouse.move(*point(1020,540));page.wait_for_function("!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",timeout=20000)
  stage.evaluate("s=>s.addEventListener('open-mailbox',()=>window.openedMailbox=true,{once:true})")
  page.mouse.click(*point(733,675));page.wait_for_function("window.openedMailbox===true",timeout=10000);page.keyboard.press('Escape')
  if live:proof('interactionProof')
  page.set_viewport_size({'width':w-100,'height':h-50});page.wait_for_timeout(1500)
  if live:proof('resizeProof')
  timed('afterResize',3000)
  row['end']=stats()
  if live:assert row['end']['retained']['liveStaticWorld']['activations']>=2
  if live:
   loss=stage.evaluate("s=>{const c=s.querySelector('#realm-v2-scene');const gl=c?.getContext('webgl2');const ext=gl?.getExtension('WEBGL_lose_context');if(!ext)return false;ext.loseContext();return true;}")
   row['contextLossInjected']=loss
   if loss:
    page.wait_for_function("document.querySelector('#layered-stage').dataset.sceneV2==='native-fallback'",timeout=10000)
    row['nativeRestored']=page.evaluate("!document.querySelector('#layered-player').hidden")
    assert row['nativeRestored']
    row['ivyNativeRestored']=ivy.evaluate('c=>c.toDataURL()')==ivyPixels
    assert row['ivyNativeRestored']
  row['valid']=not errors
 except Exception as e:
  row.update(valid=False,error=str(e))
  try:row['failureState']=page.evaluate("document.querySelector('#layered-stage')?.sceneV2Stats()")
  except Exception:pass
 finally:
  result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n')
  print(shape,live,row['valid'],str(row.get('error',''))[:1000],flush=True)
  for k in ['initial','moving','afterResize']:
   d=row.get(k)
   if d:print(k,d['fps'],d['p95'],d['max'],d['after']['retained'].get('liveStaticWorld'),flush=True)
  print({k:v for k,v in row.items() if k.endswith('Proof')},flush=True);page.close()
 return row
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path='/usr/bin/chromium' if a.local else None,channel=None if a.local else 'chrome',args=[] if a.accelerated else ['--enable-unsafe-swiftshader'])
  shapes=[('compact',1280,720,2)] if a.compact_only else [('compact',1280,720,2),('windows',1536,791,2.5)]
  for shape,w,h,dpr in shapes:
   for live in ([True] if a.paired_only else [False,True]):
    first=run(b,shape,w,h,dpr,live)
    state=first.get('failureState') or {}
    if not first['valid'] and state.get('failure') and not state.get('backend'):
     print('Retry actual browser context startup once; preserving first visit result',flush=True)
     run(b,shape,w,h,dpr,live)
  b.close()
finally:server.shutdown();server.server_close()
assert all(any(s['valid'] for s in result['samples'] if (s['shape'],s['live'])==key) for key in {(s['shape'],s['live']) for s in result['samples']}),[(s['shape'],s['live'],s['valid']) for s in result['samples']]
