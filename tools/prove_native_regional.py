"""Native static regional extension, physical-scale paired comparison.

No WebGL probe in either route and no OS-specific policy. Test already
authored fixed painter intervals, seven room regions, kitchen retention,
source restoration and real actions at both actual desktop viewports.
"""
import argparse,json,platform
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from renderer_acceptance import artifact,server_for
from check_native_bistro_fidelity import GATE,capture,diff
from benchmark_scene import INIT,WINDOW,park_pointer,trusted_window,stats,startup_check

p=argparse.ArgumentParser();p.add_argument('--root',required=True,type=Path);p.add_argument('--out',required=True,type=Path);a=p.parse_args()
a.out.mkdir(parents=True,exist_ok=True)
S=server_for(a.root.resolve());R={'artifact':artifact(a.root),'host':platform.platform(),'physicalDeviceVerified':False,'samples':[]}
QUERY='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source'
INIT_GL="""()=>{window.glAttempts=0;const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...args){if(kind==='webgl'||kind==='webgl2')window.glAttempts++;return f.call(this,kind,...args)}}"""
READY="""()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&s.staticEffectCoordinatorStats?.()?.regions.every(r=>r.members>0)&&s.kitchenPresentationProgress?.earlyDirect===35}"""
PLATES="""()=>{const p=document.querySelector('#kitchen-sprites')?.staticPlateStats?.();return p?.groups.every(g=>g.active||g.failed)&&p.members>=7}"""
def state(page):
 return page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),k=document.querySelector('#kitchen-sprites');
 const visible=[...s.querySelectorAll('canvas,img')].filter(e=>!e.hidden&&e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&e.getBoundingClientRect().width>0);
 return {scene:s.sceneV2Stats(),static:s.staticEffectCoordinatorStats(),early:s.kitchenPresentationProgress,
 plates:k.staticPlateStats?.()??null,glAttempts:window.glAttempts,canvasCount:visible.filter(e=>e.tagName==='CANVAS').length,totalSurfaces:visible.length,
 canvasPixels:visible.filter(e=>e.tagName==='CANVAS').reduce((n,e)=>n+e.width*e.height,0)} }""")
def check(s,mode):
 assert s['glAttempts']==0 and s['scene']['nativeSelected'] and not s['scene']['failure'] and s['scene']['graphPrepares']==0 and s['early']['earlyDirect']==35,s
 assert all(x['members'] for x in s['static']['regions']),s
 if mode=='regional':
  assert s['static']['sourceOwners']==57 and len(s['static']['regions'])==7 and s['plates']['members']>=7,s
  assert {r['id']:r['members'] for r in s['static']['regions'] if r['id'] in ('loungeCabinet','pondSoil')}=={'loungeCabinet':3,'pondSoil':2},s
 else:assert s['static']['sourceOwners']==52 and len(s['static']['regions'])==5 and s['plates'] is None,s
def interactions(page):
 stage=page.locator('#layered-stage')
 def point(x,y):
  r=stage.bounding_box();return r['x']+r['width']*x/1344,r['y']+r['height']*y/756
 host=page.locator('#daily-deep-dive');t=host.locator('.trigger').bounding_box();page.mouse.move(t['x']+t['width']/2,t['y']+t['height']/2);expect(host.locator('dialog')).to_be_visible(timeout=15000)
 page.mouse.move(*point(1020,550));expect(host.locator('dialog')).to_be_hidden(timeout=15000)
 n=stage.evaluate("s=>Number(s.dataset.pondFeeds||0)");page.mouse.click(*point(298,574));page.wait_for_function("n=>Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)===n",arg=n+1)
 page.mouse.click(*point(255,463));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='playing'",timeout=25000)
 page.mouse.move(*point(800,570));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='idle'",timeout=20000)
 stage.evaluate("s=>s.addEventListener('open-mailbox',()=>window.openedMailbox=true,{once:true})")
 page.mouse.click(*point(733,675));page.wait_for_function("window.openedMailbox===true",timeout=10000);page.keyboard.press('Escape');page.mouse.move(*point(800,560))
 pan=page.locator('[data-kitchen-part=hanging-pan-0]');r=pan.bounding_box();page.mouse.click(r['x']+r['width']*.5,r['y']+r['height']*.67)
 page.wait_for_function("Math.abs(parseFloat(document.querySelector('[data-kitchen-part=hanging-pan-0]').style.rotate))>2",timeout=10000)
 anchor=stage.evaluate('s=>s.kitchenStoolSeat(0)');page.mouse.click(*point(anchor['x'],anchor['y']));expect(stage.locator('#layered-player')).to_have_attribute('data-seat','seated',timeout=15000)
 page.mouse.move(*point(800,580));expect(stage.locator('#layered-player')).not_to_have_attribute('data-seat','seated',timeout=15000)
 return True
def run(browser,shape,w,h,dpr,mode,visit,full):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 for script in (GATE,'('+INIT+')()','('+INIT_GL+')()'):page.add_init_script(script)
 row={'shape':shape,'mode':mode,'visit':visit,'valid':False,'errors':errors}
 try:
  profile='scene-v2-static-native'+('-regional' if mode=='regional' else '')
  page.goto(f'http://127.0.0.1:{S.server_port}/?{QUERY}&batch={profile}',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_function(READY,timeout=90000)
  assert R['artifact']['revision'] in page.locator('script[type=module]').last.get_attribute('src')
  if mode=='regional':page.wait_for_function(PLATES,timeout=30000)
  row['ready']=state(page);check(row['ready'],mode);row['startup']=startup_check(page)
  park_pointer(page);page.wait_for_timeout(1000)
  idle=page.evaluate(WINDOW,{'duration':4000,'move':False});m=trusted_window(page,5000)
  row.update(idle=stats(idle['gaps'],idle['elapsed']),moving=stats(m['gaps'],m['elapsed']),input=m['delivered'],untrusted=m['untrusted'],after=state(page))
  assert row['idle']['sample_ok'] and row['moving']['sample_ok'] and row['input']>0 and row['untrusted']==0
  check(row['after'],mode)
  if mode=='regional':assert row['after']['plates']['members']==row['ready']['plates']['members'] and row['after']['plates']['sourceDraws']==row['ready']['plates']['sourceDraws']
  if full:
   row['trustedInteractions']=interactions(page);check(state(page),mode)
   # Confirm responsive source reinstatement before taking matched stills.
   page.set_viewport_size({'width':w-72,'height':h+24});page.wait_for_timeout(300)
   page.set_viewport_size({'width':w,'height':h});page.wait_for_function(READY,timeout=30000)
   if mode=='regional':page.wait_for_function(PLATES,timeout=30000)
   row['afterResize']=state(page);check(row['afterResize'],mode)
   page.evaluate("document.getAnimations().forEach(a=>a.pause())");page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
   name=f'{shape}-{mode}-{visit}';x=capture(page,a.out,name+'-combined')
   if mode=='regional':
    page.evaluate("document.querySelector('#kitchen-sprites').inspectKitchenNativePlates()")
    y=capture(page,a.out,name+'-kitchen-restored');row['kitchenRestore']=diff(x,y)
    assert row['kitchenRestore']['mean']<.25 and row['kitchenRestore']['fractionAbove10']<.005,row['kitchenRestore']
   for r in row['afterResize']['static']['regions']:
    page.evaluate("id=>document.querySelector('#layered-stage')[id+'StaticEffectsInspectNative']()",r['id'])
   page.wait_for_timeout(100);y=capture(page,a.out,name+'-all-restored');row['nativeRestore']=diff(x,y)
   assert row['nativeRestore']['mean']<.25 and row['nativeRestore']['fractionAbove10']<.005,row['nativeRestore']
  assert not errors
  row['valid']=True
 except Exception as e:row['error']=str(e)
 finally:
  try:row['end']=state(page)
  except Exception:pass
  R['samples'].append(row);(a.out/'results.json').write_text(json.dumps(R,indent=2)+'\n');print(shape,mode,visit,row.get('idle'),row.get('moving'),row.get('nativeRestore'),'valid',row['valid'],str(row.get('error',''))[:1800],flush=True);page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');R['chrome']=b.version;R['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo')['gpu']
  for shape,w,h,dpr in [('high',1536,791,2.5),('compact',1280,720,2)]:
   modes=['native','regional','regional','native'] if shape=='high' else ['regional','native','native','regional'];seen=set()
   for visit,mode in enumerate(modes):
    run(b,shape,w,h,dpr,mode,visit,mode not in seen);seen.add(mode)
  b.close()
finally:S.shutdown();S.server_close()
assert len(R['samples'])==8 and all(s['valid'] for s in R['samples']),[(s['shape'],s['mode'],s['valid']) for s in R['samples']]
