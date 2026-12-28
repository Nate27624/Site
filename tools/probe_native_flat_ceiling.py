"""Measure the ceiling for a genuinely flattened static world.

Diagnostic only. Preserve author paints and pointer/input clocks, but hide
the live world under a single same-device-pixel frozen backdrop. This is not
an interactive replacement and cannot validate animated artwork. The point
is to isolate browser composition from JS/Canvas authoring costs before
investing in another renderer. Exact source artifact, ABBA native vs flat.
"""
import argparse,base64,json,platform
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from check_native_bistro_fidelity import GATE,capture,diff
from benchmark_scene import INIT,WINDOW,park_pointer,trusted_window,stats

P=argparse.ArgumentParser();P.add_argument('--root',type=Path,required=True);P.add_argument('--out',type=Path,required=True);A=P.parse_args()
A.out.mkdir(parents=True,exist_ok=True);S=server_for(A.root.resolve())
R={'artifact':artifact(A.root),'host':platform.platform(),'physicalDeviceVerified':False,'diagnosticOnly':True,'liveAnimationPresentation':False,'samples':[]}
QUERY='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&batch=scene-v2-static-native&debug=1'
READY="""()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&s.staticEffectCoordinatorStats?.()?.regions.every(r=>r.members>0)&&s.kitchenPresentationProgress?.earlyDirect===35}"""
STYLE="""#layered-stage[data-flat-probe] > :not(#probe-plate,#layered-player,#layered-player-fx){opacity:0!important} #layered-stage[data-flat-hide-avatar] > :is(#layered-player,#layered-player-fx){opacity:0!important}"""
def state(page):
 return page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),p=s.sceneV2Stats(),visible=[...s.querySelectorAll('img,canvas')].filter(e=>!e.hidden&&e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&e.getBoundingClientRect().width>0);
 return {native:p.nativeSelected&&!p.failure&&p.graphPrepares===0,sourceOwners:s.staticEffectCoordinatorStats().sourceOwners,regions:s.staticEffectCoordinatorStats().regions.map(r=>({id:r.id,members:r.members,sourcePaints:r.sourcePaints})),visible:visible.length,plate:!!s.querySelector('#probe-plate')?.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}),player:!!s.querySelector('#layered-player')?.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}),room:s.roomProfile};}""")
def valid(s):
 return s['native'] and s['sourceOwners']==52 and len(s['regions'])==5 and all(r['members'] for r in s['regions'])
def flat(page,active):
 page.evaluate("""flag=>{const s=document.querySelector('#layered-stage'),p=document.querySelector('#probe-plate');s.toggleAttribute('data-flat-probe',flag);p.hidden=!flag;}""",active)
def run(b,shape,w,h,dpr):
 page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script(GATE);page.add_init_script('('+INIT+')()');errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 row={'shape':shape,'viewport':[w,h,dpr],'valid':False,'windows':[],'errors':errors}
 try:
  page.goto(f'http://127.0.0.1:{S.server_port}/?{QUERY}',wait_until='domcontentloaded',timeout=120000);page.wait_for_function(READY,timeout=90000)
  assert R['artifact']['revision'] in page.locator('script[type=module]').last.get_attribute('src')
  page.evaluate("""()=>{for(const e of [...document.querySelectorAll('pre')].filter(x=>x.textContent.startsWith('RENDER PROFILE')).concat(document.getElementById('temporary-fps')||[]))e.style.setProperty('display','none','important')}""")
  park_pointer(page);page.wait_for_timeout(800);page.add_style_tag(content=STYLE)
  page.evaluate("document.getAnimations().forEach(a=>a.pause())");page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
  # Capture a single frozen backdrop with player hidden. The screenshot is
  # actual rendered device pixels, not a resampled approximation.
  page.evaluate("document.querySelector('#layered-stage').setAttribute('data-flat-hide-avatar','')")
  page.wait_for_timeout(150);path=A.out/f'{shape}-native-frozen.png';bg=capture(page,A.out,shape+'-native-frozen')
  assert abs(bg.width-w*dpr)<=1 and abs(bg.height-h*dpr)<=1
  image='data:image/png;base64,'+base64.b64encode(path.read_bytes()).decode()
  page.evaluate("""async src=>{const s=document.querySelector('#layered-stage'),r=s.getBoundingClientRect(),im=new Image();im.id='probe-plate';im.src=src;await im.decode();im.setAttribute('aria-hidden','true');
 Object.assign(im.style,{position:'absolute',left:-r.left+'px',top:-r.top+'px',width:im.naturalWidth/devicePixelRatio+'px',height:im.naturalHeight/devicePixelRatio+'px',objectFit:'fill',transform:'none',pointerEvents:'none',zIndex:'0'});im.hidden=true;s.prepend(im);}""",image)
  flat(page,True);page.wait_for_timeout(150)
  row['plateGeometry']=page.evaluate("""()=>{const p=document.querySelector('#probe-plate'),s=document.querySelector('#layered-stage');return {rect:p.getBoundingClientRect().toJSON(),stage:s.getBoundingClientRect().toJSON(),width:p.naturalWidth,height:p.naturalHeight,dpr:devicePixelRatio,viewport:[innerWidth,innerHeight]}}""")
  y=capture(page,A.out,shape+'-flat-frozen');row['samePose']=diff(bg,y)
  flat(page,False);page.wait_for_timeout(100);z=capture(page,A.out,shape+'-native-restored');row['restoration']=diff(bg,z)
  assert row['samePose']['mean']<.25 and row['samePose']['fractionAbove10']<.005 and row['restoration']['mean']<.05,row
  page.evaluate("document.querySelector('#layered-stage').removeAttribute('data-flat-hide-avatar');window.freezeAuthoredFrame=false;document.getAnimations().forEach(a=>a.play())")
  row['ready']=state(page);assert valid(row['ready'])
  modes=['native','flat','flat','native'] if shape=='high' else ['flat','native','native','flat']
  for mode in modes:
   flat(page,mode=='flat');park_pointer(page);page.wait_for_timeout(500);before=state(page)
   idle=page.evaluate(WINDOW,{'duration':4000,'move':False});m=trusted_window(page,5000);after=state(page)
   q={'mode':mode,'idle':stats(idle['gaps'],idle['elapsed']),'moving':stats(m['gaps'],m['elapsed']),'input':m['delivered'],'untrusted':m['untrusted'],'before':before,'after':after}
   row['windows'].append(q)
   print(shape,mode,q['idle'],q['moving'],'visible',before['visible'],after['visible'],'source paint change',sum(r['sourcePaints'] for r in after['regions'])-sum(r['sourcePaints'] for r in before['regions']),flush=True)
   assert valid(before) and valid(after) and q['idle']['sample_ok'] and q['moving']['sample_ok'] and q['input']>0 and q['untrusted']==0 and after['player'],q
   assert (after['visible']<=5 and after['plate']) if mode=='flat' else after['visible']>=100,q
   assert sum(r['sourcePaints'] for r in after['regions'])>sum(r['sourcePaints'] for r in before['regions']),q
  flat(page,False);page.evaluate("document.querySelector('#probe-plate').remove()");assert valid(state(page)) and not errors
  row['valid']=True
 except Exception as e:row['error']=str(e)[:4000]
 finally:
  R['samples'].append(row);(A.out/'results.json').write_text(json.dumps(R,indent=2)+'\n');print(shape,'same pose',row.get('samePose'),'valid',row['valid'],row.get('error','')[:1000],flush=True);page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');R['chrome']=b.version;R['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo')['gpu']
  for shape,w,h,dpr in [('high',1536,791,2.5),('compact',1280,720,2)]:run(b,shape,w,h,dpr)
  b.close()
finally:S.shutdown();S.server_close()
assert len(R['samples'])==2 and all(r['valid'] for r in R['samples'])
