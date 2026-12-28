"""Check native static startup through cold visits and repeated warm reloads.

Capture actual state at each readiness milestone and retain failures instead
of substituting retries. This is hosted Chrome, not a physical laptop.
No renderer, motion, device policy, cache or live deployment changes.
"""
import argparse,json,platform
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT,stats
P=argparse.ArgumentParser();P.add_argument('--root',type=Path,required=True);P.add_argument('--out',type=Path,required=True);A=P.parse_args()
A.out.mkdir(parents=True,exist_ok=True);S=server_for(A.root.resolve())
R={'artifact':artifact(A.root),'host':platform.platform(),'physicalDeviceVerified':False,'visits':[]}
QUERY='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&batch=scene-v2-static-native'
READY="""()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&s.staticEffectCoordinatorStats?.()?.regions.every(r=>r.members>0)&&s.kitchenPresentationProgress?.earlyDirect===35}"""
OBS="""()=>{window.startupStates=[];window.glAttempts=0;const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...a){if(k==='webgl'||k==='webgl2')window.glAttempts++;return get.call(this,k,...a)};
 const setup=()=>{const s=document.querySelector('#layered-stage');if(!s)return false;
 const attr=['data-foundation','data-room-painted','data-scene-painted','data-kitchen-ready','data-furniture-ready','data-kitchen-presentation','data-scene-v2'];
 const snapshot=()=>window.startupStates.push({t:performance.now(),state:Object.fromEntries(attr.map(k=>[k,s.getAttribute(k)]))});
 snapshot();const obs=new MutationObserver(snapshot);obs.observe(s,{attributes:true,attributeFilter:attr});return true;};
 if(!setup()){const obs=new MutationObserver(()=>{if(setup())obs.disconnect()});obs.observe(document,{subtree:true,childList:true});}
}"""
def state(page):
 return page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),t=window.__realmTrace;
 const marks=performance.getEntriesByType('mark').filter(e=>e.name.startsWith('realm')).map(e=>({name:e.name,t:e.startTime}));
 const images=[...s.querySelectorAll('img')].filter(e=>!e.complete||!e.naturalWidth).map(e=>({id:e.id,src:e.getAttribute('src'),complete:e.complete,natural:e.naturalWidth}));
 const unpainted=[...s.children].filter(e=>e.id.startsWith('layered-')&&e.tagName==='CANVAS').map(e=>({id:e.id,ready:!!s.realmVisualReady?.(e.id.slice(8)),awaiting:e.dataset.awaitingPaint||null,hidden:e.hidden,visibility:getComputedStyle(e).visibility,w:e.width,h:e.height})).filter(e=>!e.ready||e.awaiting);
 return {time:performance.now(),stage:{...s.dataset},milestones:window.startupStates,marks,images,unpainted,foundationReady:s.realmFoundationPartsReady?.(),scene:s.sceneV2Stats?.(),static:s.staticEffectCoordinatorStats?.(),early:s.kitchenPresentationProgress,glAttempts:window.glAttempts,gaps:t.gaps.slice(),long:t.long.slice(),nav:performance.getEntriesByType('navigation').map(e=>({transfer:e.transferSize,dcl:e.domContentLoadedEventEnd,load:e.loadEventEnd,response:e.responseEnd,type:e.type}))};}""")
def visit(page,shape,index):
 errs=[];failed=[];console=[]
 def on_error(e):errs.append(str(e))
 def on_failed(r):failed.append({'url':r.url,'why':r.failure})
 def on_console(e):
  if e.type=='error':console.append(e.text)
 page.on('pageerror',on_error);page.on('requestfailed',on_failed);page.on('console',on_console)
 row={'shape':shape,'index':index,'cache':'cold' if index==0 else 'warm-reload','valid':False,'errors':errs,'requestFailed':failed,'consoleErrors':console}
 try:
  if index==0:page.goto(f'http://127.0.0.1:{S.server_port}/?{QUERY}',wait_until='domcontentloaded',timeout=120000)
  else:page.reload(wait_until='domcontentloaded',timeout=120000)
  page.wait_for_function(READY,timeout=90000)
  data=state(page);row['state']=data
  assert R['artifact']['revision'] in page.locator('script[type=module]').last.get_attribute('src')
  assert data['glAttempts']==0 and data['scene']['nativeSelected'] and data['static']['sourceOwners']==52 and not errs and not failed
  elapsed=data['time'];row['frames']=stats(data['gaps'],elapsed);row['longestTask']=max([e['duration'] for e in data['long']]+[0])
  row['valid']=True
 except Exception as e:
  row['error']=str(e)[:4000]
  try:row['state']=state(page);page.screenshot(path=str(A.out/f'{shape}-{index}-failed.png'),scale='device',timeout=30000)
  except Exception as err:row['stateError']=str(err)
 finally:
  page.remove_listener('pageerror',on_error);page.remove_listener('requestfailed',on_failed);page.remove_listener('console',on_console)
  R['visits'].append(row);(A.out/'results.json').write_text(json.dumps(R,indent=2)+'\n')
  d=row.get('state',{});print(shape,index,row['valid'],'readyMs',d.get('time'),'marks',d.get('marks'),'maxGap',max(d.get('gaps',[0]) or [0]),'error',row.get('error','')[:1000],flush=True)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');R['chrome']=b.version;R['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo')['gpu']
  for shape,w,h,dpr in [('high',1536,791,2.5),('compact',1280,720,2)]:
   page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script('('+INIT+')()');page.add_init_script('('+OBS+')()')
   for i in range(6):visit(page,shape,i)
   page.close()
  b.close()
finally:S.shutdown();S.server_close()
assert len(R['visits'])==12 and all(r['valid'] for r in R['visits'])
