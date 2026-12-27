"""Fault-injection only: verify prepared conversion under repeated short idle deadlines.

This is a scheduler behavior check, not a benchmark or a physical Windows claim.
"""
import argparse,json,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for

p=argparse.ArgumentParser(description=__doc__);p.add_argument('--baseline',type=Path,required=True);p.add_argument('--candidate',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
a.out.parent.mkdir(parents=True,exist_ok=True)
INIT="""(()=>{
 const real=window.requestIdleCallback.bind(window);
 window.shortIdle={enabled:true,calls:0};
 window.requestIdleCallback=(callback,options)=>real(deadline=>{
   const s=document.querySelector('#layered-stage');
   if(window.shortIdle.enabled&&s?.dataset.kitchenPresentation==='settling'&&s.kitchenPresentationProgress?.encoded===1){
      window.shortIdle.calls++;
      callback({didTimeout:false,timeRemaining:()=>0});
   }else callback(deadline);
 },options);
})()"""
STATE="""()=>{const s=document.querySelector('#layered-stage'),p=document.querySelector('#layered-player');return {mode:s?.dataset.sceneV2,kitchen:s?.dataset.kitchenPresentation,progress:s?.kitchenPresentationProgress??null,injected:window.shortIdle?.calls,pointer:!!p&&!p.hidden&&getComputedStyle(p).visibility!=='hidden',revision:document.documentElement.dataset.realmBuild}}"""
out={'physicalDeviceVerified':False,'faultInjection':True,'samples':[]}
with sync_playwright() as pw:
 for label,root in [('baseline',a.baseline.resolve()),('candidate',a.candidate.resolve())]:
  server=server_for(root)
  row={'role':label,'artifact':artifact(root),'errors':[]};out['samples'].append(row)
  browser=pw.chromium.launch(channel='chrome')
  try:
   page=browser.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5)
   page.add_init_script(INIT);page.on('pageerror',lambda e:row['errors'].append(str(e)))
   page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite&canvas2d=scene',wait_until='domcontentloaded',timeout=120000)
   page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='native-fallback'&&document.querySelector('#layered-stage')?.kitchenPresentationProgress?.encoded===1",timeout=120000)
   page.mouse.move(400,490);page.wait_for_timeout(4200)
   before=page.evaluate(STATE);row['shortDeadlines']=before
   assert before['mode']=='native-fallback' and before['injected']>0 and before['kitchen']=='settling',before
   if label=='candidate':
    assert before['progress']['converted']>1 and (not before['progress'].get('timing') or before['progress']['timing']['preparedBackstops']>0) and before['progress']['encoded']==1,before
   else:assert before['progress']['converted']==1,before
   # Real pointer events interrupt any outstanding decode. After the first
   # event, the actual application should not install further images.
   page.mouse.move(650,470);page.wait_for_timeout(50)
   moving_start=page.evaluate(STATE);row['movingStart']=moving_start
   start=time.monotonic()
   i=0
   while time.monotonic()-start<2.5:
    page.mouse.move(600+(i%5)*23,460+(i%7)*7);i+=1;page.wait_for_timeout(70)
   moving_end=page.evaluate(STATE);row['movingEnd']=moving_end
   assert moving_end['progress']['converted']==moving_start['progress']['converted'] and moving_end['pointer'],(moving_start,moving_end)
   page.evaluate('window.shortIdle.enabled=false')
   page.wait_for_function("document.querySelector('#layered-stage')?.dataset.kitchenPresentation==='settled'",timeout=120000)
   settled=page.evaluate(STATE);row['settled']=settled
   assert settled['progress']['converted']==36 and settled['progress']['packed']==35 and settled['progress']['encoded']==1 and settled['progress']['skipped']==0 and not row['errors'],row
   print(label,json.dumps(row),flush=True)
  except Exception:
   try:row['failure']=page.evaluate(STATE)
   except Exception:pass
   raise
  finally:
   browser.close();server.shutdown();server.server_close();a.out.write_text(json.dumps(out,indent=2)+'\n')
