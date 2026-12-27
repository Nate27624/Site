"""Original orrery source: static rings/shaft, moving planet and star nodes."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/orrery-mesh'
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);page=browser.new_page();page.route(url,lambda r:r.fulfill(status=200,content_type='text/html',body='<html><body></body></html>'));page.goto(url)
  result=page.evaluate("""async()=>{
   const {createOrreryParts,orreryPose,paintOrrery}=await import('/src/rooms/observatory/orrery-motion.js');const {paintOriginalOrrery}=await import('/tests/orrery-native-reference.js');
   const {createDirectComposite}=await import('/src/engine/render/scene-v2/direct-composite.js');
   const {createRetainedScene}=await import('/src/engine/render/scene-v2/retained-scene.js');
   const {createGpuSceneBackend}=await import('/src/engine/render/scene-v2/gpu-backend.js');
   const art=new Image();art.src='/assets/layered/accent-atlas.webp';await art.decode();const result=[];
   for(const density of [1,2]){
    const W=226*density,H=229*density,canvas=()=>Object.assign(document.createElement('canvas'),{width:W,height:H}),native=canvas(),output=canvas(),brush=native.getContext('2d'),readback=canvas().getContext('2d',{willReadFrequently:true}),original=canvas(),ref=original.getContext('2d'),refReadback=canvas().getContext('2d',{willReadFrequently:true});
    const graph=createRetainedScene(),parts=createOrreryParts(art,density);let frame=orreryPose(0,0);
    const parent={id:'orrery',element:native,visible:true,alpha:1,z:1,localZ:0,nestedZ:0,order:0,geometry:[0,0,W,0,0,H,W,H]};
    const composite=createDirectComposite(parent,{parts:()=>parts,frame:()=>frame},graph);
    const registry={retained:graph,records:[],get gpuRecords(){return graph.ordered;},geometrySerial:0,shadowSerial:0,shadows:new Map()};
    const renderer=createGpuSceneBackend(output,registry,()=>{}, {sharpGpu:true,allowSoftwareGpu:true});if(!renderer)return {error:'No GPU atlas'};while(!renderer.prime()){}
    const gl=output.getContext('webgl2'),data=new Uint8Array(W*H*4),samples=[];
    for(const [t,sweep] of [[0,0],[2,.5],[5,1.6],[8,3.1],[10,4.5],[14,5.9],[20,6.28],[31,0],[45,3.2],[60,1.4]]){
     frame=orreryPose(t,sweep);composite.synchronize();brush.resetTransform();brush.clearRect(0,0,W,H);brush.scale(density,density);paintOrrery(brush,art,frame);ref.resetTransform();ref.clearRect(0,0,W,H);ref.scale(density,density);paintOriginalOrrery(ref,art,t,sweep);
     const out=renderer.render();gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,data);readback.clearRect(0,0,W,H);readback.drawImage(native,0,0);const cpu=readback.getImageData(0,0,W,H).data;refReadback.clearRect(0,0,W,H);refReadback.drawImage(original,0,0);const rawRef=refReadback.getImageData(0,0,W,H).data;let nativeDiff=0;for(let i=0;i<cpu.length;i++)nativeDiff+=Math.abs(cpu[i]-rawRef[i]);let diff=0,over10=0,alpha=0,alphaA=0,alphaB=0;
     for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,j=((H-1-y)*W+x)*4;let worst=Math.abs(cpu[i+3]-data[j+3]);alpha+=worst;alphaA+=cpu[i+3];alphaB+=data[j+3];for(let k=0;k<3;k++){const d=Math.abs(cpu[i+k]*cpu[i+3]/255-data[j+k]);diff+=d;worst=Math.max(worst,d);}if(worst>10)over10++;}samples.push({t,sweep,mean:diff/(W*H*3),fraction:over10/(W*H),alphaMean:alpha/(W*H),alphaRatio:alphaB/alphaA,nativeDiff,uploads:out.uploadPixels});
    }
    result.push({density,parts:parts.length,atlasMembers:renderer.atlasMembers,atlasPixels:renderer.atlasPixels,samples,stats:renderer.retainedStats()});renderer.dispose();
   }return result;
  }""")
  assert isinstance(result,list),result;print('Orrery retained mesh vs authored native:',result,flush=True)
  for r in result:
   assert r['parts']==23 and r['atlasMembers']==11 and all(s['uploads']==0 for s in r['samples']),r
   assert max(s['mean'] for s in r['samples'])<=.8 and max(s['fraction'] for s in r['samples'])<=.02,r
   assert all(.98<s['alphaRatio']<1.02 and s['nativeDiff']==0 for s in r['samples']),r
  browser.close()
finally:server.shutdown();server.server_close()
