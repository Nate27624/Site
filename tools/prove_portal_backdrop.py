"""Real portal painter proof: exact fixed phases, live interaction and native restore."""
import argparse,json,statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT,trusted_window
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--accelerated',action='store_true');a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
server=server_for(a.root.resolve());result={'artifact':artifact(a.root),'physicalDeviceVerified':False,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&debug=1'
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome',args=[] if a.accelerated else ['--enable-unsafe-swiftshader'])
  for label,w,h,dpr in [('compact',1280,720,2),('windows',1536,791,2.5)]:
   page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script('('+INIT+')()');errors=[];page.on('pageerror',lambda e:errors.append(str(e)));row={'shape':label,'errors':errors}
   try:
    batch='scene-v2-sharp-gpu-static-portal'+('' if a.accelerated else '-lab')
    page.goto(f'http://127.0.0.1:{server.server_port}/?{query}&batch={batch}',wait_until='domcontentloaded',timeout=120000)
    stage=page.locator('#layered-stage')
    page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='active' && document.querySelector('#layered-stage')?.portalBackdropStats?.().conceptReady",timeout=90000)
    before=stage.evaluate('s=>s.portalBackdropStats()')
    t=trusted_window(page,6000)
    after=stage.evaluate('s=>s.portalBackdropStats()')
    row['live']={'before':before,'after':after,'fps':len(t['gaps'])*1000/t['elapsed']}
    assert after['uses']>before['uses'] and after['builds']==before['builds'],row
    row['proof']=stage.evaluate('s=>s.portalBackdropProof()')
    pairs=row['proof']['pairs'];assert all(x['mean']<=.12 and x['fractionAbove10']<=.001 and x['alpha']<=2 for x in pairs),pairs
    d=row['proof']['durations'];row['localPainterRatio']=statistics.mean(x['ms'] for x in d if x['retained'])/statistics.mean(x['ms'] for x in d if not x['retained'])
    # Test the actual authored portal hit using masonry's pin geometry.
    pin=page.locator('#arched-kitchen [data-kitchen-part=gateway-stonework]').evaluate("c=>{const r=c.getBoundingClientRect();return [r.x+c.pin.x*r.width/c.width,r.y+c.pin.y*r.height/c.height]}")
    stage.evaluate("s=>s.addEventListener('portal-enter',()=>window.enteredPortal=true,{once:true})")
    page.mouse.click(*pin)
    page.wait_for_function('window.enteredPortal===true',timeout=15000)
    page.wait_for_timeout(3500)
    row['portalClicked']=True
    lost=stage.evaluate("s=>{const gl=s.querySelector('#realm-v2-scene')?.getContext('webgl2'),ext=gl?.getExtension('WEBGL_lose_context');if(!ext)return false;ext.loseContext();return true;}")
    row['lossInjected']=lost
    if lost:
     page.wait_for_function("document.querySelector('#layered-stage').dataset.sceneV2==='native-fallback'",timeout=15000)
     state=stage.evaluate('s=>s.portalBackdropStats()');page.wait_for_timeout(1000)
     row['nativeAnimated']=stage.evaluate('s=>s.portalBackdropStats().uses')>state['uses'];assert row['nativeAnimated']
    assert not errors,errors;row['valid']=True
   except Exception as e:row.update(valid=False,error=str(e))
   finally:
    result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');print(label,row.get('valid'),row.get('error'),row.get('live'),row.get('proof'),flush=True);page.close()
  b.close()
finally:server.shutdown();server.server_close()
assert all(s['valid'] for s in result['samples'])
