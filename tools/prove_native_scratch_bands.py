"""Real hosted Chrome comparison of four retained native effect bands.

Same native static candidate, source ownership, graphics, clocks and mouse.
Only the moving-plane presentation differs. No separate platform policy,
no physical GPU claims. Tests fail on unknown painter order, inactive
regions, hidden animation, visual mismatch, broken trusted interaction,
or restoration; published Pages are not involved.
"""
import argparse,json,platform,math
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from check_native_bistro_fidelity import GATE,capture,diff
from benchmark_scene import INIT,WINDOW,park_pointer,trusted_window,stats,startup_check
P=argparse.ArgumentParser();P.add_argument('--root',type=Path,required=True);P.add_argument('--out',type=Path,required=True);P.add_argument('--sparse',action='store_true');A=P.parse_args()
A.out.mkdir(parents=True,exist_ok=True);S=server_for(A.root.resolve())
R={'artifact':artifact(A.root),'host':platform.platform(),'physicalDeviceVerified':False,'samples':[]}
QUERY='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source'
ROOMS={'library':('open-journal',.5,.35),'greenhouse':('tea-light',.53,.32),'study':('desk-mug',.5,.65),'workshop':('lab-gear',.5,.5)}
BANDS={'study','workshop'} if A.sparse else set(ROOMS)
READY="""()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&s.staticEffectCoordinatorStats?.()?.regions.every(r=>r.members>0)&&s.kitchenPresentationProgress?.earlyDirect===35}"""
INIT_GL="""()=>{window.glAttempts=0;const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...args){if(kind==='webgl'||kind==='webgl2')window.glAttempts++;return f.call(this,kind,...args)}}"""
def state(page):
 return page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),p=s.sceneV2Stats(),visible=[...s.querySelectorAll('img,canvas')].filter(e=>!e.hidden&&e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&e.getBoundingClientRect().width>0);return {stage:{...s.dataset},scene:p,owners:s.staticEffectCoordinatorStats(),glAttempts:window.glAttempts,visible:visible.length,canvasCount:visible.filter(e=>e.tagName==='CANVAS').length,pixels:visible.filter(e=>e.tagName==='CANVAS').reduce((n,e)=>n+e.width*e.height,0),early:s.kitchenPresentationProgress}}""")
def check(s,band):
 assert s['scene']['nativeSelected'] and not s['scene']['failure'] and s['scene']['graphPrepares']==0 and s['glAttempts']==0 and s['early']['earlyDirect']==35
 assert s['owners']['sourceOwners']==52 and len(s['owners']['regions'])==5
 for row in s['owners']['regions']:
  v=band and row['id'] in BANDS
  assert row['members']>0 and row['failed'] is None and row['scratchBand']==v and row['direct']!=v,row
  if v:assert row['presentedSurfaces']==2 and row['dirtyPixels']>0 and row['commands']>0,row
def act(page,pose,fx,fy):
 loc=page.locator('#layered-'+pose);r=loc.bounding_box()
 for x,y in [(fx,fy),(.5,.5),(.3,.4),(.7,.4),(.2,.6),(.8,.6),(.5,.8),(.5,.3)]:
  page.mouse.click(r['x']+r['width']*x,r['y']+r['height']*y)
  try:
   page.wait_for_function("""id=>{const s=document.querySelector('#layered-stage').staticAtlasLastInteraction;return s?.id===id&&performance.now()-s.time<1000}""",arg=pose,timeout=1200)
   page.wait_for_timeout(200);return
  except Exception:pass
 raise AssertionError('No trusted interaction '+pose)
def freeze(page):
 page.evaluate("document.getAnimations().forEach(a=>a.pause())")
 page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
def run(b,shape,w,h,dpr,band,visit,full):
 page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 for script in [GATE,'('+INIT+')()','('+INIT_GL+')()']:page.add_init_script(script)
 mode='band' if band else 'native';row={'shape':shape,'mode':mode,'visit':visit,'valid':False,'errors':errors}
 try:
  profile='scene-v2-static-native'+(('-sparse-bands' if A.sparse else '-scratch-bands') if band else '')
  page.goto(f'http://127.0.0.1:{S.server_port}/?{QUERY}&batch={profile}',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_function(READY,timeout=90000)
  assert R['artifact']['revision'] in page.locator('script[type=module]').last.get_attribute('src')
  page.wait_for_timeout(300);row['ready']=state(page);check(row['ready'],band);row['startup']=startup_check(page)
  park_pointer(page);page.wait_for_timeout(500)
  idle=page.evaluate(WINDOW,{'duration':4000,'move':False});m=trusted_window(page,5000)
  row.update(idle=stats(idle['gaps'],idle['elapsed']),moving=stats(m['gaps'],m['elapsed']),inputs=m['delivered'],untrusted=m['untrusted'],after=state(page))
  assert row['idle']['sample_ok'] and row['moving']['sample_ok'] and row['inputs']>0 and row['untrusted']==0
  check(row['after'],band)
  for old,new in zip(row['ready']['owners']['regions'],row['after']['owners']['regions']):
   assert old['id']==new['id'] and old['installs']==new['installs'] and new['sourcePaints']>old['sourcePaints'],new
   if new['scratchBand']:assert new['dirtyPixels']>old['dirtyPixels'] and new['frames']>old['frames'],new
  if full:
   row['actions']=[]
   for room,(pose,x,y) in ROOMS.items():
    act(page,pose,x,y);row['actions'].append(pose)
   check(state(page),band);park_pointer(page)
   page.set_viewport_size({'width':w-72,'height':h+24});page.wait_for_function(READY,timeout=60000)
   page.wait_for_function("document.querySelector('#layered-stage').staticEffectCoordinatorStats().regions.every(r=>r.members>0&&r.installs>=2)",timeout=60000)
   page.set_viewport_size({'width':w,'height':h});page.wait_for_function(READY,timeout=60000)
   page.wait_for_function("document.querySelector('#layered-stage').staticEffectCoordinatorStats().regions.every(r=>r.members>0&&r.installs>=3)",timeout=60000)
   page.wait_for_timeout(300);row['afterResize']=state(page);check(row['afterResize'],band)
   # Keep pointer visibly overlapping the library; same pose restoration
   # will expose an incorrect painter interval or occlusion.
   r=page.locator('#layered-observatory-library').bounding_box();page.mouse.move(r['x']+r['width']*.45,r['y']+r['height']*.35);page.wait_for_timeout(350)
   freeze(page);name=f'{shape}-{mode}-{visit}';x=capture(page,A.out,name+'-presented')
   for room in ROOMS:page.evaluate("room=>document.querySelector('#layered-stage')[room+'StaticEffectsInspectNative']()",room)
   page.wait_for_timeout(100);y=capture(page,A.out,name+'-restored')
   row['restore']=diff(x,y);row['roomRestore']={}
   for r in row['afterResize']['owners']['regions']:
    if r['id'] not in ROOMS:continue
    l,t,right,bot=r['bounds'];box=(max(0,math.floor(l*dpr)),max(0,math.floor(t*dpr)),min(x.width,math.ceil(right*dpr)),min(x.height,math.ceil(bot*dpr)))
    cx,cy=x.crop(box),y.crop(box);cx.save(A.out/f'{name}-{r["id"]}-presented.png');cy.save(A.out/f'{name}-{r["id"]}-restored.png');row['roomRestore'][r['id']]=diff(cx,cy)
   assert row['restore']['mean']<.25 and row['restore']['fractionAbove10']<.005,row['restore']
   assert all(r['mean']<3.5 and r['fractionAbove10']<.15 for r in row['roomRestore'].values()),row['roomRestore']
  elif band:
   lossRoom='study' if A.sparse else 'library'
   page.evaluate("id=>document.querySelector('#offline-'+id+'-moving-effects').dispatchEvent(new Event('contextlost'))",lossRoom)
   assert next(r for r in state(page)['owners']['regions'] if r['id']==lossRoom)['members']==0 and page.evaluate("document.querySelector('#layered-stage').greenhouseStaticEffectsStats().members")>0
   page.evaluate("document.querySelector('#layered-stage').classList.add('layout-editing')")
   page.wait_for_function("document.querySelector('#layered-stage').staticEffectCoordinatorStats().regions.every(r=>r.members===0)",timeout=10000)
   row['contextLossAndEditorRestore']=True
  assert not errors,errors;row['valid']=True
 except Exception as e:row['error']=str(e)[:8000]
 finally:
  try:row['end']=state(page)
  except Exception:pass
  R['samples'].append(row);(A.out/'results.json').write_text(json.dumps(R,indent=2)+'\n')
  print(shape,mode,visit,row.get('idle'),row.get('moving'),row.get('restore'),'valid',row['valid'],row.get('error','')[:1000],flush=True);page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');R['chrome']=b.version;R['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo')['gpu']
  for shape,w,h,dpr in [('high',1536,791,2.5),('compact',1280,720,2)]:
   modes=[False,True,True,False] if shape=='high' else [True,False,False,True];seen=set()
   for i,mode in enumerate(modes):
    run(b,shape,w,h,dpr,mode,i,mode not in seen);seen.add(mode)
  b.close()
finally:S.shutdown();S.server_close()
assert len(R['samples'])==8 and all(r['valid'] for r in R['samples'])
