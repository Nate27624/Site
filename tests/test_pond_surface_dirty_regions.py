"""Actual koi, food, water highlights and plant pixels fit source upload bands."""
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
  b=pw.chromium.launch()
  for profile in ('light','detail'):
   page=b.new_page(viewport={'width':1344,'height':756});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render={profile}&input=frame&kitchenMasonry=baked&pond=split',wait_until='domcontentloaded')
   page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true' && !!document.querySelector('#layered-pond-surface')",timeout=90000)
   page.evaluate('''async()=>{const {onVisualPaint}=await import('/src/engine/render/visual-paint-signal.js');let last=0;window.waterProof={stage:'idle',samples:{idle:0,feed:0},violations:[],regions:null,area:0};onVisualPaint((c,dirty)=>{if(c.id!=='layered-pond-surface'||performance.now()-last<125||waterProof.samples[waterProof.stage]>=12)return;last=performance.now();let regions=dirty,copy=Object.assign(document.createElement('canvas'),{width:c.width,height:c.height}),g=copy.getContext('2d',{willReadFrequently:true});g.drawImage(c,0,0);const p=g.getImageData(0,0,c.width,c.height).data;waterProof.regions=regions;waterProof.area=regions.reduce((n,r)=>n+r[2]*r[3],0);for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){if(p[(y*c.width+x)*4+3]&&!regions.some(([l,t,w,h])=>x>=l&&x<l+w&&y>=t&&y<t+h)&&waterProof.violations.length<20)waterProof.violations.push([x,y]);}waterProof.samples[waterProof.stage]++;});}''')
   page.wait_for_function("waterProof.samples.idle>=12",timeout=30000)
   r=page.locator('#layered-stage').bounding_box();page.mouse.move(r['x']+298*r['width']/1344,r['y']+574*r['height']/756);page.mouse.click(r['x']+298*r['width']/1344,r['y']+574*r['height']/756)
   page.wait_for_function("document.querySelector('#layered-stage').dataset.pondFeeding==='true'",timeout=15000)
   page.evaluate("waterProof.stage='feed'");page.wait_for_function("waterProof.samples.feed>=12",timeout=30000)
   result=page.evaluate('waterProof');assert not result['violations'] and not errors and result['area']<43000 and len(result['regions'])==4,(profile,result,errors)
   print(profile,result,flush=True);page.close()
  b.close()
finally:server.shutdown();server.server_close()
