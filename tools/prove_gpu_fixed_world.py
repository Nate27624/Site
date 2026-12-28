"""Compare one 19-body prepared texture upload with original GPU priming and prove the final pixels."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from check_native_bistro_fidelity import GATE
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT,trusted_window,stats as frame_stats
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--accelerated',action='store_true');a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='4ebf026aa7d6',info
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&debug=1'
def state(page):
 return page.evaluate("""()=>{const s=document.querySelector('#layered-stage');return {scene:s.sceneV2Stats(),mode:s.dataset.sceneV2,resource:performance.getEntriesByType('resource').filter(e=>e.name.includes('gpu-fixed-world.webp')).length,proof:s.sceneV2PreparedSheetProof?.()??null}}""")
def run(browser,shape,w,h,dpr,mode):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script(GATE);page.add_init_script('('+INIT+')()');errors=[];page.on('pageerror',lambda e:errors.append(str(e)));row={'shape':shape,'mode':mode,'errors':errors}
 try:
  batch=('scene-v2-sharp-gpu-fixed-world' if mode=='sheet' else 'scene-v2-sharp-gpu-fixed-world-control')+('' if a.accelerated else '-lab')
  page.goto(f'http://127.0.0.1:{server.server_port}/?{query}&batch={batch}',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='active'",timeout=90000)
  stage=page.locator('#layered-stage');row['ready']=state(page)
  def check(s,initial=False):
   p=s['proof'];r=s['scene']['retained']
   assert s['resource']==1 and r['sharedUploads']==1 and r['sharedBodyUploadsAvoided']==19 and len(p)==19,s
   assert all(v['max']<=1 and v['alpha']==0 and v['uploadedRevision']==v['revision'] for v in p),p
   if initial:assert all(v['unchanged'] for v in p),p
  if mode=='sheet':check(row['ready'],True)
  else:assert row['ready']['resource']==0 and row['ready']['scene']['retained']['sharedUploads']==0
  page.mouse.move(w*.5,h*.5)
  page.wait_for_function("!document.querySelector('#layered-player').hidden")
  move=trusted_window(page,3500);row['moving']=frame_stats(move['gaps'],move['elapsed'])
  def framebuffer(name):
   page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
   f=stage.evaluate('s=>s.sceneV2PreparedFramebufferProof()');row[name]=f
   page.evaluate('window.freezeAuthoredFrame=false')
   assert f and f['mean']<=.03 and f['max']<=2 and f['alpha']==0 and f['comparedMembers']+f['nativeRevisionMembers']==19,f
   if name=='startupFramebuffer':assert f['comparedMembers']==19,f
   else:assert f['nativeRevisionMembers']>=2,f
  if mode=='sheet':framebuffer('startupFramebuffer')
  def point(x,y):
   r=stage.bounding_box();return r['x']+r['width']*x/1344,r['y']+r['height']*y/756
  page.mouse.click(*point(255,463));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='playing'",timeout=25000)
  page.mouse.move(*point(800,570));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='idle'",timeout=20000)
  n=stage.evaluate("s=>Number(s.dataset.pondFeeds||0)");page.mouse.click(*point(298,574));page.wait_for_function("n=>Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)===n",arg=n+1)
  stage.evaluate("s=>s.addEventListener('open-mailbox',()=>window.openedMailbox=true,{once:true})")
  page.mouse.click(*point(733,675));page.wait_for_function("window.openedMailbox===true",timeout=10000)
  page.keyboard.press('Escape');page.wait_for_timeout(150);row['afterInteractions']=state(page)
  if mode=='sheet':check(row['afterInteractions']);framebuffer('afterInteractionsFramebuffer')
  page.evaluate("document.querySelector('#realm-v2-scene').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
  page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='native-fallback'",timeout=15000)
  assert stage.locator('[data-scene-v2-source]').count()==0
  page.mouse.move(*point(600,420));page.wait_for_function("!document.querySelector('#layered-player').hidden")
  assert not errors,errors;row['valid']=True
 except Exception as e:
  row.update(valid=False,error=str(e))
  try:row['failureState']=state(page)
  except Exception:pass
 finally:
  result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');print(shape,mode,row.get('moving'),row.get('ready',{}).get('proof'),row.get('valid'),str(row.get('error',''))[:1000],flush=True);page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');result['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo').get('gpu',{})
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   for mode in (['control','sheet'] if shape=='windows' else ['sheet','control']):run(b,shape,w,h,dpr,mode)
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==4 and all(s['valid'] for s in result['samples']),[(s['shape'],s['valid']) for s in result['samples']]
