"""Validate broad static native plates without any dynamic scene copies."""
import argparse,json
from io import BytesIO
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright,expect
from check_native_bistro_fidelity import GATE,diff
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT,trusted_window,stats as frame_stats
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='47a46c39e4a4',info
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite&canvas2d=scene&kitchenComposite=flat&measure=bistro-dirty'
def state(page):
 return page.evaluate("""()=>{const s=document.querySelector('#layered-stage');return {band:s.nativeStaticBandStats?.()??null,mode:s.dataset.sceneV2,kitchen:s.dataset.kitchenPresentation,hidden:s.querySelectorAll('[data-scene-v2-source]').length,player:!s.querySelector('#layered-player').hidden}}""")
def run(browser,shape,w,h,dpr,mode):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.add_init_script(GATE);page.add_init_script('('+INIT+')()')
 row={'shape':shape,'mode':mode,'errors':errors}
 try:
  page.goto(f'http://127.0.0.1:{server.server_port}/?{query}'+('&debug=static-native-bands' if mode=='bands' else ''),wait_until='domcontentloaded',timeout=120000)
  page.wait_for_function("()=>{const s=document.querySelector('#layered-stage');return s.dataset.sceneV2==='native-fallback'&&s.dataset.scenePainted==='true'&&s.dataset.kitchenPresentation==='settled'&&document.querySelector('#arched-kitchen')?.bistroCompositeStats?.().members===19}",timeout=90000)
  if mode=='bands':page.wait_for_function("()=>document.querySelector('#layered-stage').nativeStaticBandStats()?.done",timeout=45000)
  row['before']=state(page)
  if mode=='bands':assert row['before']['band']['members']-row['before']['band']['plates']>=8,row
  stage=page.locator('#layered-stage');r=stage.bounding_box();point=lambda x,y:(r['x']+x*r['width']/1344,r['y']+y*r['height']/756)
  page.mouse.move(*point(610,410));page.wait_for_function("!document.querySelector('#layered-player').hidden")
  page.wait_for_timeout(500);pacing=trusted_window(page,3000);row['moving']=frame_stats(pacing['gaps'],pacing['elapsed']);row['trustedInput']={k:pacing[k] for k in ('issued','delivered','untrusted')};row['afterMovement']=state(page)
  if mode=='bands':
   assert row['afterMovement']['band']['members']-row['afterMovement']['band']['plates']>=8,row
   assert row['afterMovement']['band']['sourceDraws']==row['before']['band']['sourceDraws'],row
   # Trusted real interactions must still operate through invisible source
   # canvases and native painter anchors. No synthetic direct handlers.
   host=page.locator('#daily-deep-dive');t=host.locator('.trigger').bounding_box();page.mouse.move(t['x']+t['width']/2,t['y']+t['height']/2);expect(host.locator('dialog')).to_be_visible(timeout=15000)
   page.mouse.move(*point(1020,550));expect(host.locator('dialog')).to_be_hidden(timeout=15000)
   before=stage.evaluate("s=>Number(s.dataset.pondFeeds||0)");page.mouse.click(*point(298,574));page.wait_for_function("n=>Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)===n",arg=before+1)
   page.mouse.click(*point(255,463));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='playing'",timeout=15000)
   page.mouse.move(*point(800,570));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='idle'",timeout=15000)
   page.wait_for_timeout(1100)
   page.wait_for_function("()=>document.querySelector('#layered-stage').nativeStaticBandStats()?.done",timeout=30000)
   row['afterInteractions']=state(page);row['trustedMenuPondWii']=True
   assert row['afterInteractions']['band']['members']>0,row
   page.evaluate("document.getAnimations().forEach(a=>a.pause())")
   page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
   shot=lambda name:Image.open(BytesIO(page.screenshot(path=str(a.out/f'{shape}-{name}.png'),scale='device',timeout=60000))).convert('RGB')
   x=shot('bands');stage.evaluate('s=>s.inspectNativeStaticBands()');page.wait_for_timeout(120);y=shot('native')
   row['diff']=diff(x,y);row['restored']=state(page)
   assert row['restored']['band']['members']==0 and row['restored']['hidden']==0 and row['restored']['player'],row
   assert row['diff']['mean']<.25 and row['diff']['fractionAbove10']<.025,row
  assert not errors,errors;row['valid']=True
 except Exception as e:
  row.update(valid=False,error=str(e))
  try:row['failureState']=state(page)
  except Exception:pass
 finally:
  result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n')
  print(shape,mode,'moving',row.get('moving'),'visual',row.get('diff'),'before',row.get('before'),'error',str(row.get('error',''))[:2000],flush=True);page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');result['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo').get('gpu',{})
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   for mode in (['native','bands'] if shape=='windows' else ['bands','native']):run(b,shape,w,h,dpr,mode)
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==4 and all(s['valid'] for s in result['samples']),[(s['shape'],s['mode'],s['valid']) for s in result['samples']]
