"""Diagnostic-only normal-motion A/B: suppress redundant rotate(0deg) on leaf surfaces.
No JS frames, native pins, source ownership, artwork density or hit rules are changed.
Real hosted Chrome, not physical device verification.
"""
import argparse,json,platform
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from check_native_bistro_fidelity import GATE,capture,diff
from benchmark_scene import INIT,WINDOW,park_pointer,trusted_window,stats
P=argparse.ArgumentParser();P.add_argument('--root',type=Path,required=True);P.add_argument('--out',type=Path,required=True);A=P.parse_args()
A.out.mkdir(parents=True,exist_ok=True);S=server_for(A.root.resolve())
R={'artifact':artifact(A.root),'host':platform.platform(),'physicalDeviceVerified':False,'samples':[]}
QUERY='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&batch=scene-v2-static-native-atlas-view'
READY="""()=>{const s=document.querySelector('#layered-stage'),o=s?.staticEffectCoordinatorStats?.();return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&o?.sourceOwners===52&&o.regions.every(r=>r.members>0)&&o.regions.reduce((n,r)=>n+r.atlasViews,0)===39&&s.kitchenPresentationProgress?.earlyDirect===35}"""
SELECT='#layered-stage > :is(canvas,img)[style*="transform: rotate(0deg);"][style*="z-index:"]'
STATE="""selector=>{const s=document.querySelector('#layered-stage'),rows=[...s.querySelectorAll('canvas,img')].filter(e=>!e.hidden&&e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&e.getBoundingClientRect().width>0);
const matches=[...document.querySelectorAll(selector)].filter(e=>!e.hidden&&e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&e.getBoundingClientRect().width>0).map((e,i)=>{const c=getComputedStyle(e),r=e.getBoundingClientRect();return {i,id:e.id,tag:e.tagName,transform:c.transform,z:c.zIndex,box:[r.x,r.y,r.width,r.height],visible:!e.hidden&&e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})}});
return {scene:s.sceneV2Stats(),owners:s.staticEffectCoordinatorStats(),kitchen:s.kitchenPresentationProgress,matched:matches,visible:rows.length,canvas:rows.filter(e=>e.tagName==='CANVAS').length,pixels:rows.filter(e=>e.tagName==='CANVAS').reduce((a,e)=>a+e.width*e.height,0),player:!s.querySelector('#layered-player').hidden}}"""
def state(page):return page.evaluate(STATE,SELECT)
def toggle(page,on):
 page.evaluate("""({selector,on})=>{let style=document.getElementById('identity-transform-diagnostic');if(!style){style=document.createElement('style');style.id='identity-transform-diagnostic';document.head.append(style)};style.textContent=on?selector+' {transform:none!important}':''}""",{'selector':SELECT,'on':on})
def check(x,on):
 assert x['scene']['nativeSelected'] and x['scene']['graphPrepares']==0 and not x['scene']['failure'] and x['owners']['sourceOwners']==52 and x['kitchen']['earlyDirect']==35 and all(r['members']>0 for r in x['owners']['regions']),x
 m=x['matched'];assert len(m)>=80 and all(e['z']!='auto' and e['transform']==('none' if on else 'matrix(1, 0, 0, 1, 0, 0)') for e in m),m
def save():(A.out/'results.json').write_text(json.dumps(R,indent=2)+'\n')
def visit(b,shape,w,h,dpr):
 page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.add_init_script(GATE);page.add_init_script('('+INIT+')()')
 row={'shape':shape,'valid':False,'windows':[],'errors':errors}
 try:
  page.goto(f'http://127.0.0.1:{S.server_port}/?{QUERY}',wait_until='domcontentloaded',timeout=120000);page.wait_for_function(READY,timeout=90000)
  assert R['artifact']['revision'] in page.locator('script[type=module]').last.get_attribute('src')
  park_pointer(page);page.evaluate("document.getAnimations().forEach(a=>a.pause())");page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
  a=state(page);check(a,False);before=capture(page,A.out,shape+'-baseline')
  toggle(page,True);page.wait_for_timeout(120);v=state(page);check(v,True);after=capture(page,A.out,shape+'-plain')
  assert [{k:v for k,v in x.items() if k!='transform'} for x in a['matched']]==[{k:v for k,v in x.items() if k!='transform'} for x in v['matched']],(a['matched'],v['matched'])
  toggle(page,False);page.wait_for_timeout(120);restored=capture(page,A.out,shape+'-restored');row['visual']=diff(before,after);row['restore']=diff(before,restored);row['matched']=len(a['matched'])
  assert row['visual']['mean']<.05 and row['visual']['fractionAbove10']<.001 and row['restore']['mean']<.05 and row['restore']['fractionAbove10']<.001,row
  page.evaluate("window.freezeAuthoredFrame=false;document.getAnimations().forEach(a=>a.play())")
  for on in ([False,True,True,False] if shape=='high' else [True,False,False,True]):
   toggle(page,on);park_pointer(page);x=state(page);check(x,on)
   idle=page.evaluate(WINDOW,{'duration':4000,'move':False});moving=trusted_window(page,5000)
   i=stats(idle['gaps'],idle['elapsed']);m=stats(moving['gaps'],moving['elapsed'])
   assert i['sample_ok'] and m['sample_ok'] and moving['delivered']>0 and moving['untrusted']==0
   row['windows'].append({'mode':'plain' if on else 'baseline','idle':i,'moving':m,'matched':len(x['matched']),'visible':x['visible'],'canvas':x['canvas'],'pixels':x['pixels'],'movement':{'issued':moving['issued'],'delivered':moving['delivered']}})
   print(shape,on,i['fps'],m['fps'],len(x['matched']),flush=True)
  toggle(page,True);park_pointer(page)
  # Verify the same authored journal and depth control still receive trusted clicks.
  for pose,fx,fy in [('open-journal',.5,.35),('tea-light',.53,.32)]:
   r=page.locator('#layered-'+pose).bounding_box()
   for u,v in [(fx,fy),(.5,.5),(.3,.4),(.7,.4),(.5,.8)]:
    page.mouse.click(r['x']+r['width']*u,r['y']+r['height']*v)
    try:
     page.wait_for_function("id=>{const s=document.querySelector('#layered-stage').staticAtlasLastInteraction;return s?.id===id&&performance.now()-s.time<1000}",arg=pose,timeout=1200);break
    except Exception:pass
   else:raise AssertionError('No trusted interaction '+pose)
  toggle(page,False);park_pointer(page);assert not errors,errors;row['valid']=True
 except Exception as e:row['error']=str(e)[:10000];print(shape,row['error'],flush=True)
 finally:R['samples'].append(row);save();page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');R['chrome']=b.version;R['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo')['gpu']
  for shape,w,h,dpr in [('high',1536,791,2.5),('compact',1280,720,2)]:visit(b,shape,w,h,dpr)
  b.close()
finally:S.shutdown();S.server_close()
assert len(R['samples'])==2 and all(r['valid'] for r in R['samples']),[(r['shape'],r.get('error')) for r in R['samples']]
