"""Exact source alpha sampling and trusted pointer mask proof, same artwork
and rendering route; hosted Windows software fallback, not physical FPS."""
import argparse,json,math
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from check_native_bistro_fidelity import GATE
import benchmark_scene as bench
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='77b4e5e1e6f3',info
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&debug=1'
points=[(340,395),(440,378),(555,404),(480,446),(437,438),(900,400),(975,360),(1052,390),(1160,380),(1000,427),(475,426)]
def route(rect,elapsed):
 q=(elapsed/5)%1*(len(points)-1);i=min(len(points)-2,math.floor(q));f=q-i
 x=points[i][0]*(1-f)+points[i+1][0]*f;y=points[i][1]*(1-f)+points[i+1][1]*f
 return rect['x']+x*rect['width']/1344,rect['y']+y*rect['height']/756
bench.pointer_route=route
def state(page):
 return page.evaluate("""()=>{const s=document.querySelector('#layered-stage');return {mode:s.dataset.sceneV2,alpha:s.alphaPlaneStats?.(),depth:s.playerDepthProfile?.(),marks:Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,e.startTime]))}}""")
def run(browser,shape,w,h,dpr,mode):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script(GATE);page.add_init_script('('+bench.INIT+')()');errors=[];console=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:console.append(m.text) if m.type=='error' else None);row={'shape':shape,'mode':mode,'errors':errors,'consoleErrors':console}
 try:
  page.goto(f'http://127.0.0.1:{server.server_port}/?{query}&depth='+('offline-alpha' if mode=='prepared' else 'watch-idle'),wait_until='domcontentloaded',timeout=120000)
  page.wait_for_function("()=>{const s=document.querySelector('#layered-stage');return s.dataset.sceneV2==='native-fallback'&&s.dataset.scenePainted==='true'&&s.dataset.kitchenPresentation==='settled'}",timeout=90000)
  if mode=='prepared':page.wait_for_function("document.querySelector('#layered-stage').alphaPlaneStats().packReady===true",timeout=30000)
  row['ready']=state(page)
  stage=page.locator('#layered-stage');rect=stage.bounding_box();point=lambda x,y:(rect['x']+x*rect['width']/1344,rect['y']+y*rect['height']/756)
  page.mouse.move(*point(340,395));page.wait_for_function("!document.querySelector('#layered-player').hidden")
  first=bench.trusted_window(page,5000);row['firstMovement']=bench.stats(first['gaps'],first['elapsed']);row['afterFirst']=state(page)
  page.mouse.move(*point(800,560));page.wait_for_timeout(1500)
  second=bench.trusted_window(page,5000);row['movement']=bench.stats(second['gaps'],second['elapsed']);row['afterMovement']=state(page)
  if mode=='prepared':
   row['sourceProof']=stage.evaluate('s=>s.preparedDepthAlphaProof()');assert len(row['sourceProof'])==6,row['sourceProof']
   assert row['afterMovement']['alpha']['preparedSamples']>10,row
   row['pointerProof']=[]
   for x,y in points[:10]:
    page.mouse.move(*point(x,y));page.wait_for_timeout(120)
    page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
    v=stage.evaluate('s=>s.preparedDepthMaskProof()')
    page.evaluate("window.freezeAuthoredFrame=false")
    if v:row['pointerProof'].append(dict(point=[x,y],**v))
   assert sum(x['covered']>0 for x in row['pointerProof'])>=3,row['pointerProof']
   # Both source alpha classification and actual visible pointer stencil
   # must remain effectively identical, not merely average image RGB.
   assert all(x['levelChanged']<.005 and x['levelBig']==0 for x in row['sourceProof']),row['sourceProof']
   assert all(x['changed']<=54 and x['large']==0 and x['overlap']==x['referenceOverlap'] for x in row['pointerProof']),row['pointerProof']
  assert not errors,errors;row['valid']=True
 except Exception as e:
  row.update(valid=False,error=str(e))
  try:row['failureState']=state(page)
  except Exception:pass
 finally:
  result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');print(shape,mode,row.get('firstMovement'),row.get('movement'),row.get('afterMovement'),row.get('sourceProof'),row.get('pointerProof'),str(row.get('error',''))[:1200],flush=True);page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome')
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   for mode in (['native','prepared'] if shape=='windows' else ['prepared','native']):run(b,shape,w,h,dpr,mode)
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==4 and all(r['valid'] for r in result['samples'])
