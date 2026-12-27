"""Click-only legacy effects publish once on completion, not 30 blank canvases/sec."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch();page=browser.new_page(viewport={'width':1344,'height':756});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&kitchenPresent=canvas',wait_until='domcontentloaded',timeout=90000)
  page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true' && document.querySelector('#layered-stage')?.dataset.kitchenReady==='true'",timeout=90000)
  page.evaluate('''async()=>{const {onVisualPaint}=await import('/src/engine/render/visual-paint-signal.js');window.dishCounts={};onVisualPaint(el=>{const id=el.dataset.motion;if(id)dishCounts[id]=(dishCounts[id]??0)+1;});
   window.dishSample=()=>{const el=document.querySelector('[data-motion=satellite-dish]'),source=document.querySelector('[data-kitchen-part=satellite-dish]');const copy=Object.assign(document.createElement('canvas'),{width:el.width,height:el.height}),g=copy.getContext('2d',{willReadFrequently:true});g.drawImage(el,0,0);const d=g.getImageData(0,0,copy.width,copy.height).data;let painted=0;for(let i=3;i<d.length;i+=4)if(d[i])painted++;return {painted,originalOpacity:Number(getComputedStyle(source).opacity),updates:dishCounts['satellite-dish']??0};};
  }''')
  page.wait_for_timeout(800);before=page.evaluate('dishSample()');idle=page.evaluate('({...dishCounts})');print('idle',before,idle,flush=True)
  assert before['painted']==0 and before['updates']==0 and before['originalOpacity']==1,before
  assert idle.get('portal-globe',0)>2,idle
  for cycle in range(2):
   dish=page.locator('[data-kitchen-part=satellite-dish]');rect=dish.bounding_box();page.mouse.click(rect['x']+rect['width']*.5,rect['y']+rect['height']*.5)
   page.wait_for_function('dishSample().painted>100 && dishSample().originalOpacity<.8',timeout=10000)
   active=page.evaluate('dishSample()');page.wait_for_function('dishSample().painted===0 && dishSample().originalOpacity===1',timeout=12000)
   end=page.evaluate('dishSample()');page.wait_for_timeout(900);settled=page.evaluate('dishSample()');print('cycle',cycle,active,end,settled,flush=True)
   assert active['updates']>before['updates'] and end['updates']>active['updates'] and end==settled,(before,active,end,settled)
   before=settled
  assert not errors,errors
  browser.close()
finally:server.shutdown();server.server_close()
