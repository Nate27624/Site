"""Actual authored blossom atlas: nineteen retained branch updates, no texture copies."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/blossom-mesh-fixture'
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);page=browser.new_page();page.route(url,lambda r:r.fulfill(status=200,content_type='text/html',body='<html><body></body></html>'));page.goto(url)
  result=page.evaluate("""async()=>{
   const {branchBounds,createBlossomCompositeParts,blossomWidth:W,blossomHeight:H}=await import('/src/rooms/pond/blossom-composite.js');
   const {createDirectComposite}=await import('/src/engine/render/scene-v2/direct-composite.js');
   const {createRetainedScene}=await import('/src/engine/render/scene-v2/retained-scene.js');
   const {createGpuSceneBackend}=await import('/src/engine/render/scene-v2/gpu-backend.js');
   const sheet=new Image();sheet.src='/assets/layered/blossom-branches.png';const [branches]=await Promise.all([fetch('/assets/layered/blossom-motion.json').then(r=>r.json()),sheet.decode()]);
   const make=()=>Object.assign(document.createElement('canvas'),{width:W,height:H}),native=make(),output=make(),brush=native.getContext('2d');
   const graph=createRetainedScene(),parts=createBlossomCompositeParts(sheet,branches);let frame=0;
   const parent={id:'tree',element:native,visible:true,alpha:1,z:1,localZ:0,nestedZ:0,order:0,geometry:[0,0,W,0,0,H,W,H]};
   const composite=createDirectComposite(parent,{parts:()=>parts,frame:()=>frame},graph);
   const registry={retained:graph,records:[],get gpuRecords(){return graph.ordered;},geometrySerial:0,shadowSerial:0,shadows:new Map()};
   const renderer=createGpuSceneBackend(output,registry,()=>{}, {sharpGpu:true,allowSoftwareGpu:true});if(!renderer)return {error:'No GPU atlas'};
   while(!renderer.prime()){}const gl=output.getContext('webgl2'),data=new Uint8Array(W*H*4),samples=[];
   for(const f of [0,1,5,11,17,23,29,35,41,47,53,59,65,71,77,83,89,95,107]){
    frame=f;composite.synchronize();brush.clearRect(0,0,W,H);brush.drawImage(sheet,0,0,W,H,0,0,W,H);
    branches.forEach(([px,py,angles],i)=>{const [x,y,w,h]=branchBounds[i];brush.save();brush.translate(px,py);brush.rotate(angles[f]);brush.drawImage(sheet,(i+1)%4*W+x,Math.floor((i+1)/4)*H+y,w,h,x-px,y-py,w,h);brush.restore();});
    const rendered=renderer.render();gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,data);const cpu=brush.getImageData(0,0,W,H).data;let difference=0,over10=0,alphaDifference=0;
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,j=((H-1-y)*W+x)*4;let worst=Math.abs(cpu[i+3]-data[j+3]);alphaDifference+=worst;for(let k=0;k<3;k++){const d=Math.abs(cpu[i+k]*cpu[i+3]/255-data[j+k]);difference+=d;worst=Math.max(worst,d);}if(worst>10)over10++;}
    samples.push({frame:f,mean:difference/(W*H*3),fraction:over10/(W*H),alphaMean:alphaDifference/(W*H),uploads:rendered.uploadPixels});
   }
   const stats=renderer.retainedStats();renderer.dispose();return {samples,stats,parts:parts.length};
  }""")
  assert 'error' not in result,result
  assert result['parts']==13 and result['stats']['vertexAllocations']==1 and result['stats']['vertexUpdates']>0,result
  assert all(s['uploads']==0 for s in result['samples']),result
  print('Authored blossom direct GPU vs native canvas:',result,flush=True)
  # Keep a visual gate; this is an early experiment, not a release waiver.
  assert max(s['mean'] for s in result['samples'])<=.8 and max(s['fraction'] for s in result['samples'])<=.02,result
  browser.close()
finally:server.shutdown();server.server_close()
