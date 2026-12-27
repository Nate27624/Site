"""Equal actual authored source/pose replay; work counters, never physical FPS."""
import argparse,json,statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--baseline',type=Path,required=True);p.add_argument('--candidate',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
servers=[server_for(p.resolve()) for p in (a.baseline,a.candidate)]
result={'baseline':artifact(a.baseline),'candidate':artifact(a.candidate),'softwareGL':True,'profile':'same-pose source replay, scheduler held','samples':[]}
INIT='''(()=>{const raf=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window),pending=new Set();let hold=false;
 window.requestAnimationFrame=fn=>{if(hold)return 0;let id=raf(t=>{pending.delete(id);if(!hold)fn(t)});pending.add(id);return id};
 window.cancelAnimationFrame=id=>{pending.delete(id);cancel(id)};
 window.__holdSceneRAF=()=>{hold=true;for(const id of pending)cancel(id);pending.clear()};
})()'''
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for name,server in zip(('baseline','candidate'),servers):
   page=browser.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5);page.add_init_script(INIT);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab',wait_until='domcontentloaded',timeout=120000)
   page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=120000)
   page.wait_for_timeout(600)
   data=page.evaluate('''async()=>{
    const s=document.querySelector('#layered-stage');window.__holdSceneRAF();
    for(const a of document.getAnimations()){a.pause();a.currentTime=0;}
    await Promise.resolve();s.realmDiagnosticDraw();
    const groups=[['sky-city'],['star-dial'],['west-isle','east-isle','sakura-isle'],['sky-city','star-dial','west-isle','east-isle','sakura-isle','windmill','orrery']];
    const output=[];
    for(const ids of groups){
     const samples=[];
     // Each source receives exactly the same changing authored pose in both artifacts.
     for(let i=0;i<24;i++){
      const t=1+i*.137;
      s.realmDiagnosticPaint(ids,t,100);await Promise.resolve();const r=s.realmDiagnosticDraw();
      samples.push({t,uploads:r.uploads,uploadPixels:r.uploadPixels,vertexBytes:r.vertexBytes,vertexUpdates:r.vertexUpdates,drawCalls:r.drawCalls});
     }
     output.push({ids,samples});
    }
    return {groups:output,active:s.sceneV2Stats().active,failure:s.sceneV2Stats().failure};
   }''')
   result['samples'].append({'artifact':name,'data':data,'errors':errors.copy()});a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n')
   assert data['active'] and not data['failure'] and not errors,data
   for g in data['groups']:
    print(name,g['ids'],{k:statistics.median(x[k] for x in g['samples']) for k in ('uploads','uploadPixels','vertexBytes','drawCalls')},flush=True)
   page.close()
  browser.close()
finally:
 for server in servers:server.shutdown();server.server_close()
