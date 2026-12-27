"""The original ribbon texture is served losslessly, without first-frame PNG encoding."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
import os,sys
source=Path(__file__).resolve().parents[1];root=Path(os.environ.get('REALM_BUILD_DIR',source)).resolve()
sys.path.insert(0,str(source/'tools'))
from waterfall_bake_integrity import verify_waterfall_ribbons
verify_waterfall_ribbons(source)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch()
  page=browser.new_page();fixture=url+'/ribbon-pixels';page.route(fixture,lambda r:r.fulfill(status=200,content_type='text/html',body='<html><body></body></html>'));page.goto(fixture)
  pixels=page.evaluate('''async()=>{const {paintFallRibbonTile}=await import('/src/rooms/pond/fall-ribbon-texture.js'),out=[];for(const [veil,name] of [[true,'waterfall-veil.png'],[false,'waterfall-streaks.png']]){
   const tile=paintFallRibbonTile(veil),img=new Image();img.src='/assets/layered/prepared-waterfall/'+name;await img.decode();const c=Object.assign(document.createElement('canvas'),{width:tile.width,height:tile.height}),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);const a=tile.getContext('2d').getImageData(0,0,tile.width,tile.height).data,b=g.getImageData(0,0,c.width,c.height).data;let channels=0;for(let i=0;i<a.length;i++)if(a[i]!==b[i])channels++;out.push({name,channels});}return out;}''')
  assert pixels==[{'name':'waterfall-veil.png','channels':0},{'name':'waterfall-streaks.png','channels':0}],pixels;page.close()
  for mode in ('prepared','native','network-fallback'):
   page=browser.new_page(viewport={'width':1280,'height':720});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.add_init_script("""(()=>{window.ribbonEncodes=0;const encode=HTMLCanvasElement.prototype.toDataURL;HTMLCanvasElement.prototype.toDataURL=function(...args){if(this.width===225&&(this.height===186||this.height===142))window.ribbonEncodes++;return encode.apply(this,args);};})()""")
   if mode=='network-fallback':page.route('**/assets/layered/prepared-waterfall/*.png*',lambda r:r.abort())
   page.goto(url+'/?view=full&render=light&input=frame&kitchenMasonry=baked'+('&perf=native' if mode=='native' else ''),wait_until='domcontentloaded')
   page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true' && document.querySelector('#layered-water-flow')?.dataset.ready==='true'",timeout=120000)
   flow=page.locator('#layered-water-flow')
   result=flow.evaluate("""f=>({preparation:f.dataset.ribbonPreparation,styles:[...f.children].map(c=>getComputedStyle(c).backgroundImage),encodes:window.ribbonEncodes,animations:[...f.children].map(c=>c.getAnimations().length)})""")
   expected='prepared-png' if mode=='prepared' else ('native' if mode=='native' else 'native-fallback')
   assert result['preparation']==expected and result['encodes']==(0 if mode=='prepared' else 2) and len(result['styles'])==2 and all(result['animations']),result
   if mode=='prepared':assert all('/assets/layered/prepared-waterfall/' in s for s in result['styles']),result
   else:assert all('data:image/png' in s for s in result['styles']),result
   assert not errors,errors
   print(mode,{'preparation':result['preparation'],'encodes':result['encodes'],'animations':result['animations']},flush=True);page.close()
  browser.close()
finally:server.shutdown();server.server_close()
