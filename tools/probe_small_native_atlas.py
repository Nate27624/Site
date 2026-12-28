"""Compare immutable native atlas ownership below 900 CSS pixels.
Uses hosted real Chrome with viewport/touch emulation, not physical devices.
Reduced-motion remains on the original native source path.
"""
import argparse,json,math,platform,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from renderer_acceptance import artifact,server_for
from check_native_bistro_fidelity import GATE,capture,diff
from benchmark_scene import INIT,WINDOW,park_pointer,trusted_window,stats
P=argparse.ArgumentParser();P.add_argument('--root',type=Path,required=True);P.add_argument('--out',type=Path,required=True);A=P.parse_args()
A.out.mkdir(parents=True,exist_ok=True);S=server_for(A.root.resolve())
R={'artifact':artifact(A.root),'host':platform.platform(),'physicalDeviceVerified':False,'samples':[],'reduced':[]}
BASE='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&batch='
READY="""active=>{const s=document.querySelector('#layered-stage'),o=s?.staticEffectCoordinatorStats?.();return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&o?.sourceOwners===52&&o.regions.length===5&&s.kitchenPresentationProgress?.earlyDirect===35&&o.regions.every(r=>!r.failed)&&(active?o.regions.every(r=>r.members>0)&&o.regions.reduce((n,r)=>n+r.atlasViews,0)===39:o.regions.every(r=>r.members===0&&r.atlasViews===0))}"""
STATE="""()=>{const s=document.querySelector('#layered-stage'),t=window.__realmTrace,v=[...s.querySelectorAll('canvas,img')].filter(e=>!e.hidden&&e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&e.getBoundingClientRect().width>0);
return {width:innerWidth,height:innerHeight,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,scene:s.sceneV2Stats(),owners:s.staticEffectCoordinatorStats(),early:s.kitchenPresentationProgress,visible:v.length,canvases:v.filter(e=>e.tagName==='CANVAS').length,pixels:v.filter(e=>e.tagName==='CANVAS').reduce((a,e)=>a+e.width*e.height,0),stage:s.getBoundingClientRect().toJSON(),time:performance.now(),maxGap:Math.max(0,...t.gaps),maxTask:Math.max(0,...t.long.map(e=>e.duration)),glAttempts,bitmapAttempts}}"""
COUNT="""()=>{window.glAttempts=0;window.bitmapAttempts=0;const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...a){if(k==='webgl'||k==='webgl2')window.glAttempts++;return get.call(this,k,...a)};const crop=window.createImageBitmap;window.createImageBitmap=function(...a){window.bitmapAttempts++;return crop.apply(this,a)}}"""
def save():(A.out/'results.json').write_text(json.dumps(R,indent=2)+'\n')
def go(page,active,cache='cold'):
 route='scene-v2-static-native-'+('small-atlas' if active else 'atlas-view')
 if cache=='cold':page.goto(f'http://127.0.0.1:{S.server_port}/?{BASE+route}',wait_until='domcontentloaded',timeout=120000)
 else:page.reload(wait_until='domcontentloaded',timeout=120000)
 page.wait_for_function(READY,arg=active and not page.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches"),timeout=90000)
 x=page.evaluate(STATE);x['cache']=cache
 assert x['width']<900 and x['glAttempts']==x['bitmapAttempts']==0 and x['scene']['mode']==route and x['scene']['nativeSelected'] and not x['scene']['failure'] and x['scene']['graphPrepares']==0,x
 assert R['artifact']['revision'] in page.locator('script[type=module]').last.get_attribute('src')
 return x
def pointer_window(page,touch):
 if not touch:
  park_pointer(page);return trusted_window(page,5000)
 # Actual taps at the pond, spaced gently to exercise feeding behavior.
 page.evaluate("""()=>{const t=window.__realmTrace;t.gaps=[];t.last=0;window.tapCount=0;window.tapStart=performance.now();window.tapListener=e=>{if(e.isTrusted&&e.pointerType==='touch')window.tapCount++};addEventListener('pointerdown',window.tapListener,true)}""")
 r=page.locator('#layered-stage').bounding_box()
 for x,y in [(335,550),(365,555),(325,570)]:
  page.touchscreen.tap(r['x']+r['width']*x/1344,r['y']+r['height']*y/756);page.wait_for_timeout(1500)
 return page.evaluate("""()=>{removeEventListener('pointerdown',window.tapListener,true);const t=window.__realmTrace;return {gaps:t.gaps.slice(),elapsed:performance.now()-window.tapStart,delivered:window.tapCount,untrusted:0}}""")
def interaction(page,touch):
 button=page.get_by_role('button',name='Make the pond frog jump into the water')
 (button.tap if touch else button.click)();expect(page.locator('#layered-stage')).to_have_attribute('data-pond-frog','water',timeout=15000)
 trigger=page.locator('#daily-deep-dive').get_by_role('button',name='Open Daily Dive at the waterfall')
 (trigger.tap if touch else trigger.click)()
 expect(page.locator('#daily-deep-dive').locator('dialog')).to_be_visible(timeout=15000)
 return ['frog', 'daily-dive']
def still(page,row,shape,w,h,dpr):
 page.wait_for_function(READY,arg=True,timeout=60000);page.evaluate("document.getAnimations().forEach(a=>a.pause())");page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
 x=capture(page,A.out,shape+'-presented')
 for r in page.evaluate(STATE)['owners']['regions']:page.evaluate("id=>document.querySelector('#layered-stage')[id+'StaticEffectsInspectNative']()",r['id'])
 page.wait_for_timeout(100);y=capture(page,A.out,shape+'-restored');row['restore']=diff(x,y)
 assert row['restore']['mean']<.25 and row['restore']['fractionAbove10']<.005,row['restore']
def page_for(b,w,h,dpr,touch,reduced=False):
 page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,is_mobile=touch,has_touch=touch,reduced_motion='reduce' if reduced else 'no-preference')
 for script in [GATE,'('+INIT+')()','('+COUNT+')()']:page.add_init_script(script)
 return page
