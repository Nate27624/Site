"""Intentional native static route versus actual native fallback, same artwork and interaction tests."""
import argparse,io,json
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright,expect
from check_native_bistro_fidelity import GATE,diff
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT,trusted_window,stats as frame_stats,startup_check
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--accelerated',action='store_true');p.add_argument('--gpu-lab',action='store_true');p.add_argument('--plate-cap',action='store_true');a=p.parse_args();gpu=a.accelerated or a.gpu_lab;a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert not gpu,'Native-route comparison runs without selecting a GPU'
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'acceleratedHost':a.accelerated,'gpuLab':a.gpu_lab,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&debug=1'
def state(page):
 return page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),k=document.querySelector('#kitchen-sprites'),m=document.querySelector('#layered-desk-monitor-ink'),bases=[...s.querySelectorAll('canvas[id^=offline-][id$=static-base]')];return {basePixels:bases.reduce((n,c)=>n+c.width*c.height,0),baseSizes:bases.map(c=>[c.id,c.width,c.height]),mode:s.dataset.sceneV2,scene:s.sceneV2Stats(),furniture:s.furnitureLoadStats(),atlas:s.staticEffectCoordinatorStats?.(),plates:k?.staticPlateStats?.()??null,early:s.kitchenPresentationProgress,monitor:m?.monitorPatchStats?.()??null,resources:performance.getEntriesByType('resource').filter(e=>/static-body-atlas|kitchen-present.pack/.test(e.name)).map(e=>e.name),marks:Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,e.startTime]))}}""")
def run(browser,shape,w,h,dpr,mode):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script(GATE);page.add_init_script('('+INIT+')()');errors=[];console=[];failed=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda e:console.append(e.text) if e.type=='error' else None);page.on('requestfailed',lambda r:failed.append({'url':r.url,'failure':r.failure}));row={'shape':shape,'mode':mode,'errors':errors,'consoleErrors':console,'failedRequests':failed}
 try:
  # Count all WebGL requests; prohibit them only for the control so a
  # hardware-capable runner still tests the same terminal fallback route.
  page.add_init_script("(()=>{window.realmGlAttempts=0;const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...args){if(kind==='webgl2'||kind==='webgl'){window.realmGlAttempts++;if("+str(mode=='original' and not a.plate_cap).lower()+")return null;}return original.call(this,kind,...args);}})()")
  batch=('scene-v2-static-native-capped' if mode=='candidate' else 'scene-v2-static-native') if a.plate_cap else ('scene-v2-static-native' if mode=='candidate' else 'scene-v2-sharp-gpu-static-balanced')
  page.goto(f'http://127.0.0.1:{server.server_port}/?{query}&batch={batch}',wait_until='domcontentloaded',timeout=120000)
  stage=page.locator('#layered-stage')
  if gpu:
   page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='active'",timeout=90000)
  else:
   page.wait_for_function("()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&['native-static','native-fallback'].includes(s.dataset.sceneV2)&&s.staticEffectCoordinatorStats()?.regions.every(r=>r.members>0)&&s.kitchenPresentationProgress?.earlyDirect===35}",timeout=90000)

  row['ready']=state(page);row['startup']=startup_check(page)
  row['glAttemptsAtReady']=page.evaluate('window.realmGlAttempts')
  if mode=='candidate' or a.plate_cap:
   assert row['ready']['mode']=='native-static' and row['ready']['scene']['nativeSelected'] and row['ready']['scene']['failure'] is None and row['ready']['scene']['graphPrepares']==0 and row['glAttemptsAtReady']==0,row['ready']
  else:
   assert row['ready']['mode']=='native-fallback' and row['ready']['scene']['failure'] and row['glAttemptsAtReady']>0,row['ready']
  assert all(f['status']=='ready' for f in row['ready']['furniture'].values())
  if mode=='candidate' or a.plate_cap:
   if gpu:
    assert row['ready']['monitor']['active'] and not row['ready']['resources'] and not row['ready']['plates']
   else:
    assert len(row['ready']['atlas']['regions'])==5 and row['ready']['atlas']['sourceOwners']==52 and not row['ready']['plates']
  def point(x,y):
   r=stage.bounding_box();return r['x']+r['width']*x/1344,r['y']+r['height']*y/756
  page.mouse.move(*point(610,410));page.wait_for_function("!document.querySelector('#layered-player').hidden")
  m=trusted_window(page,4500);row['moving']=frame_stats(m['gaps'],m['elapsed']);row['afterMovement']=state(page)
  if (mode=='candidate' or a.plate_cap) and not gpu:
   assert not row['afterMovement']['plates']
  host=page.locator('#daily-deep-dive');t=host.locator('.trigger').bounding_box();page.mouse.move(t['x']+t['width']/2,t['y']+t['height']/2);expect(host.locator('dialog')).to_be_visible(timeout=15000)
  page.mouse.move(*point(1020,550));expect(host.locator('dialog')).to_be_hidden(timeout=15000)
  n=stage.evaluate("s=>Number(s.dataset.pondFeeds||0)");page.mouse.click(*point(298,574));page.wait_for_function("n=>Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)===n",arg=n+1)
  page.mouse.click(*point(255,463));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='playing'",timeout=25000)
  page.mouse.move(*point(800,570));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='idle'",timeout=20000)
  stage.evaluate("s=>s.addEventListener('open-mailbox',()=>window.openedMailbox=true,{once:true})")
  page.mouse.click(*point(733,675));page.wait_for_function("window.openedMailbox===true",timeout=10000)
  page.keyboard.press('Escape');page.mouse.move(*point(800,560))
  pan=page.locator('[data-kitchen-part=hanging-pan-0]');r=pan.bounding_box();page.mouse.click(r['x']+r['width']*.5,r['y']+r['height']*.67)
  page.wait_for_function("Math.abs(parseFloat(document.querySelector('[data-kitchen-part=hanging-pan-0]').style.rotate))>2",timeout=10000)
  anchor=stage.evaluate('s=>s.kitchenStoolSeat(0)');page.mouse.click(*point(anchor['x'],anchor['y']));expect(stage.locator('#layered-player')).to_have_attribute('data-seat','seated',timeout=15000)
  page.mouse.move(*point(800,580));expect(stage.locator('#layered-player')).not_to_have_attribute('data-seat','seated',timeout=15000)
  if mode=='candidate' or a.plate_cap:
   if gpu:
    assert page.evaluate("document.querySelector('#layered-desk-monitor-ink').monitorPatchProof().max")<=4
    row['shadowProofs']=[]
    for x,y in [(475,510),(655,638),(470,460),(679,520)]:
     page.mouse.move(*point(x,y));page.wait_for_timeout(100)
     page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
     proof=stage.evaluate('s=>s.sceneV2ShadowCropProof()')
     page.evaluate('window.freezeAuthoredFrame=false')
     if proof:row['shadowProofs'].append(proof)
    assert len(row['shadowProofs'])>=2 and all(p['max']<=1 and p['mean']<=.0001 and p['alpha']<=1 for p in row['shadowProofs']),row['shadowProofs']
    page.evaluate("window.initialCanvas=document.querySelector('#realm-v2-scene')")
   page.set_viewport_size({'width':w-72,'height':h+24});page.wait_for_timeout(300)
   page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(300)
   if gpu:
    page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='active'",timeout=90000)
    assert page.evaluate("document.querySelector('#realm-v2-scene')===window.initialCanvas")
   else:
    page.wait_for_function("()=>{const s=document.querySelector('#layered-stage');return s.staticEffectCoordinatorStats()?.regions.every(r=>r.members>0)&&!document.querySelector('#kitchen-sprites')?.staticPlateStats?.()}",timeout=30000)
   row['afterResize']=state(page)
   # Freeze diagnostic overlays separately from authored animation. The
   # setInterval-based HUD otherwise changes across matched scene captures.
   row['hiddenDiagnostics']=page.evaluate("()=>{const panels=[...document.querySelectorAll('pre')].filter(p=>p.textContent.startsWith('RENDER PROFILE'));const fps=document.getElementById('temporary-fps');for(const el of [...panels,...(fps?[fps]:[])])el.style.setProperty('display','none','important');return {profilePanels:panels.length,fps:!!fps}}")
   page.evaluate("document.getAnimations().forEach(a=>a.pause())");page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
   shot=lambda:Image.open(io.BytesIO(page.screenshot(scale='device',timeout=60000))).convert('RGB')
   x=shot()
   if gpu:
    page.evaluate("document.querySelector('#realm-v2-scene').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
    page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='native-fallback'",timeout=15000)
    assert stage.locator('[data-scene-v2-source]').count()==0
   else:
    row['perRegionRestore']=[]
    prior=x
    for r in row['afterResize']['atlas']['regions']:
     id=r['id'];stage.evaluate("(s,id)=>s[id+'StaticEffectsInspectNative']()",id)
     current=shot();row['perRegionRestore'].append({'id':id,'diff':diff(prior,current)})
     prior=current

   page.wait_for_timeout(100);y=shot();row['nativeRestore']=diff(x,y)
   # Preserve actual full captures and an amplified difference for a real
   # visual diagnosis on any over-budget combined restore.
   if not gpu and row['nativeRestore']['mean']>=.25:
    x.save(a.out/f'{shape}-{mode}-{len(result["samples"])}-combined.png');y.save(a.out/f'{shape}-{mode}-{len(result["samples"])}-restored.png')
    from PIL import ImageChops,ImageEnhance
    ImageEnhance.Brightness(ImageChops.difference(x,y)).enhance(3).save(a.out/f'{shape}-{mode}-{len(result["samples"])}-diff.png')
   if not gpu:assert row['nativeRestore']['mean']<.25 and row['nativeRestore']['fractionAbove10']<.005,row['nativeRestore']
   row['afterRestore']=state(page);page.evaluate("window.freezeAuthoredFrame=false")
  row['glAttemptsEnd']=page.evaluate('window.realmGlAttempts')
  if mode=='candidate' or a.plate_cap:
   assert row['glAttemptsEnd']==0 and not page.locator('#realm-v2-scene').count(),row
  assert not errors,errors;row['valid']=True
 except Exception as e:
  row.update(valid=False,error=str(e))
  try:row['failureState']=state(page)
  except Exception:pass
 finally:
  result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');print(shape,mode,row.get('moving'),row.get('nativeRestore'),str(row.get('error',''))[:1500],flush=True);page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');result['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo').get('gpu',{})
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   for mode in (['original','candidate','candidate','original'] if a.plate_cap and shape=='windows' else ['original','candidate'] if shape=='windows' else ['candidate','original']):run(b,shape,w,h,dpr,mode)
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==(6 if a.plate_cap else 4) and all(s['valid'] for s in result['samples']),[(s['shape'],s['mode'],s['valid']) for s in result['samples']]
