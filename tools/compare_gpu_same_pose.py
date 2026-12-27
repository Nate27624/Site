"""Compare the actual same live scene pose immediately before/after native fallback."""
import argparse,json,base64
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,required=True);p.add_argument('--output',type=Path,required=True);p.add_argument('--full-raster',action='store_true');p.add_argument('--snap',action='store_true');p.add_argument('--device-capture',action='store_true');p.add_argument('--chrome-channel');p.add_argument('--composite',action='store_true');p.add_argument('--mode',help='Explicit experimental renderer');p.add_argument('--query',default='',help='Additional explicit diagnostic query');p.add_argument('--viewport',nargs=2,type=int,default=[1536,791]);p.add_argument('--dpr',type=float,default=2.5);a=p.parse_args();
if a.composite and a.full_raster:p.error('Composite test uses its actual bounded raster')
a.output.mkdir(parents=True,exist_ok=True);server=server_for(a.root.resolve())
# Test-only rAF gate: allow normal startup, then stop authoring callbacks
# after a shared frame has published. CSS animations use reduced motion.
RAF_GATE="""(()=>{const real=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window);let next=1000000;const jobs=new Map();window.freezeAuthoredFrame=false;window.requestAnimationFrame=cb=>{const id=next++;const tick=t=>{if(!jobs.has(id))return;if(window.freezeAuthoredFrame){jobs.set(id,real(tick));return;}jobs.delete(id);cb(t);};jobs.set(id,real(tick));return id;};window.cancelAnimationFrame=id=>{if(jobs.has(id)){cancel(jobs.get(id));jobs.delete(id);}else cancel(id);};})();"""
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],**({'channel':a.chrome_channel} if a.chrome_channel else {}));page=browser.new_page(viewport={'width':a.viewport[0],'height':a.viewport[1]},device_scale_factor=a.dpr,reduced_motion='reduce');page.add_init_script(RAF_GATE);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  mode=a.mode or ('scene-v2-sharp-gpu-composite-lab' if a.composite else ('scene-v2-sharp-gpu-native-snap-lab' if a.full_raster else 'scene-v2-sharp-gpu-snap-lab') if a.snap else ('scene-v2-sharp-gpu-native-lab' if a.full_raster else 'scene-v2-sharp-gpu-lab'));page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch={mode}'+('&'+a.query.lstrip('&?') if a.query else ''),wait_until='domcontentloaded',timeout=90000);page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=90000)
  page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve();}))")
  before=page.evaluate("document.querySelector('#layered-stage').sceneV2Stats()")
  cdp=page.context.new_cdp_session(page)
  def grab(path):
   if a.device_capture:page.screenshot(path=str(path),scale='device',timeout=20000)
   else:path.write_bytes(base64.b64decode(cdp.send('Page.captureScreenshot',{'format':'png','fromSurface':True})['data']))
  grab(a.output/'gpu.png')
  page.evaluate("document.querySelector('#realm-v2-scene').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
  page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='native-fallback'",polling=50,timeout=20000);page.wait_for_timeout(150)
  grab(a.output/'native.png');after=page.evaluate("()=>({state:document.querySelector('#layered-stage').dataset.sceneV2,hidden:document.querySelectorAll('[data-scene-v2-source]').length})")
  x=Image.open(a.output/'native.png').convert('RGB');y=Image.open(a.output/'gpu.png').convert('RGB');diff=ImageChops.difference(x,y);m=ImageChops.lighter(ImageChops.lighter(diff.getchannel('R'),diff.getchannel('G')),diff.getchannel('B'));mean=sum(ImageStat.Stat(diff).mean)/3;fraction=sum(m.histogram()[11:])/(x.width*x.height)
  result={'artifact':artifact(a.root),'before':before,'after':after,'capture':[x.width,x.height],'mean_absolute':mean,'fraction_max_over_10':fraction,'errors':errors,'strict_visual_pass':mean<=.2 and fraction<=.005};(a.output/'results.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result),flush=True);assert after['hidden']==0 and not errors,result;browser.close()
finally:server.shutdown();server.server_close()
