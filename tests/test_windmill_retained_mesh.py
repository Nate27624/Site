"""Original windmill tiles use one retained mesh and no animation uploads."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/windmill-mesh'
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);page=browser.new_page();page.route(url,lambda r:r.fulfill(status=200,content_type='text/html',body='<html><body></body></html>'));page.goto(url)
  result=page.evaluate('''async()=>{
   const {createWindmillTiles,createWindmillMotion,paintWindmill,windmillAngle,windmillArtBox,windmillWorldBox}=await import('/src/rooms/exterior/windmill-motion.js');
   const {createDirectComposite}=await import('/src/engine/render/scene-v2/direct-composite.js'),{createRetainedScene}=await import('/src/engine/render/scene-v2/retained-scene.js'),{createGpuSceneBackend}=await import('/src/engine/render/scene-v2/gpu-backend.js');
   const art=new Image();art.src='/assets/layered/realm-concept.webp';await art.decode();const tiles=createWindmillTiles(art),result=[];
   for(const density of [1,2]){
    const [x,y,w,h]=windmillArtBox,W=windmillWorldBox[2]*density,H=windmillWorldBox[3]*density,canvas=()=>Object.assign(document.createElement('canvas'),{width:W,height:H}),native=canvas(),output=canvas(),g=native.getContext('2d');
    const graph=createRetainedScene(),motion=createWindmillMotion(()=>tiles);let frame=motion.frame(0);
    const composite=createDirectComposite({id:'windmill',element:native,visible:true,alpha:1,z:1,localZ:0,nestedZ:0,order:0,geometry:[0,0,W,0,0,H,W,H]},{parts:motion.parts,frame:()=>frame},graph);
    const registry={retained:graph,records:[],get gpuRecords(){return graph.ordered;},geometrySerial:0,shadowSerial:0,shadows:new Map()},backend=createGpuSceneBackend(output,registry,()=>{},{sharpGpu:true,allowSoftwareGpu:true});if(!backend)throw Error('no GPU atlas');while(!backend.prime()){}
    const gl=output.getContext('webgl2'),data=new Uint8Array(W*H*4),samples=[];
    for(const t of [0,.27,1.2,3.4,5.5,6.1,7.5,10,12.3,15.7,21.1,40]){
     frame=motion.frame(t);composite.synchronize();g.resetTransform();g.clearRect(0,0,W,H);g.setTransform(W/w,0,0,H/h,-x*W/w,-y*H/h);paintWindmill(g,tiles,windmillAngle(t));
     const draw=backend.render();gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,data);const cpu=g.getImageData(0,0,W,H).data;let diff=0,over10=0,alphaA=0,alphaB=0;
     for(let yy=0;yy<H;yy++)for(let xx=0;xx<W;xx++){const i=(yy*W+xx)*4,j=((H-1-yy)*W+xx)*4;let max=Math.abs(cpu[i+3]-data[j+3]);alphaA+=cpu[i+3];alphaB+=data[j+3];for(let k=0;k<3;k++){const d=Math.abs(cpu[i+k]*cpu[i+3]/255-data[j+k]);diff+=d;max=Math.max(max,d);}if(max>10)over10++;}
     samples.push({t,mean:diff/(W*H*3),fraction:over10/(W*H),alphaRatio:alphaB/alphaA,uploadPixels:draw.uploadPixels});
    }
    result.push({density,parts:motion.parts().length,atlasMembers:backend.atlasMembers,samples,stats:backend.retainedStats()});backend.dispose();gl.getExtension('WEBGL_lose_context').loseContext();
   }return result;
  }''')
  for r in result:
   assert r['parts']==3 and r['atlasMembers']==3 and all(s['uploadPixels']==0 for s in r['samples']),r
   assert max(s['mean'] for s in r['samples'])<1 and max(s['fraction'] for s in r['samples'])<.025 and all(.97<s['alphaRatio']<1.03 for s in r['samples']),r
  print('Actual windmill retained pixels:',result,flush=True)
  page.close()
  page=browser.new_page(viewport={'width':1024,'height':576});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab',wait_until='domcontentloaded',timeout=90000)
  page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=90000)
  c=page.locator('#layered-windmill');before=c.evaluate('c=>c.retainedMotionStats()')
  page.wait_for_function("n=>document.querySelector('#layered-windmill').retainedMotionStats().directFrames>=n",arg=before['directFrames']+5,timeout=20000)
  after=c.evaluate('c=>c.retainedMotionStats()');assert after['active'] and after['parts']==3 and after['nativeFrames']==before['nativeFrames'] and after['pose']['angle']!=before['pose']['angle'],(before,after)
  page.evaluate("document.querySelector('#realm-v2-scene').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
  page.wait_for_function("document.querySelector('#layered-stage').dataset.sceneV2==='native-fallback'",timeout=30000)
  page.wait_for_function("!document.querySelector('#layered-windmill').retainedMotionStats().active && !document.querySelector('#layered-windmill').hasAttribute('data-scene-v2-source')")
  restored=c.evaluate('c=>c.retainedMotionStats()');assert restored['nativeFrames']>after['nativeFrames'] and not errors,(restored,after,errors)
  print('Real windmill retained activation and native restoration:',before,after,restored,flush=True);browser.close()
finally:server.shutdown();server.server_close()
