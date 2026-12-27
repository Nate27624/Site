"""Exercise the visible image decode race on actual hosted Chrome."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='72f18669a179',info
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source'
state="""()=>{const s=document.querySelector('#layered-stage'),im=document.querySelector('#layered-sofa');return {forced:window.furnitureForced??0,ready:s.dataset.furnitureReady,error:s.dataset.furnitureError??null,painted:s.dataset.scenePainted,loads:s.furnitureLoadStats(),sofa:[im.naturalWidth,im.naturalHeight,im.complete],marks:Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,e.startTime]))}}"""
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome')
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   for injected in (False,True):
    page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);errors=[];console=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:console.append(m.text) if m.type=='error' else None)
    if injected:page.add_init_script("""(()=>{const decode=HTMLImageElement.prototype.decode;window.furnitureForced=0;HTMLImageElement.prototype.decode=function(){if(this.id==='layered-sofa'&&!window.furnitureForced){window.furnitureForced++;this.removeAttribute('src');return Promise.reject(new Error('Injected visible sofa decode cancellation'));}return decode.call(this)}})()""")
    row={'shape':shape,'injected':injected,'errors':errors,'consoleErrors':console}
    try:
     page.goto(f'http://127.0.0.1:{server.server_port}/?{query}',wait_until='domcontentloaded',timeout=120000)
     page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=90000)
     r=page.evaluate(state);row['state']=r
     assert r['ready']=='true' and r['painted']=='true' and r['error'] is None and all(x['status']=='ready' for x in r['loads'].values()),r
     assert r['sofa']==[878,346,True] and r['forced']==int(injected),r
     if injected:assert r['loads']['sofa']['attempts']==2 and 'Injected' in r['loads']['sofa']['lastError'],r
     assert not errors,errors;row['valid']=True
    except Exception as e:
     row.update(valid=False,error=str(e))
     try:row['failureState']=page.evaluate(state)
     except Exception:pass
    finally:
     result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');print(shape,injected,row.get('valid'),row.get('state'),row.get('error'),flush=True);page.close()
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==4 and all(x['valid'] for x in result['samples'])
