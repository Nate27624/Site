"""Actual observatory rail cache and paired lantern halo/star textures."""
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
  browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);results=[]
  for profile in ('light','detail'):
   page=browser.new_page(viewport={'width':1024,'height':576});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render={profile}&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab',wait_until='domcontentloaded',timeout=90000)
   page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=90000)
   page.wait_for_function("['active','native-fallback'].includes(document.querySelector('#layered-stage')?.dataset.sceneV2)",timeout=90000)
   if page.evaluate("document.querySelector('#layered-stage').dataset.sceneV2==='active'"):
    rail=page.locator('#layered-observatory-rail');before=rail.evaluate('c=>c.retainedMotionStats()');page.wait_for_function("before=>document.querySelector('#layered-observatory-rail').retainedMotionStats().directFrames>before",arg=before['directFrames'],timeout=20000);after=rail.evaluate('c=>c.retainedMotionStats()');assert after['active'] and after['directFrames']>before['directFrames'] and after['nativeFrames']==before['nativeFrames'],(before,after)
    page.evaluate("document.querySelector('#realm-v2-scene').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
    page.wait_for_function("document.querySelector('#layered-stage').dataset.sceneV2==='native-fallback'",timeout=20000)
   page.evaluate("""async()=>{const {visualComposite}=await import('/src/engine/render/visual-paint-signal.js');const {createDirectComposite}=await import('/src/engine/render/scene-v2/direct-composite.js');const {createRetainedScene}=await import('/src/engine/render/scene-v2/retained-scene.js');const {createGpuSceneBackend}=await import('/src/engine/render/scene-v2/gpu-backend.js');
    const native=document.querySelector('#layered-observatory-rail'),W=native.width,H=native.height,provider=visualComposite(native);if(!provider?.parts()?.length)throw Error('No authored observatory rail provider');provider.setActive(false);
    const canvas=()=>Object.assign(document.createElement('canvas'),{width:W,height:H}),output=canvas(),readback=canvas().getContext('2d',{willReadFrequently:true});
    const parent={id:'observatory-rail',element:native,visible:true,alpha:1,z:1,localZ:0,nestedZ:0,order:0,geometry:[0,0,W,0,0,H,W,H]},graph=createRetainedScene(),group=createDirectComposite(parent,provider,graph);
    const registry={retained:graph,records:[],get gpuRecords(){return graph.ordered;},geometrySerial:0,shadowSerial:0,shadows:new Map()};const renderer=createGpuSceneBackend(output,registry,()=>{},{sharpGpu:true,allowSoftwareGpu:true});if(!renderer)throw Error('No observatory rail mesh context');while(!renderer.prime()){}const gl=output.getContext('webgl2'),data=new Uint8Array(W*H*4);window.railProof={samples:[],parts:group.children.length};
    window.sampleRail=()=>{group.synchronize();const out=renderer.render();gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,data);readback.clearRect(0,0,W,H);readback.drawImage(native,0,0);const cpu=readback.getImageData(0,0,W,H).data;let diff=0,over=0,alphaA=0,alphaB=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,j=((H-1-y)*W+x)*4;let worst=Math.abs(cpu[i+3]-data[j+3]);alphaA+=cpu[i+3];alphaB+=data[j+3];for(let k=0;k<3;k++){const d=Math.abs(cpu[i+k]*cpu[i+3]/255-data[j+k]);diff+=d;worst=Math.max(worst,d);}if(worst>10)over++;}railProof.samples.push({wave:provider.frame(),mean:diff/(W*H*3),fraction:over/(W*H),alphaRatio:alphaB/alphaA,uploadPixels:out.uploadPixels});};
    window.railRevision=()=>{const before=provider.revision();document.querySelector('#layered-stair-rail-left').dispatchEvent(new Event('load'));return {before,after:provider.revision(),needsRebuild:group.needsRebuild()}};
   }""")
   for i in range(12):
    if i==4:
     box=page.locator('#layered-observatory-rail').bounding_box();page.mouse.click(box['x']+box['width']*.55,box['y']+box['height']*.6)
    page.evaluate('window.sampleRail()');page.wait_for_timeout(160)
   proof=page.evaluate('railProof');revision=page.evaluate('window.railRevision()');record={'profile':profile,'proof':proof,'revision':revision,'errors':errors};results.append(record);print(record,flush=True)
   assert proof['parts']==5 and len({s['wave'] for s in proof['samples']})>4 and all(s['uploadPixels']==0 for s in proof['samples']),record
   assert max(s['mean'] for s in proof['samples'])<.8 and max(s['fraction'] for s in proof['samples'])<.025 and all(.97<s['alphaRatio']<1.03 for s in proof['samples']),record
   assert revision['after']>revision['before'] and revision['needsRebuild'] and not errors,record
   page.close()
  browser.close()
finally:server.shutdown();server.server_close()
