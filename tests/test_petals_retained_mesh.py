"""Twenty independently moving petals share a single static GPU texture."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/petal-mesh'
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);page=browser.new_page();page.route(url,lambda r:r.fulfill(status=200,content_type='text/html',body='<html><body></body></html>'));page.goto(url)
  result=page.evaluate("""async()=>{
   const {createPetalMotion,petalPose}=await import('/src/rooms/pond/petal-motion.js');
   const {createDirectComposite}=await import('/src/engine/render/scene-v2/direct-composite.js');
   const {createRetainedScene}=await import('/src/engine/render/scene-v2/retained-scene.js');
   const {createGpuSceneBackend}=await import('/src/engine/render/scene-v2/gpu-backend.js');
   const result=[];
   for(const density of [1,2]){
    const W=260*density,H=241*density,make=()=>Object.assign(document.createElement('canvas'),{width:W,height:H}),native=make(),output=make(),brush=native.getContext('2d');
    const graph=createRetainedScene(),motion=createPetalMotion({density});let frame=motion.frame(.27,100);
    const parent={id:'petals',element:native,visible:true,alpha:1,z:1,localZ:0,nestedZ:0,order:0,geometry:[0,0,W,0,0,H,W,H]};
    const group=createDirectComposite(parent,{parts:()=>motion.parts,frame:()=>frame},graph);
    const registry={retained:graph,records:[],get gpuRecords(){return graph.ordered;},geometrySerial:0,shadowSerial:0,shadows:new Map()};
    const renderer=createGpuSceneBackend(output,registry,()=>{}, {sharpGpu:true,allowSoftwareGpu:true});if(!renderer)return {error:'No GPU atlas'};
    while(!renderer.prime()){}const gl=output.getContext('webgl2'),data=new Uint8Array(W*H*4),samples=[];
    for(const [t,a] of [[.27,100],[1.2,100],[3.4,.25],[4.1,.9],[5.5,1.7],[6.1,2.4],[7.5,3],[10,3.2],[12.3,100],[15.7,100]]){
     frame=motion.frame(t,a);group.synchronize();brush.setTransform(density,0,0,density,0,0);brush.clearRect(0,0,260,241);
     for(let i=0;i<20;i++){const p=petalPose(i,t,a);if(!p.visible)break;brush.globalAlpha=p.alpha;brush.save();brush.translate(p.x,p.y);brush.rotate(p.angle);brush.fillStyle='#ffd4ec';brush.beginPath();brush.ellipse(0,0,3,1.5,0,0,Math.PI*2);brush.fill();brush.restore();}
     const rendered=renderer.render();gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,data);const cpu=brush.getImageData(0,0,W,H).data;let diff=0,over10=0,coverageA=0,coverageB=0;
     for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,j=((H-1-y)*W+x)*4;let worst=Math.abs(cpu[i+3]-data[j+3]);coverageA+=cpu[i+3];coverageB+=data[j+3];for(let k=0;k<3;k++){const d=Math.abs(cpu[i+k]*cpu[i+3]/255-data[j+k]);diff+=d;worst=Math.max(worst,d);}if(worst>10)over10++;}
     samples.push({t,a,mean:diff/(W*H*3),fraction:over10/(W*H),alphaRatio:coverageB/Math.max(1,coverageA),uploadPixels:rendered.uploadPixels});
    }
    result.push({density,parts:motion.parts.length,atlasMembers:renderer.atlasMembers,atlasPixels:renderer.atlasPixels,samples,stats:renderer.retainedStats()});renderer.dispose();
   }return result;
  }""")
  assert isinstance(result,list),result
  print('Actual shared petal texture vs vector reference:',result,flush=True)
  for r in result:
   assert r['parts']==20 and r['atlasMembers']==1 and r['atlasPixels']==12*8*max(2,r['density'])**2,r
   assert all(s['uploadPixels']==0 for s in r['samples']),r
   assert max(s['mean'] for s in r['samples'])<.3 and max(s['fraction'] for s in r['samples'])<.004,r
   assert all(.85<s['alphaRatio']<1.15 for s in r['samples']),r
  browser.close()
finally:server.shutdown();server.server_close()