def visit(b,shape,w,h,dpr,touch,active,i,full):
 page=page_for(b,w,h,dpr,touch);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 row={'shape':shape,'mode':'small-atlas' if active else 'native-source','visit':i,'valid':False,'errors':errors,'startup':[]}
 try:
  for cache in ['cold','warm']:
   row['startup'].append(go(page,active,cache));page.wait_for_timeout(350)
  x=page.evaluate(WINDOW,{'duration':4000,'move':False});m=pointer_window(page,touch);row['idle']=stats(x['gaps'],x['elapsed']);row['moving']=stats(m['gaps'],m['elapsed'])
  assert row['idle']['sample_ok'] and row['moving']['sample_ok'] and m['delivered']>0 and m['untrusted']==0
  if full:
   row['actions']=interaction(page,touch)
   if active:
    go(page,active,'cold');page.set_viewport_size({'width':w+32,'height':h-12});page.wait_for_function(READY,arg=True,timeout=60000);page.set_viewport_size({'width':w,'height':h});page.wait_for_function(READY,arg=True,timeout=60000)
    still(page,row,shape,w,h,dpr)
  assert not errors,errors;row['valid']=True
 except Exception as e:
  row['error']=str(e)[:10000]
  try:row['end']=page.evaluate(STATE)
  except Exception:pass
 finally:
  R['samples'].append(row);save();print(shape,row['mode'],row['valid'],row.get('idle'),row.get('moving'),row.get('restore'),row.get('error'),flush=True);page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');R['chrome']=b.version
  for shape,w,h,dpr,touch in [('narrow',709,775,2,False),('phone',390,844,3,True),('landscape',844,390,3,True)]:
   modes=[False,True,True,False] if shape!='phone' else [True,False,False,True];seen=set()
   for i,active in enumerate(modes):
    visit(b,shape,w,h,dpr,touch,active,i,active not in seen);seen.add(active)
   p=page_for(b,w,h,dpr,touch,True)
   try:
    x=go(p,True);assert x['reduced'] and all(r['members']==0 and r['atlasViews']==0 for r in x['owners']['regions']),x
    R['reduced'].append({'shape':shape,'state':x});save()
   finally:p.close()
  b.close()
finally:S.shutdown();S.server_close()
assert len(R['samples'])==12 and len(R['reduced'])==3 and all(r['valid'] for r in R['samples']),[(r['shape'],r['mode'],r.get('error')) for r in R['samples'] if not r['valid']]
