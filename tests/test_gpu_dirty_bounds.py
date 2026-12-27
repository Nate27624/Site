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
   page.evaluate("""async()=>{const {monitorInkDirtyRect}=await import('/src/rooms/study/monitor-motion.js'),{projectorGlassDirtyRect}=await import('/src/rooms/observatory/observatory-optics.js');window.boundsProof={mon:monitorInkDirtyRect,glass:projectorGlassDirtyRect,samples:0,violations:[],changes:{}};window.checkDirty=()=>{for(const [id,rect] of [['layered-desk-monitor-ink',monitorInkDirtyRect],['layered-star-projector-glass',projectorGlassDirtyRect]]){const c=document.getElementById(id),p=c.getContext('2d').getImageData(0,0,c.width,c.height).data,[x,y,w,h]=rect;let sum=0,max=0;for(let j=0;j<c.height;j++)for(let i=0;i<c.width;i++){const a=p[(j*c.width+i)*4+3];if((i<x||i>=x+w||j<y||j>=y+h)&&a>0)max=Math.max(max,a);const k=(j*c.width+i)*4;sum=(sum+(a+p[k]*3+p[k+1]*5+p[k+2]*7)*(1+i+3*j))>>>0;}if(max)boundsProof.violations.push({id,max});(boundsProof.changes[id]??=[]).push(sum);}boundsProof.samples++;};}""")
   for i in range(12):
    if i in (2,5):
     el=page.locator('#layered-star-projector' if i==2 else '#layered-desk-monitors');box=el.bounding_box();page.mouse.click(box['x']+box['width']*.5,box['y']+box['height']*.5)
    page.evaluate('window.checkDirty()');page.wait_for_timeout(160)
   result=page.evaluate('window.boundsProof');assert not result['violations'],(profile,result);assert all(len(set(v))>1 for v in result['changes'].values()) and not errors,(profile,result,errors);print(profile,'tested',result['samples'],'real animated frames; no alpha outside either dirty union');page.close()
  browser.close()
finally:server.shutdown();server.server_close()
