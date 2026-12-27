"""Actual retained halo textures reproduce original kitchen and study lighting."""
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
  browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for profile in ('light','detail'):
   page=browser.new_page(viewport={'width':1024,'height':576});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render={profile}&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab',wait_until='domcontentloaded',timeout=90000)
   page.wait_for_function("['active','native-fallback'].includes(document.querySelector('#layered-stage')?.dataset.sceneV2)",timeout=90000)
   state=page.evaluate("document.querySelector('#layered-stage').sceneV2Stats()")
   assert state['active'] or profile=='detail' and state['failure']=='Sharp GPU atlas allocation or initialization failed',state
   if state['active']:
    before=page.evaluate("""()=>[...document.querySelectorAll('[data-motion],#layered-monitor-glow')].filter(c=>c.retainedMotionStats).map(c=>[c.dataset.motion||'monitor-glow',c.retainedMotionStats()])""")
    page.wait_for_function("before=>before.every(([id,s])=>{const c=id==='monitor-glow'?document.querySelector('#layered-monitor-glow'):document.querySelector('[data-motion='+id+']');return c.retainedMotionStats().directFrames>s.directFrames})",arg=before,timeout=20000);after=page.evaluate("""()=>[...document.querySelectorAll('[data-motion],#layered-monitor-glow')].filter(c=>c.retainedMotionStats).map(c=>[c.dataset.motion||'monitor-glow',c.retainedMotionStats()])""")
    assert set(dict(before))=={'stair-lantern','portal-globe','wall-lantern','beacon-light','monitor-glow'},before
    assert all(dict(after)[id]['nativeFrames']==s['nativeFrames'] and dict(after)[id]['directFrames']>s['directFrames'] and dict(after)[id]['active'] for id,s in before),(before,after)
    page.evaluate("document.querySelector('#realm-v2-scene').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
    page.wait_for_function("document.querySelector('#layered-stage').dataset.sceneV2==='native-fallback'",timeout=20000)
   else:
    print('detail native fallback:',state['failure'],flush=True)
   page.evaluate('''async()=>{const {visualComposite}=await import('/src/engine/render/visual-paint-signal.js');const {createDirectComposite}=await import('/src/engine/render/scene-v2/direct-composite.js');const {createRetainedScene}=await import('/src/engine/render/scene-v2/retained-scene.js');const {createGpuSceneBackend}=await import('/src/engine/render/scene-v2/gpu-backend.js');
    const ids=['stair-lantern','portal-globe','wall-lantern','beacon-light','monitor-glow'];window.haloProof=[];const samplers=[];
    for(const id of ids){const native=id==='monitor-glow'?document.querySelector('#layered-monitor-glow'):document.querySelector('[data-motion='+id+']'),W=native.width,H=native.height,provider=visualComposite(native);if(provider.parts().length!==(id==='monitor-glow'?3:2))throw Error('Missing original halo layers');
     const canvas=()=>Object.assign(document.createElement('canvas'),{width:W,height:H}),output=canvas(),readback=canvas().getContext('2d',{willReadFrequently:true});const parent={id,element:native,visible:true,alpha:1,z:1,localZ:0,nestedZ:0,order:0,geometry:[0,0,W,0,0,H,W,H]},graph=createRetainedScene(),group=createDirectComposite(parent,provider,graph);
     const registry={retained:graph,records:[],get gpuRecords(){return graph.ordered;},geometrySerial:0,shadowSerial:0,shadows:new Map()},renderer=createGpuSceneBackend(output,registry,()=>{},{sharpGpu:true,allowSoftwareGpu:true});if(!renderer)throw Error('No halo mesh context');while(!renderer.prime()){}const gl=output.getContext('webgl2'),data=new Uint8Array(W*H*4);
     samplers.push(()=>{group.synchronize();const out=renderer.render();gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,data);readback.clearRect(0,0,W,H);readback.drawImage(native,0,0);const cpu=readback.getImageData(0,0,W,H).data;let diff=0,over=0,a=0,b=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,j=((H-1-y)*W+x)*4;let worst=Math.abs(cpu[i+3]-data[j+3]);a+=cpu[i+3];b+=data[j+3];for(let k=0;k<3;k++){const d=Math.abs(cpu[i+k]*cpu[i+3]/255-data[j+k]);diff+=d;worst=Math.max(worst,d);}if(worst>10)over++;}haloProof.push({id,light:provider.frame(),mean:diff/(W*H*3),fraction:over/(W*H),alphaRatio:b/a,uploadPixels:out.uploadPixels});});
    }window.sampleHalos=()=>samplers.forEach(fn=>fn());
   }''')
   for i in range(10):page.evaluate('sampleHalos()');page.wait_for_timeout(150)
   proof=page.evaluate('haloProof');print(profile,proof,flush=True)
   assert len(proof)==50 and all(p['uploadPixels']==0 and p['mean']<.8 and p['fraction']<.025 and .97<p['alphaRatio']<1.03 for p in proof),proof
   assert not errors,errors
   page.close()
  browser.close()
finally:server.shutdown();server.server_close()
