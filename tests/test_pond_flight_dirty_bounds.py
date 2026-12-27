"""Prove actual consecutive food-flight pixels fit the published old/new bounds."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from statistics import median
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch()
  for profile in ('light','detail'):
   page=browser.new_page(viewport={'width':1344,'height':756});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render={profile}&input=frame&kitchenMasonry=baked&pond=split',wait_until='domcontentloaded')
   page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true' && !!document.querySelector('#layered-pond-flight')",timeout=90000)
   page.evaluate('''async()=>{
    const {onVisualPaint}=await import('/src/engine/render/visual-paint-signal.js');
    const c=document.querySelector('#layered-pond-flight'),copy=Object.assign(document.createElement('canvas'),{width:c.width,height:c.height}),g=copy.getContext('2d',{willReadFrequently:true});let prior=new Uint8ClampedArray(c.width*c.height*4);
    window.flightProof={samples:0,changedPixels:0,areas:[],violations:[]};
    onVisualPaint((source,dirty)=>{if(source!==c)return;
     g.clearRect(0,0,c.width,c.height);g.drawImage(c,0,0);const now=g.getImageData(0,0,c.width,c.height).data;
     const [l,t,w,h]=dirty??[0,0,c.width,c.height];flightProof.areas.push(w*h/(c.width*c.height));
     for(let i=0;i<now.length;i+=4){
      if(now[i]===prior[i]&&now[i+1]===prior[i+1]&&now[i+2]===prior[i+2]&&now[i+3]===prior[i+3])continue;
      flightProof.changedPixels++;const x=i/4%c.width,y=Math.floor(i/4/c.width);
      if((x<l||x>=l+w||y<t||y>=t+h)&&flightProof.violations.length<30)flightProof.violations.push({x,y,dirty});
     }
     prior=now;flightProof.samples++;
    });
   }''')
   r=page.locator('#layered-stage').bounding_box()
   def point(x,y):return (r['x']+x*r['width']/1344,r['y']+y*r['height']/756)
   # Repeated actual tosses cover old positions, staggered pellets, and
   # the hidden interval before the next toss.
   for x,y in [(298,574),(274,570),(311,576),(298,574)]:
    page.mouse.move(*point(x,y));page.mouse.click(*point(x,y));page.wait_for_timeout(260)
   page.wait_for_function("flightProof.samples>=8",timeout=30000)
   page.wait_for_timeout(900);result=page.evaluate('flightProof')
   assert result['changedPixels']>0 and not result['violations'] and not errors,(profile,result,errors)
   assert median(result['areas'])<.1,(profile,result)
   print(profile,'flight paints',result['samples'],'changed pixels',result['changedPixels'],'median dirty fraction',median(result['areas']),flush=True)
   page.close()
  browser.close()
finally:server.shutdown();server.server_close()
