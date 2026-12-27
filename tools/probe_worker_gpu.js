// Development-only feasibility probe: same existing retained WebGL backend
// in a dedicated worker, not an alternate production renderer.
import {createGpuSceneBackend} from '../src/engine/render/scene-v2/gpu-backend.js';
import {createRetainedScene} from '../src/engine/render/scene-v2/retained-scene.js';
export async function renderWorkerProbe(output,image,makeCanvas,onLost=()=>{}){
 const W=output.width,H=output.height,graph=createRetainedScene();
 // Backend currently consumes DOM-shaped source metadata; explicit source
 // descriptors would replace these temporary probe labels in a migration.
 image.tagName='IMG';image.dataset={};
 const tile=makeCanvas(128,64);if(!tile.tagName)tile.tagName='CANVAS';if(!tile.dataset)tile.dataset={};const pen=tile.getContext('2d');
 pen.fillStyle='rgba(250,90,45,.72)';pen.fillRect(0,0,128,64);
 function node(id,element,z,geometry){return {id,element,w:element.width,h:element.height,visible:true,registered:true,root:null,z,localZ:0,nestedZ:0,order:z,revision:0,geometry,alpha:1};}
 const base=node('base',image,0,[0,0,W,0,0,H,W,H]),dynamic=node('dynamic',tile,1,[80,50,208,50,80,114,208,114]);graph.add(base);graph.add(dynamic);
 const registry={retained:graph,records:[base,dynamic],geometrySerial:0,shadowSerial:0,shadows:new Map()};
 const started=performance.now(),renderer=createGpuSceneBackend(output,registry,onLost,{sharpGpu:true,allowSoftwareGpu:true});if(!renderer){const gl=output.getContext('webgl2');throw Error('Backend initialization failed: context='+!!gl+' lost='+gl?.isContextLost()+' error='+gl?.getError());}while(!renderer.prime()){}const gpuCreatedMs=performance.now()-started;
 const gl=output.getContext('webgl2');function sample(){const data=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,data);return data;}
 renderer.render();const first=sample();pen.fillStyle='#34d7ac';pen.fillRect(7,9,11,13);dynamic.revision++;graph.textureChanged(dynamic,[7,9,11,13]);const update=renderer.render(),after=sample();
 return {first,after,gpuCreatedMs,uploadPixels:update.uploadPixels,partialUploads:renderer.retainedStats().partialUploads,gl,renderer};
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){self.onmessage=async e=>{
 try{const {canvas,bitmap}=e.data;let lost=false,result=await renderWorkerProbe(canvas,bitmap,(w,h)=>new OffscreenCanvas(w,h),()=>{lost=true;});const {first,after,gpuCreatedMs,uploadPixels,partialUploads,renderer}=result;
  self.postMessage({first,after,gpuCreatedMs,uploadPixels,partialUploads,lost},[first.buffer,after.buffer]);renderer.dispose();bitmap.close();
 }catch(error){self.postMessage({error:String(error?.stack||error)});}
};}
