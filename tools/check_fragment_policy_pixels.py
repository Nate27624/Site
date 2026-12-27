"""Actual WebGL baseline-vs-lab fixture, identical alpha/grade/clip/shadow poses."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact

p=argparse.ArgumentParser(description=__doc__);p.add_argument('--baseline',type=Path,required=True);p.add_argument('--candidate',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
servers=[server_for(p.resolve()) for p in (a.baseline,a.candidate)]
# Read each exact staged module from its own local server. One browser,
# deterministic scene and test sequence. No wall-clock pose dependence.
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  captures=[]
  for server in servers:
   page=browser.new_page();url=f'http://127.0.0.1:{server.server_port}/fragment-fixture'
   page.route(url,lambda route:route.fulfill(status=200,content_type='text/html',body='<html><body></body></html>'));page.goto(url)
   captures.append(page.evaluate('''async()=>{
    const {createGpuSceneBackend}=await import('/src/engine/render/scene-v2/gpu-backend.js');
    const {createRetainedScene}=await import('/src/engine/render/scene-v2/retained-scene.js');
    const output=Object.assign(document.createElement('canvas'),{width:159,height:113});
    const graph=createRetainedScene(),shadows=new Map();
    function node(id,order,alpha,grade){
     const element=Object.assign(document.createElement('canvas'),{width:92,height:71}),g=element.getContext('2d');
     g.fillStyle='rgba(214,122,71,.81)';g.fillRect(9,7,67,51);
     const fade=g.createRadialGradient(42,36,2,42,36,40);fade.addColorStop(0,'#25a2dd');fade.addColorStop(1,'#25a2dd00');
     g.fillStyle=fade;g.fillRect(0,0,92,71);g.clearRect(23,12,8,8);g.fillStyle='rgba(255,180,80,.004)';g.fillRect(3,3,1,1);
     return {id,element,w:92,h:71,visible:true,registered:true,root:null,z:order,localZ:0,nestedZ:0,order,revision:0,geometry:[0,0,92,0,0,71,92,71],alpha,grade,effects:{clip:[.04,.03,.93,.91],ramp:[.18,.34]}};
    }
    const base=node('base',1,1,false),over=node('over',2,.72,true);graph.add(base);graph.add(over);
    const registry={retained:graph,records:[base,over],get gpuRecords(){return graph.ordered;},geometrySerial:0,shadowSerial:0,shadows};
    const gpu=createGpuSceneBackend(output,registry,()=>{},{sharpGpu:true,allowSoftwareGpu:true});if(!gpu)throw Error('No GPU');while(!gpu.prime()){}
    const gl=output.getContext('webgl2'),result=[];
    for(let i=0;i<16;i++){
     const angle=i*.13,c=Math.cos(angle),s=Math.sin(angle);
     over.geometry=[[0,0],[92,0],[0,71],[92,71]].flatMap(([x,y])=>[70+(x-46)*c-(y-35)*s,52+(x-46)*s+(y-35)*c]);
     over.parentLocal=i%2?[-.1,.1,1.1,.1,-.1,.9,1.1,.9]:null;graph.geometryChanged(over);
     shadows.set(base.element,{u:5+i*7,v:95-i*6,rx:8+i*.8,ry:19-i*.35,alpha:.42});
     shadows.set(over.element,{u:95-i*8,v:10+i*5,rx:23,ry:7+i*.4,alpha:.37});
     gpu.render();const data=new Uint8Array(output.width*output.height*4);gl.readPixels(0,0,output.width,output.height,gl.RGBA,gl.UNSIGNED_BYTE,data);
     let bytes='';for(let p=0;p<data.length;p+=8192)bytes+=String.fromCharCode(...data.subarray(p,p+8192));result.push(btoa(bytes));
    }gpu.dispose();return result;
   }'''));page.close()
  browser.close()
 import base64
 result={'baseline':artifact(a.baseline),'candidate':artifact(a.candidate),'samples':[]}
 for i,(x,y) in enumerate(zip(*captures)):
  x,y=base64.b64decode(x),base64.b64decode(y);d=[abs(a-b) for a,b in zip(x,y)]
  result['samples'].append({'pose':i,'differentChannels':sum(v>0 for v in d),'maxDelta':max(d),'mean':sum(d)/len(d)})
 a.out.write_text(json.dumps(result,indent=2)+'\n');print(result,flush=True)
 assert all(r['maxDelta']<=1 and r['mean']<.001 for r in result['samples']),result
finally:
 for server in servers:server.shutdown();server.server_close()
