// Opt-in fixed original local raster; one source canvas, one target texture.
// Registry retains and owns a unique verified bitmap across ordinary parking.
import {createMonitorMotion} from "./monitor-motion.js";
const W=514,H=191,PIXELS=W*H,BYTES=PIXELS*4,IMAGE_PIXELS=771*287;
export function createNativeMonitorRaster(gl,image,{hidden=()=>false,makeCanvas=(w,h)=>typeof OffscreenCanvas==="function"?new OffscreenCanvas(w,h):Object.assign(document.createElement("canvas"),{width:w,height:h}),now=()=>performance.now()}={}){
 if(image?.width!==771||image?.height!==287)throw Error("Missing exact monitor raster bitmap");
 let surface=null,uploads=0,bytes=0,paints=0,sourceAllocations=0,sourceReleases=0,sourceSamples=[],uploadSamples=[];
 const push=(a,x)=>{if(a.length===512)a.shift();a.push(x)};
 const stat=a=>{const x=a.slice().sort((a,b)=>a-b),at=p=>x[Math.max(0,Math.ceil(x.length*p)-1)]??0;return {samples:x.length,p50:at(.5),p95:at(.95),p99:at(.99),max:x.at(-1)??0};};
 const source=createMonitorMotion(image,{makeCanvas(w,h){if(hidden()||surface||w!==W||h!==H)throw Error("Monitor source allocation cap");surface=makeCanvas(w,h);if(surface.width!==W||surface.height!==H)throw Error("Monitor source dimensions");sourceAllocations++;return surface;}});
 function park(){if(surface){source.release();surface=null;sourceReleases++;}}
 function paint(texture,pose){
  if(hidden()||!texture||!Object.isFrozen(pose)||!Number.isFinite(pose.t)||pose.t<0||!Number.isFinite(pose.activation)||pose.activation>pose.t)throw Error("Invalid monitor raster revision");
  const t=now();source.activate(pose.activation);source.update(pose.t,false);paints++;push(sourceSamples,now()-t);
  if(hidden()||surface?.width!==W||surface.height!==H)throw Error("Monitor raster source hidden or invalid");
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
  const u=now();gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  try{gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,surface);uploads++;bytes+=BYTES;}
  finally{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);}
  push(uploadSamples,now()-u);
 }
 return Object.freeze({paint,park,snapshot:()=>({paints,uploads,bytes,sourceAllocations,sourceReleases,sourcePixels:surface?PIXELS:0,sourceByteCap:BYTES,uploadByteCap:BYTES,bitmapPixels:IMAGE_PIXELS,bitmapByteCap:IMAGE_PIXELS*4,cpuSourceMs:stat(sourceSamples),cpuUploadCallMs:stat(uploadSamples),performanceProxy:true})});
}
