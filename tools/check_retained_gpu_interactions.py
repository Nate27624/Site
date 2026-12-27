"""Trusted interactions on the staged sharp GPU build; software GL is not a performance proxy."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact

p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,required=True);p.add_argument('--output',type=Path,required=True);p.add_argument('--reduced',action='store_true');p.add_argument('--composite',action='store_true');p.add_argument('--paced',action='store_true');p.add_argument('--mode',help='Override the experimental renderer profile');p.add_argument('--validate-world',action='store_true');p.add_argument('--composite-sources',type=int,default=12);p.add_argument('--composite-nodes',type=int,default=80);a=p.parse_args();a.output.parent.mkdir(parents=True,exist_ok=True)
server=server_for(a.root.resolve());result={'artifact':artifact(a.root),'softwareGL':True,'steps':[],'errors':[]}
def save():a.output.write_text(json.dumps(result,indent=2)+'\n')
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  page=browser.new_page(viewport={'width':1024,'height':576},device_scale_factor=1,reduced_motion='reduce' if a.reduced else 'no-preference')
  page.on('pageerror',lambda e:result['errors'].append(str(e)))
  mode=a.mode or ('scene-v2-sharp-gpu-paced-lab' if a.paced else 'scene-v2-sharp-gpu-composite-lab' if a.composite else 'scene-v2-sharp-gpu-lab')
  page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch={mode}',wait_until='domcontentloaded',timeout=90000)
  page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=90000)
  page.evaluate("""()=>{const s=document.querySelector('#layered-stage');window.gpuFallback=[];new MutationObserver(()=>{if(s.dataset.sceneV2==='native-fallback')window.gpuFallback.push(s.sceneV2Stats())}).observe(s,{attributes:true,attributeFilter:['data-scene-v2']});}""")
  stage=page.locator('#layered-stage');rect=stage.bounding_box()
  def point(x,y):return rect['x']+x*rect['width']/1344,rect['y']+y*rect['height']/756
  def step(name,condition):
   page.wait_for_function(condition,timeout=20000)
   if (a.paced or a.validate_world) and not a.reduced:
    previous=stage.evaluate('s=>s.sceneV2Stats().drawCalls');page.wait_for_function("n=>document.querySelector('#layered-stage').sceneV2Stats().drawCalls>n",arg=previous,timeout=20000)
   state=page.evaluate("""()=>{const s=document.querySelector('#layered-stage');return {stats:s.sceneV2Stats(),fallbacks:window.gpuFallback,shadows:s.sceneV2ShadowSamples?.size??0,visiblePlayer:!document.querySelector('#layered-player').hidden};}""")
   if a.validate_world:
    proof=stage.evaluate('s=>s.sceneV2ValidateWorld()');state['worldProof']=proof
    assert proof and proof['channels']==0,(name,proof)
   result['steps'].append({'name':name,**state});save();print(name,state['stats']['active'],state['stats']['failure'],state['stats']['retained'],flush=True)
   assert state['stats']['active'] and not state['fallbacks'] and state['visiblePlayer'],state
   if a.mode in ('scene-v2-sharp-gpu-crop-lab','scene-v2-sharp-gpu-damage-lab','scene-v2-sharp-gpu-partial-world-lab','scene-v2-sharp-gpu-stencil-world-lab','scene-v2-sharp-gpu-preserved-world-lab'):assert state['stats']['cropCount']>=1,state
   if a.paced:assert state['stats']['pacing']['supported'] and state['stats']['pacing']['fencesIssued']>0,state
   if a.composite:assert state['stats']['registry']['compositeNodes']==a.composite_nodes and state['stats']['registry']['compositeSources']==a.composite_sources,state
  page.mouse.move(*point(480,420));step('pointer',"!document.querySelector('#layered-player').hidden")
  page.mouse.click(*point(298,574));step('pond feed',"document.querySelector('#layered-stage').dataset.pondFeeding==='true'")
  trigger=page.locator('#daily-deep-dive').locator('.trigger').bounding_box();page.mouse.move(trigger['x']+trigger['width']/2,trigger['y']+trigger['height']/2);step('menu open',"document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open")
  page.mouse.move(*point(1020,540));step('menu close',"!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open")
  page.mouse.click(*point(464,448));step('mug lift',"document.querySelector('#layered-stage').dataset.loungeLiftedMug==='left'")
  step('mug return',"!document.querySelector('#layered-stage').dataset.loungeLiftedMug")
  page.mouse.click(*point(416,397));step('cat pet',"document.querySelector('#layered-stage').dataset.loungePet==='left'")
  page.mouse.move(*point(605,487));step('cat release',"!document.querySelector('#layered-stage').dataset.loungePet")
  page.get_by_role('button',name='Make the pond frog jump into the water').click();step('frog jump',"['jumping','water'].includes(document.querySelector('#layered-stage').dataset.pondFrog)")
  step('frog submerged',"document.querySelector('#layered-stage').dataset.pondFrog==='water'")
  turtle=page.locator('#layered-pond-turtle-hit');turtle.click();step('turtle pose',"document.querySelector('#layered-stage').dataset.pondTurtle==='posed'")
  turtle.click();step('turtle rest',"document.querySelector('#layered-stage').dataset.pondTurtle==='bank'")
  if a.composite:
   orrery=page.locator('#layered-orrery');box=orrery.bounding_box();before=orrery.evaluate('c=>c.retainedMotionStats()');page.mouse.click(box['x']+box['width']*.5,box['y']+box['height']*.67)
   step('orrery turn',"document.querySelector('#layered-orrery').retainedMotionStats()?.pose?.sweep>.01")
   after=orrery.evaluate('c=>c.retainedMotionStats()');assert after['nativeFrames']==before['nativeFrames'] and after['directFrames']>before['directFrames'],(before,after)
  if a.composite and not a.reduced:
   pan=page.locator('#arched-kitchen [data-kitchen-part="hanging-pan-0"]');box=pan.bounding_box()
   page.mouse.click(box['x']+box['width']*.5,box['y']+box['height']*.67)
   step('kitchen pan swing',"Math.abs(parseFloat(document.querySelector('#arched-kitchen [data-kitchen-part=hanging-pan-0]').style.rotate))>2")
  if a.composite and not a.reduced:
   dish=page.locator('[data-kitchen-part=satellite-dish]');box=dish.bounding_box()
   page.mouse.click(box['x']+box['width']*.5,box['y']+box['height']*.5)
   step('satellite rotates',"Number(document.querySelector('[data-kitchen-part=satellite-dish]').style.opacity||1)<.8")
   step('satellite returns',"Number(document.querySelector('[data-kitchen-part=satellite-dish]').style.opacity||1)===1")
  page.mouse.move(*point(782,470));step('pointer still active',"!document.querySelector('#layered-player').hidden")
  assert not result['errors'],result['errors'];browser.close()
 excepted=False
except Exception as e:
 result['failure']=str(e);excepted=True;print('FAILED',str(e),flush=True)
finally:server.shutdown();server.server_close();save()
if excepted:raise SystemExit(1)
