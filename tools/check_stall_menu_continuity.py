"""Guard recovery while a real user is already interacting with Daily Dive."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--root',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args()
server=server_for(a.root.resolve())
result={'artifact':artifact(a.root),'softwareGL':True,'physicalDeviceVerified':False,'errors':[]}
a.output.parent.mkdir(parents=True,exist_ok=True)
def save():a.output.write_text(json.dumps(result,indent=2)+'\n')
INIT="""(()=>{window.guardTransitions=[];window.guardInject=false;window.guardStalls=0;let last;
window.guardSample=()=>{const s=document.querySelector('#layered-stage'),p=document.querySelector('#layered-player'),d=document.querySelector('#daily-deep-dive')?.shadowRoot?.querySelector('dialog'),g=d?.querySelector('.dive-guide');
const visible=e=>!!e&&!e.hidden&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).display!=='none'&&Number(getComputedStyle(e).opacity)>0&&e.getBoundingClientRect().width>0;
return {state:s?.dataset.sceneV2??null,menu:d?.open??false,scenePlayer:visible(p),menuAvatar:visible(g)&&!!g?.querySelector('.menu-bot'),player:d?.open?visible(g)&&!!g?.querySelector('.menu-bot'):visible(p),hidden:document.querySelectorAll('[data-scene-v2-source]').length,at:performance.now(),stalls:guardStalls}};
new MutationObserver(()=>{const state=document.querySelector('#layered-stage')?.dataset.sceneV2;if(state&&state!==last){last=state;guardTransitions.push(guardSample());}}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-scene-v2']});
requestAnimationFrame(function slow(){const state=document.querySelector('#layered-stage')?.dataset.sceneV2;if(state==='native-fallback')return;if(state==='active'&&guardInject){const until=performance.now()+180;while(performance.now()<until){};guardStalls++}requestAnimationFrame(slow);});
})()"""
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  try:
   page=browser.new_page(viewport={'width':1024,'height':576},device_scale_factor=1)
   page.on('pageerror',lambda e:result['errors'].append(str(e)))
   page.on('requestfailed',lambda r:result['errors'].append(r.url+' '+str(r.failure)))
   page.add_init_script(INIT)
   page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-safe-lab&canvas2d=scene',wait_until='domcontentloaded',timeout=120000)
   page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
   stage=page.locator('#layered-stage').bounding_box()
   page.mouse.move(stage['x']+stage['width']*480/1344,stage['y']+stage['height']*420/756)
   page.wait_for_function("guardSample().player",timeout=30000)
   result['pointerBefore']=page.evaluate('guardSample()');save()
   trigger=page.locator('#daily-deep-dive').locator('.trigger')
   trigger.wait_for(state='visible',timeout=30000)
   box=trigger.bounding_box()
   page.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2)
   result['hover']=page.evaluate('guardSample()');save()
   try:page.wait_for_function("guardSample().menu&&guardSample().player",timeout=30000)
   except Exception:
    result['waitFailure']=page.evaluate("()=>({sample:guardSample(),transitions:guardTransitions,trigger:document.querySelector('#daily-deep-dive')?.shadowRoot?.querySelector('.trigger')?.getBoundingClientRect().toJSON(),dialog:document.querySelector('#daily-deep-dive')?.shadowRoot?.querySelector('dialog')?.outerHTML.slice(0,600),player:document.querySelector('#layered-player')?.outerHTML.slice(0,600)})");save();raise
   result['before']=page.evaluate('guardSample()');save()
   assert result['before']['state']!='native-fallback',result
   # The real menu is already open, no extra pointer movement until after
   # restoration. Inject only while retained presentation is fully active.
   page.evaluate('window.guardInject=true')
   page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='native-fallback'",timeout=120000)
   result['after']=page.evaluate('guardSample()');result['transition']=page.evaluate('guardTransitions')
   result['stats']=page.evaluate("document.querySelector('#layered-stage').sceneV2Stats()");save()
   assert result['stats']['failure']=='Retained presentation sustained severe frame stalls' and result['stats']['slowFallback']['triggered'], result
   assert result['after']['stalls']>0 and result['after']['hidden']==0,result
   active=[r for r in result['transition'] if r['state']=='active']
   assert len(active)==1 and active[0]['menu'] and active[0]['menuAvatar'],result
   assert result['after']['menu'] and result['after']['menuAvatar'],result
   # Prove the same live dialog can still close normally, and the pointer
   # remains visible after the ordinary scene is restored.
   stage=page.locator('#layered-stage').bounding_box()
   page.mouse.move(stage['x']+stage['width']*.8,stage['y']+stage['height']*.65)
   page.wait_for_function("!guardSample().menu&&guardSample().player",timeout=30000)
   result['closed']=page.evaluate('guardSample()');save()
   assert not result['errors'] and result['closed']['hidden']==0 and result['closed']['scenePlayer'],result
  finally:browser.close()
finally:save();server.shutdown();server.server_close()
