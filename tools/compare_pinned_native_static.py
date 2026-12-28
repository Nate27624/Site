"""Paired ordinary-use measurements of the pinned public Mac-approved preview
and an intentional native static candidate. No forced GPU, fake OS or FPS cap.
The public and local origins differ: report cold/warm readiness separately,
and compare only settled idle/movement timings, not network startup latency.
"""
import argparse,json,platform,statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT,WINDOW,trusted_window,park_pointer,stats,startup_check

P=argparse.ArgumentParser()
P.add_argument('--root',type=Path,required=True)
P.add_argument('--out',type=Path,required=True)
A=P.parse_args();A.out.mkdir(parents=True,exist_ok=True)
C=artifact(A.root);S=server_for(A.root.resolve())
PINNED='https://nate27624.github.io/Site/next/'
BASE='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat'
EXTRA='&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source'
URLS={'pinned':PINNED+'?'+BASE+'&batch=scene-v2-sharp-gpu-composite','candidate':f'http://127.0.0.1:{S.server_port}/?'+BASE+EXTRA+'&batch=scene-v2-static-native'}
R={'candidate':C,'pinnedRevision':'e48ddd3732e8','publicAndLocalOriginsDiffer':True,'physicalDeviceVerified':False,'host':platform.platform(),'samples':[]}
def snapshot(page):
 return page.evaluate(r"""()=>{const s=document.querySelector('#layered-stage'),p=s.sceneV2Stats?.(),canv=[...s.querySelectorAll('canvas')].filter(c=>!c.hidden&&c.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&c.getBoundingClientRect().width>0);
 return {module:[...document.scripts].find(x=>/main\.[0-9a-f]+\.js/.test(x.src))?.src,mode:s.dataset.sceneV2,scenePainted:s.dataset.scenePainted,profile:p?.mode??null,backend:p?.backend??null,graphPrepares:p?.graphPrepares??null,reason:p?.failure??null,surfaces:canv.length,canvasPixels:canv.reduce((n,c)=>n+c.width*c.height,0),static:s.staticEffectCoordinatorStats?.()??null,kitchen:s.kitchenPresentationProgress??null,marks:Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,e.startTime]))}}""")
def run(b,shape,w,h,dpr,kind,rep):
 ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr)
 ctx.add_init_script('('+INIT+')()');page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 row={'shape':shape,'kind':kind,'rep':rep,'errors':errors}
 try:
  for nav in ('cold','warm'):
   page.goto(URLS[kind],wait_until='domcontentloaded',timeout=120000)
   page.wait_for_function("""()=>{const s=document.querySelector('#layered-stage');return s?.dataset.roomPainted==='true'&&!!document.querySelector('#arched-kitchen [data-kitchen-part=gateway-stonework]')&&Object.values(s.furnitureLoadStats?.()??{}).every(f=>f.status==='ready')}""",timeout=120000)
   page.wait_for_function("""()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&['active','native-fallback','native-static'].includes(s.dataset.sceneV2)}""",timeout=120000)
   if kind=='candidate':
    page.wait_for_function("""()=>{const s=document.querySelector('#layered-stage');return s.staticEffectCoordinatorStats?.()?.regions?.length===5&&s.staticEffectCoordinatorStats().sourceOwners===52&&s.kitchenPresentationProgress?.earlyDirect===35}""",timeout=30000)
   ss=snapshot(page);row[nav]={'state':ss,'startup':startup_check(page)}
   rev=R['pinnedRevision'] if kind=='pinned' else C['revision']
   assert f'main.{rev}.js' in ss['module'],ss['module']
   if kind=='candidate':assert ss['mode']=='native-static' and ss['graphPrepares']==0,ss
  # Both origins get an identical parked, then trusted-mouse sample after
  # complete scene readiness and warmed assets. Never include debug overlays.
  page.wait_for_timeout(1000);park_pointer(page)
  i=page.evaluate(WINDOW,{'duration':4000,'move':False})
  m=trusted_window(page,5000);row['idle']=stats(i['gaps'],i['elapsed']);row['moving']=stats(m['gaps'],m['elapsed'])
  row['moving'].update(delivered=m['delivered'],untrusted=m['untrusted'],issued=m['issued'])
  row['end']=snapshot(page);assert m['delivered']>0 and m['untrusted']==0
  assert not errors,errors;row['valid']=True
 except Exception as e:
  row.update(valid=False,error=str(e))
  try:row['failureState']=snapshot(page)
  except Exception:pass
 finally:
  R['samples'].append(row);(A.out/'results.json').write_text(json.dumps(R,indent=2)+'\n')
  print(shape,kind,rep,row.get('valid'),row.get('warm',{}).get('state',{}).get('mode'),row.get('idle'),row.get('moving'),str(row.get('error',''))[:500],flush=True);ctx.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');R['browser']=b.version;R['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo').get('gpu',{})
  for shape,w,h,dpr in [('high',1536,791,2.5),('compact',1280,720,2)]:
   for rep,kind in enumerate(('pinned','candidate','candidate','pinned')):run(b,shape,w,h,dpr,kind,rep)
  b.close()
finally:S.shutdown();S.server_close()
assert len(R['samples'])==8 and all(s['valid'] for s in R['samples']),[(s['shape'],s['kind'],s['valid']) for s in R['samples']]
