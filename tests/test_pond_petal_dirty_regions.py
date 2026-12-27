"""Actual consecutive pond petal paints stay inside published old/new regions."""
from datetime import datetime,timezone,timedelta
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch()
  source=(root/'src/engine/render/layered-editor.js').read_text()
  source=source.replace('const clock=createRoomClock();','const clock=createRoomClock();window.testRoomTime=t=>{clock.time=t;clock.invalidate();};',1)
  for profile in ('light','detail'):
   page=browser.new_page(viewport={'width':1280,'height':720});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.route('**/src/engine/render/layered-editor.js*',lambda route:route.fulfill(body=source,content_type='text/javascript'))
   page.clock.install(time=datetime(2026,12,26,12,tzinfo=timezone.utc))
   page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render={profile}&input=frame&kitchenMasonry=baked',wait_until='domcontentloaded')
   page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=90000)
   page.clock.pause_at(datetime.fromtimestamp(page.evaluate('Date.now()')/1000,tz=timezone.utc)+timedelta(seconds=1))
   page.evaluate('''async()=>{const {onVisualPaint}=await import('/src/engine/render/visual-paint-signal.js'),{normalizeDirtyRegions}=await import('/src/engine/render/scene-v2/retained-scene.js');let prior=null;window.proof={samples:0,partial:0,diffPixels:0,areaFractions:[],violations:[]};onVisualPaint((c,dirty)=>{if(c.id!=='layered-pond-petals')return;const copy=Object.assign(document.createElement('canvas'),{width:c.width,height:c.height}),g=copy.getContext('2d',{willReadFrequently:true});g.drawImage(c,0,0);const now=g.getImageData(0,0,c.width,c.height).data;if(prior){proof.samples++;const normalized=normalizeDirtyRegions(dirty,c.width,c.height);if(normalized){const regions=Array.isArray(normalized[0])?normalized:[normalized];proof.partial++;proof.areaFractions.push(regions.reduce((n,r)=>n+r[2]*r[3],0)/(c.width*c.height));for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){const i=(y*c.width+x)*4;if(now[i]===prior[i]&&now[i+1]===prior[i+1]&&now[i+2]===prior[i+2]&&now[i+3]===prior[i+3])continue;proof.diffPixels++;if(!regions.some(([l,t,w,h])=>x>=l&&x<l+w&&y>=t&&y<t+h)&&proof.violations.length<20)proof.violations.push({x,y,regions});}}}prior=now;});}''')
   # Dense steps spanning ordinary fall, water contact, and individual wraps.
   times=[0,1,2,3,4,5,6,7,8,9,9.8,9.95,10.03,10.2,10.4,11,12,13,14,15,16,17,18,19,20,20.1,20.4,21]
   for t in times:
    page.evaluate('t=>testRoomTime(t)',t);page.clock.run_for(100)
   r=page.evaluate('window.proof');assert r['samples']>=25 and r['partial']>=20 and r['diffPixels']>100 and not r['violations'] and not errors,(profile,r,errors)
   import statistics
   print(profile, {'samples':r['samples'],'partial':r['partial'],'differentPixels':r['diffPixels'],'medianUploadFraction':statistics.median(r['areaFractions']),'maxUploadFraction':max(r['areaFractions'])},flush=True)
   page.close()
  browser.close()
finally:server.shutdown();server.server_close()
