"""Real consecutive falling wisteria petals fit temporal texture regions."""
from datetime import datetime,timezone,timedelta
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
import statistics
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch()
  for profile in ('light','detail'):
   page=browser.new_page(viewport={'width':1280,'height':720});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.clock.install(time=datetime(2026,12,26,12,tzinfo=timezone.utc))
   page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render={profile}&input=frame&kitchenMasonry=baked',wait_until='domcontentloaded')
   page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true' && !!document.querySelector('canvas[data-motion=left-wisteria-long]')",timeout=90000)
   page.clock.pause_at(datetime.fromtimestamp(page.evaluate('Date.now()')/1000,tz=timezone.utc)+timedelta(seconds=1))
   page.evaluate('''async()=>{const {onVisualPaint}=await import('/src/engine/render/visual-paint-signal.js'),{normalizeDirtyRegions}=await import('/src/engine/render/scene-v2/retained-scene.js');const ids=['left-wisteria-long','right-wisteria-tail'],prior=new Map();window.wisteriaProof=Object.fromEntries(ids.map(id=>[id,{samples:0,partials:0,changes:0,areas:[],violations:[]}]));onVisualPaint((c,dirty)=>{const id=c.dataset.motion;if(!ids.includes(id))return;const r=wisteriaProof[id],copy=Object.assign(document.createElement('canvas'),{width:c.width,height:c.height}),g=copy.getContext('2d',{willReadFrequently:true});g.drawImage(c,0,0);const now=g.getImageData(0,0,c.width,c.height).data,old=prior.get(id);if(old){r.samples++;const normalized=normalizeDirtyRegions(dirty,c.width,c.height);if(normalized){const regions=Array.isArray(normalized[0])?normalized:[normalized];r.partials++;r.areas.push(regions.reduce((n,a)=>n+a[2]*a[3],0)/(c.width*c.height));for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){const i=(y*c.width+x)*4;if(now[i]===old[i]&&now[i+1]===old[i+1]&&now[i+2]===old[i+2]&&now[i+3]===old[i+3])continue;r.changes++;if(!regions.some(([l,t,w,h])=>x>=l&&x<l+w&&y>=t&&y<t+h)&&r.violations.length<10)r.violations.push({x,y,regions});}}}prior.set(id,now);});}''')
   page.clock.run_for(4500)
   proof=page.evaluate('wisteriaProof')
   for id,r in proof.items():
    assert r['samples']>=30 and r['partials']>=30 and r['changes']>100 and not r['violations'] and statistics.median(r['areas'])<.08 and not errors,(profile,id,r,errors)
    print(profile,id,{'samples':r['samples'],'partial':r['partials'],'differentPixels':r['changes'],'medianUploadFraction':statistics.median(r['areas']),'maxUploadFraction':max(r['areas'])},flush=True)
   page.close()
  browser.close()
finally:server.shutdown();server.server_close()
