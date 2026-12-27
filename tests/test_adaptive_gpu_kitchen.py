"""Keep GPU-ready kitchen pixels, settle native images only after actual failure."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start()
URL=f'http://127.0.0.1:{server.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab'
STATE="""()=>{const s=document.querySelector('#layered-stage'),stats=s.sceneV2Stats(),visible=window.kitchenRig.parts.filter(p=>p.visible);return {scene:s.dataset.sceneV2,kitchen:s.dataset.kitchenPresentation,source:s.dataset.kitchenPresentationSource,active:stats.active,failure:stats.failure,prepares:stats.graphPrepares,canvas:visible.filter(p=>p.sprite instanceof HTMLCanvasElement).length,images:visible.filter(p=>p.sprite instanceof HTMLImageElement).length,hidden:document.querySelectorAll('[data-scene-v2-source]').length,progress:s.kitchenPresentationProgress??null,mark:performance.getEntriesByName('realm-kitchen-native-fallback-settled').length}}"""
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  page=browser.new_page(viewport={'width':1024,'height':576});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.add_init_script("""(()=>{window.gpuLifecycle=[];let last;new MutationObserver(()=>{const s=document.querySelector('#layered-stage'),state=s?.dataset.sceneV2;if(state&&state!==last){last=state;gpuLifecycle.push({state,hidden:document.querySelectorAll('[data-scene-v2-source]').length});}}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-scene-v2']});})()""")
  page.goto(URL,wait_until='domcontentloaded',timeout=90000);page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=90000)
  initial=page.evaluate(STATE);lifecycle=page.evaluate('gpuLifecycle');setup=page.evaluate("document.querySelector('#layered-stage').sceneV2Stats()");print('active',initial,'lifecycle',lifecycle,flush=True);assert [x['state'] for x in lifecycle if x['state'] in ('preparing','priming','active')]==['preparing','priming','active'],lifecycle;assert all(x['hidden']==0 for x in lifecycle if x['state'] in ('preparing','priming')) and setup['setupWallMs']>setup['setupMs'],(lifecycle,setup);assert initial['kitchen']=='canvas' and initial['source']=='retained-gpu-canvases' and initial['canvas']>25 and initial['images']==0 and initial['mark']==0,initial
  page.set_viewport_size({'width':1110,'height':640});page.wait_for_function("n=>{const s=document.querySelector('#layered-stage').sceneV2Stats();return s.active&&s.graphPrepares>n}",arg=initial['prepares'],timeout=90000)
  resized=page.evaluate(STATE);print('resized',resized,flush=True);assert resized['kitchen']=='canvas' and resized['images']==0 and resized['mark']==0 and resized['active'],resized
  page.evaluate("document.querySelector('#realm-v2-scene').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
  page.wait_for_function("document.querySelector('#layered-stage').dataset.sceneV2==='native-fallback'",timeout=30000)
  page.wait_for_function("['settled','partial','fallback'].includes(document.querySelector('#layered-stage').dataset.kitchenPresentation)",timeout=90000)
  loss=page.evaluate(STATE);print('loss',loss,flush=True);assert loss['failure']=='WebGL context lost' and loss['images']>20 and loss['hidden']==0 and loss['mark']==1,loss
  assert not errors,errors;page.close()
  denied=browser.new_page(viewport={'width':1024,'height':576});errors=[];denied.on('pageerror',lambda e:errors.append(str(e)))
  denied.add_init_script("(()=>{const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...rest){return kind==='webgl2'?null:old.call(this,kind,...rest);};})()")
  denied.goto(URL,wait_until='domcontentloaded',timeout=90000);denied.wait_for_function("document.querySelector('#layered-stage').dataset.sceneV2==='native-fallback' && ['settled','partial','fallback'].includes(document.querySelector('#layered-stage').dataset.kitchenPresentation)",timeout=90000)
  failure=denied.evaluate(STATE);print('denied',failure,flush=True);assert failure['failure']=='Accelerated WebGL2 context unavailable' and failure['prepares']==0 and failure['images']>20 and failure['mark']==1 and failure['hidden']==0,failure
  assert not errors,errors
  browser.close()
finally:server.shutdown();server.server_close()
