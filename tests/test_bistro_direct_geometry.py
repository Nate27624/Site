"""Compare actual moving atlas leaves to native bounding geometry across viewports."""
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
  browser=pw.chromium.launch();page=browser.new_page(viewport={'width':1024,'height':576},device_scale_factor=2.5);errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&kitchenPresent=canvas',wait_until='domcontentloaded',timeout=90000)
  page.wait_for_function("document.querySelector('#layered-stage')?.dataset.kitchenReady==='true' && document.querySelector('#arched-kitchen')?.children.length>10",timeout=90000)
  page.evaluate('''async()=>{const {createSceneSourceRegistry}=await import('/src/engine/render/scene-v2/source-registry.js');const stage=document.querySelector('#layered-stage');
   window.projectionHarness=()=>{const raster={w:Math.floor(innerWidth*1.5),h:Math.floor(innerHeight*1.5)};const objects=Object.keys(stage.realmSceneLayout.boxes).map(id=>({c:document.querySelector('#layered-'+id),definition:{id,room:'proof',host:null}})).filter(o=>o.c?.classList.contains('realm-sprite'));const args={stage,width:raster.w,height:raster.h,scope:'full',sharpGpu:true,objects};const baseline=createSceneSourceRegistry({...args,reuseComputedStyles:false});const measured=baseline.diagnostics();baseline.dispose();const registry=createSceneSourceRegistry({...args,trustInitialGeometry:true});const trusted=registry.diagnostics();
    window.bistroProof={samples:[],raster,measured,trusted};window.projectBistroSample=()=>{registry.poll(performance.now());let n=0,roomN=0,rotating=0,worst=0,failed=[];for(const r of registry.records){if(!r.bistroProof&&!r.directProof||!r.visible)continue;const e=r.element,s=getComputedStyle(e),rect=e.getBoundingClientRect();let corners=[[rect.left,rect.top],[rect.right,rect.top],[rect.left,rect.bottom],[rect.right,rect.bottom]];
     const raw=s.rotate.split(' ').at(-1),a=raw==='none'?0:parseFloat(raw)*(raw.endsWith('rad')?1:raw.endsWith('turn')?2*Math.PI:Math.PI/180);
     if(a){const w=parseFloat(s.width),h=parseFloat(s.height),c=Math.cos(a),sin=Math.sin(a);const points=[[0,0],[w,0],[0,h],[w,h]].map(([x,y])=>[c*x-sin*y,sin*x+c*y]);const l=Math.min(...points.map(p=>p[0])),t=Math.min(...points.map(p=>p[1]));corners=points.map(([x,y])=>[rect.left+x-l,rect.top+y-t]);rotating++;}
     const actual=corners.flatMap(([x,y])=>[x*raster.w/innerWidth,y*raster.h/innerHeight]);const d=Math.max(...actual.map((v,i)=>Math.abs(v-r.geometry[i])));worst=Math.max(d,worst);if(d>.12)failed.push([e.dataset.kitchenPart||e.id,d]);if(r.bistroProof)n++;else roomN++;
    }bistroProof.samples.push({n,roomN,rotating,worst,failed,...registry.diagnostics()});};window.disposeBistroProof=()=>registry.dispose();};
  }''')
  for w,h in [(1024,576),(1536,791),(390,844)]:
   page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(350);page.evaluate('projectionHarness()')
   for i in range(18):
    # Exercise authored pivots rather than assuming idle pans are in motion.
    page.evaluate("""i=>{for(const [index,e] of [...document.querySelectorAll('#arched-kitchen [data-kitchen-part^=hanging-pan]')].entries())e.style.rotate=((i%2?-1:1)*(3+i*.65+index))+'deg';projectBistroSample()}""",i)
    page.wait_for_timeout(90)
   result=page.evaluate('bistroProof');page.evaluate('disposeBistroProof()');print({'viewport':[w,h],'baseline':result['measured'],'trusted':result['trusted'],'samples':result['samples']},flush=True)
   assert result['trusted']['initialStyleReads']<result['measured']['initialStyleReads']*.6 and result['measured']['initialLayoutReads']-result['trusted']['initialLayoutReads']==121,result
   assert max(s['roomN'] for s in result['samples'])>=70 and result['samples'][0]['initialDirectReads']>=100 and max(s['n'] for s in result['samples'])>=10 and result['samples'][-1]['kitchenDirectReads']>30 and max(s['rotating'] for s in result['samples'])>=2,result
   assert all(not s['failed'] for s in result['samples']),result
  assert not errors,errors
  browser.close()
finally:server.shutdown();server.server_close()
