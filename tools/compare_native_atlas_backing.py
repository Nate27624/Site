"""Paired real Chrome native static backing-policy comparison. Identical staged art, atlas views, native route, animation clocks and resolution; only canvas context acquisition hint differs. Hosted measurements are not physical device verification."""
import argparse,json,math,platform
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from check_native_bistro_fidelity import GATE,capture,diff
from benchmark_scene import INIT,WINDOW,park_pointer,trusted_window,stats
P=argparse.ArgumentParser();P.add_argument('--root',type=Path,required=True);P.add_argument('--out',type=Path,required=True);A=P.parse_args()
A.out.mkdir(parents=True,exist_ok=True);S=server_for(A.root.resolve())
R={'artifact':artifact(A.root),'host':platform.platform(),'physicalDeviceVerified':False,'samples':[]}
QUERY='view=full&render=light&input=frame&kitchenMasonry=baked&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source'
READY="""()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&s.staticEffectCoordinatorStats?.()?.regions.every(r=>r.members>0)&&s.kitchenPresentationProgress?.earlyDirect===35}"""
COUNTS="""()=>{window.glAttempts=0;window.bitmapAttempts=0;const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...a){if(k==='webgl'||k==='webgl2')window.glAttempts++;return get.call(this,k,...a)};const crop=window.createImageBitmap;window.createImageBitmap=function(...a){window.bitmapAttempts++;return crop.apply(this,a)}}"""
ROOMS={'library':('open-journal',.5,.35),'greenhouse':('tea-light',.53,.32),'study':('desk-mug',.5,.65),'workshop':('lab-gear',.5,.5)}
def state(page):
 return page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),t=window.__realmTrace,visible=[...s.querySelectorAll('img,canvas')].filter(e=>!e.hidden&&e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&e.getBoundingClientRect().width>0);
 return {stage:{...s.dataset},scene:s.sceneV2Stats(),owners:s.staticEffectCoordinatorStats(),early:s.kitchenPresentationProgress,contexts:s.canvasContextStats(),bitmapAttempts,glAttempts,
 time:performance.now(),marks:performance.getEntriesByType('mark').filter(e=>e.name.startsWith('realm-')).map(e=>({name:e.name,t:e.startTime})),gaps:t.gaps.slice(),long:t.long.slice(),visible:visible.length,canvases:visible.filter(e=>e.tagName==='CANVAS').length,pixels:visible.filter(e=>e.tagName==='CANVAS').reduce((n,e)=>n+e.width*e.height,0)} }""")
def check(s,native):
 assert s['glAttempts']==0 and s['scene']['nativeSelected'] and not s['scene']['failure'] and s['scene']['graphPrepares']==0 and s['early']['earlyDirect']==35,s
 assert s['owners']['sourceOwners']==52 and len(s['owners']['regions'])==5 and all(r['members'] and r['direct'] and not r['failed'] for r in s['owners']['regions']),s
 assert sum(r['atlasViews'] for r in s['owners']['regions'])==39 and s['bitmapAttempts']==0,s
 c=s['contexts'];assert c['mode']==('native' if native else 'scene'),c
 assert (c['requested']==0 if native else c['requested']>=100),c
def act(page,pose,fx,fy):
 r=page.locator('#layered-'+pose).bounding_box()
 for x,y in [(fx,fy),(.5,.5),(.3,.4),(.7,.4),(.2,.6),(.8,.6),(.5,.8),(.5,.3)]:
  page.mouse.click(r['x']+r['width']*x,r['y']+r['height']*y)
  try:
   page.wait_for_function("""id=>{const s=document.querySelector('#layered-stage').staticAtlasLastInteraction;return s?.id===id&&performance.now()-s.time<1000}""",arg=pose,timeout=1200)
   page.wait_for_timeout(200);return
  except Exception:pass
 raise AssertionError('No trusted interaction '+pose)
def fidelity(page,row,shape,w,h,dpr,native):
 check(state(page),native);row['actions']=[]
 for pose,fx,fy in ROOMS.values():act(page,pose,fx,fy);row['actions'].append(pose)
 park_pointer(page);check(state(page),native)
 m=trusted_window(page,5000);row['fidelityMoving']=stats(m['gaps'],m['elapsed']);assert m['delivered']>0 and m['untrusted']==0 and row['fidelityMoving']['sample_ok']
 page.set_viewport_size({'width':w-72,'height':h+24});page.wait_for_function(READY,timeout=60000)
 page.wait_for_function("document.querySelector('#layered-stage').staticEffectCoordinatorStats().regions.every(r=>r.members&&r.installs>=2)",timeout=60000)
 page.set_viewport_size({'width':w,'height':h});page.wait_for_function(READY,timeout=60000)
 page.wait_for_function("document.querySelector('#layered-stage').staticEffectCoordinatorStats().regions.every(r=>r.members&&r.installs>=3)",timeout=60000)
 row['afterResize']=state(page);check(row['afterResize'],native)
 r=page.locator('#layered-observatory-library').bounding_box();page.mouse.move(r['x']+r['width']*.45,r['y']+r['height']*.35);page.wait_for_timeout(350)
 page.evaluate("document.getAnimations().forEach(a=>a.pause())");page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
 stem=f"{shape}-{row['mode']}";x=capture(page,A.out,stem+'-presented')
 for r in row['afterResize']['owners']['regions']:page.evaluate("id=>document.querySelector('#layered-stage')[id+'StaticEffectsInspectNative']()",r['id'])
 page.wait_for_timeout(100);y=capture(page,A.out,stem+'-restored');row['restore']=diff(x,y)
 row['roomRestore']={}
 for r in row['afterResize']['owners']['regions']:
  l,t,right,bot=r['bounds'];box=(max(0,math.floor(l*dpr)),max(0,math.floor(t*dpr)),min(x.width,math.ceil(right*dpr)),min(x.height,math.ceil(bot*dpr)))
  row['roomRestore'][r['id']]=diff(x.crop(box),y.crop(box))
 assert row['restore']['mean']<.25 and row['restore']['fractionAbove10']<.005 and all(r['mean']<3.5 and r['fractionAbove10']<.15 for r in row['roomRestore'].values()),row['restore']
def visit(b,shape,w,h,dpr,native,i,full):
 page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 for script in [GATE,'('+INIT+')()','('+COUNTS+')()']:page.add_init_script(script)
 row={'shape':shape,'mode':'native' if native else 'scene','visit':i,'valid':False,'errors':errors,'startups':[]}
 try:
  profile='scene-v2-static-native-atlas-view';policy='native' if native else 'scene'
  for cache in ['cold','warm']:
   if cache=='cold':page.goto(f'http://127.0.0.1:{S.server_port}/?{QUERY}&batch={profile}&canvas2d={policy}',wait_until='domcontentloaded',timeout=120000)
   else:page.reload(wait_until='domcontentloaded',timeout=120000)
   page.wait_for_function(READY,timeout=90000)
   s=state(page);check(s,native);assert R['artifact']['revision'] in page.locator('script[type=module]').last.get_attribute('src')
   s['cache']=cache;s['maxGap']=max(s['gaps'],default=0);s['maxTask']=max([t['duration'] for t in s['long']]+[0]);row['startups'].append(s)
   print(shape,row['mode'],i,cache,'ready',s['time'],'maxGap',s['maxGap'],'bitmapCalls',s['bitmapAttempts'],flush=True)
   page.wait_for_timeout(400)
  park_pointer(page);row['measuredState']=state(page);check(row['measuredState'],native)
  idle=page.evaluate(WINDOW,{'duration':4000,'move':False});moving=trusted_window(page,5000)
  row['idle']=stats(idle['gaps'],idle['elapsed']);row['moving']=stats(moving['gaps'],moving['elapsed'])
  assert row['idle']['sample_ok'] and row['moving']['sample_ok'] and moving['delivered']>0 and moving['untrusted']==0
  if full:
   fidelity(page,row,shape,w,h,dpr,native)
  elif native:
   page.evaluate("document.querySelector('#offline-library-static-base').dispatchEvent(new Event('contextlost'))")
   assert page.evaluate("document.querySelector('#layered-stage').libraryStaticEffectsStats().members===0&&document.querySelector('#layered-stage').greenhouseStaticEffectsStats().members>0")
   page.evaluate("document.querySelector('#layered-stage').classList.add('layout-editing')")
   page.wait_for_function("document.querySelector('#layered-stage').staticEffectCoordinatorStats().regions.every(r=>r.members===0)",timeout=10000)
   row['lossAndEditorRestore']=True
  assert not errors,errors;row['valid']=True
 except Exception as e:
  row['error']=str(e)[:6000]
  try:row['end']=state(page)
  except Exception:pass
 finally:
  R['samples'].append(row);(A.out/'results.json').write_text(json.dumps(R,indent=2)+'\n')
  print(shape,row['mode'],i,'valid',row['valid'],'restore',row.get('restore'),'moving',row.get('moving'),'error',row.get('error','')[:1200],flush=True);page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');R['chrome']=b.version;R['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo')['gpu']
  for shape,w,h,dpr in [('high',1536,791,2.5),('compact',1280,720,2)]:
   modes=[False,True,True,False] if shape=='high' else [True,False,False,True];seen=set()
   for i,mode in enumerate(modes):
    visit(b,shape,w,h,dpr,mode,i,mode not in seen);seen.add(mode)
  b.close()
finally:S.shutdown();S.server_close()
assert len(R['samples'])==8 and all(r['valid'] for r in R['samples'])
