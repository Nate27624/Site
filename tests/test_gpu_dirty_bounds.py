"""Actual authored projector and monitor pixels stay in their dirty metadata."""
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
  for profile in ('light','detail'):
   page=browser.new_page(viewport={'width':1280,'height':720});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render={profile}&input=frame&kitchenMasonry=baked',wait_until='domcontentloaded');page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=90000)
   page.wait_for_function("!document.querySelector('#layered-desk-monitor-ink').hidden")
   page.evaluate("""async()=>{const {onVisualPaint}=await import('/src/engine/render/visual-paint-signal.js');const ids=['layered-desk-monitor-ink','layered-star-projector-glass','layered-star-projector'];const latest=new Map();onVisualPaint((c,dirty)=>{if(ids.includes(c.id))latest.set(c.id,dirty);});window.boundsProof={samples:0,violations:[],changes:{},regions:{},areas:{}};window.checkDirty=()=>{for(const id of ids){const c=document.getElementById(id),dirty=latest.get(id);if(!dirty)continue;const regions=Array.isArray(dirty[0])?dirty:[dirty],copy=Object.assign(document.createElement('canvas'),{width:c.width,height:c.height}),g=copy.getContext('2d',{willReadFrequently:true});g.drawImage(c,0,0);const p=g.getImageData(0,0,c.width,c.height).data;let sum=0,max=0;for(let j=0;j<c.height;j++)for(let i=0;i<c.width;i++){const a=p[(j*c.width+i)*4+3];if(!regions.some(([x,y,w,h])=>i>=x&&i<x+w&&j>=y&&j<y+h)&&a>0)max=Math.max(max,a);const k=(j*c.width+i)*4;sum=(sum+(a+p[k]*3+p[k+1]*5+p[k+2]*7)*(1+i+3*j))>>>0;}if(max)boundsProof.violations.push({id,max,regions});(boundsProof.changes[id]??=[]).push(sum);boundsProof.regions[id]=regions;boundsProof.areas[id]=regions.reduce((n,r)=>n+r[2]*r[3],0);}boundsProof.samples++;};}""")
   for i in range(12):
    if i in (2,5):
     el=page.locator('#layered-star-projector' if i==2 else '#layered-desk-monitors');box=el.bounding_box();page.mouse.click(box['x']+box['width']*.5,box['y']+box['height']*.5)
    page.evaluate('window.checkDirty()');page.wait_for_timeout(160)
   result=page.evaluate('window.boundsProof');assert not result['violations'],(profile,result);assert len(result['changes'])==3 and all(len(set(v))>1 for v in result['changes'].values()) and not errors,(profile,result,errors);assert len(result['regions']['layered-desk-monitor-ink'])==3 and result['areas']['layered-desk-monitor-ink']<24000 and result['areas']['layered-star-projector-glass']<31000,result;print(profile,'tested',result['samples'],'real animated frames; no alpha outside published regions',result['areas']);page.close()
  browser.close()
finally:server.shutdown();server.server_close()
