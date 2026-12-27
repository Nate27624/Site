"""One retained renderer preserves fullscreen coverage and inputs across device shapes."""
from functools import partial
import os
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(os.environ.get('REALM_BUILD_DIR',Path(__file__).resolve().parents[1])).resolve()
mode=os.environ.get('REALM_GPU_BATCH_MODE','scene-v2-sharp-gpu-composite-lab')
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start()
URL=f'http://127.0.0.1:{server.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch={mode}'
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for w,h,dpr,touch in [(1366,768,1,False),(1536,791,2.5,False),(1920,720,1,False),(390,844,3,True)]:
   page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,is_mobile=touch,has_touch=touch);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(URL,wait_until='domcontentloaded',timeout=90000)
   page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=120000)
   state=page.evaluate('''()=>{const s=document.querySelector('#layered-stage'),c=document.querySelector('#realm-v2-scene'),z=s.sceneV2Stats();return {viewport:[innerWidth,innerHeight],canvas:c.getBoundingClientRect().toJSON(),stage:s.getBoundingClientRect().toJSON(),internal:[c.width,c.height],active:z.active,graph:z.registry,scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight]}}''')
   cw,ch=state['viewport'];r=state['canvas'];assert abs(r['left'])<1 and abs(r['top'])<1 and abs(r['width']-cw)<1 and abs(r['height']-ch)<1,state
   stage=state['stage'];assert stage['left']>=-1 and stage['top']>=-1 and stage['right']<=cw+1 and stage['bottom']<=ch+1,state
   rw,rh=state['internal'];assert rw*rh<=2500000 and abs(rw/rh-cw/ch)<.02 and state['active'],state
   assert state['scroll'][0]<=cw+1 and state['scroll'][1]<=ch+1,state
   if not touch:
    page.mouse.move(stage['left']+stage['width']*.55,stage['top']+stage['height']*.60);page.wait_for_function("!document.querySelector('#layered-player').hidden",timeout=20000)
   turtle=page.locator('#layered-pond-turtle-hit');turtle.tap() if touch else turtle.click();page.wait_for_function("document.querySelector('#layered-stage').dataset.pondTurtle==='posed'",timeout=20000)
   assert page.evaluate("document.querySelector('#layered-stage').sceneV2Stats().active") and not errors,errors
   if mode in ('scene-v2-sharp-gpu-partial-world-lab','scene-v2-sharp-gpu-stencil-world-lab','scene-v2-sharp-gpu-preserved-world-lab'):
    previous=page.evaluate("document.querySelector('#layered-stage').sceneV2Stats().drawCalls")
    page.wait_for_function("n=>document.querySelector('#layered-stage').sceneV2Stats().drawCalls>n",arg=previous,timeout=30000)
    proof=page.evaluate("document.querySelector('#layered-stage').sceneV2ValidateWorld()")
    assert proof['channels']==0,proof
   page.evaluate("document.querySelector('#realm-v2-scene').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
   page.wait_for_function("document.querySelector('#layered-stage').dataset.sceneV2==='native-fallback'",timeout=30000)
   assert page.evaluate("document.querySelectorAll('[data-scene-v2-source]').length===0") and not errors,errors
   print({'viewport':[w,h],'dpr':dpr,'touch':touch,'world':state['internal'],'canvas':state['canvas'],'turtle':'posed','nativeRestored':True},flush=True);page.close()
  browser.close()
finally:server.shutdown();server.server_close()
