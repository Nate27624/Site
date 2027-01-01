// Opt-in fixed original local raster; one source canvas, one target texture.
// Registry retains and owns a unique verified bitmap across ordinary parking.
import {createMonitorMotion} from "./monitor-motion.js";
const W=514,H=191,PIXELS=W*H,BYTES=PIXELS*4,IMAGE_PIXELS=771*287;
const asError=(phase,error)=>Error("HOLD monitor "+phase+": "+String(error?.message??error),{cause:error});
export function createNativeMonitorRaster(gl,image,{hidden=()=>false,makeCanvas=(w,h)=>typeof OffscreenCanvas==="function"?new OffscreenCanvas(w,h):Object.assign(document.createElement("canvas"),{width:w,height:h}),now=()=>performance.now()}={}){
 if(image?.width!==771||image?.height!==287)throw Error("HOLD monitor source: missing exact bitmap");
 if(typeof gl.getError!=="function"||typeof gl.isContextLost!=="function")throw Error("HOLD monitor GL: missing upload error authority");
 let surface=null,uploads=0,bytes=0,paints=0,sourceAllocations=0,sourceReleases=0,sourceSamples=[],uploadSamples=[],checkSamples=[];
 let uploadAttempts=0,sourceFailures=0,glFailures=0,guardChecks=0,guardLostChecks=0,lastFailure=null;
 const push=(a,x)=>{if(a.length===512)a.shift();a.push(x)};
 const stat=a=>{const x=a.slice().sort((a,b)=>a-b),at=p=>x[Math.max(0,Math.ceil(x.length*p)-1)]??0;return {samples:x.length,p50:at(.5),p95:at(.95),p99:at(.99),max:x.at(-1)??0};};
 let source;
 try{source=createMonitorMotion(image,{makeCanvas(w,h){
  if(hidden()||surface||w!==W||h!==H)throw Error("Monitor source allocation cap");
  const candidate=makeCanvas(w,h);
  if(candidate?.width!==W||candidate?.height!==H){if(candidate)candidate.width=candidate.height=1;throw Error("Monitor source dimensions");}
  surface=candidate;sourceAllocations++;return surface;
 }});}catch(error){throw asError("source initialization",error);}
 function park(){if(surface){source.release();surface=null;sourceReleases++;}}
 // One pre-/post-transaction GL error query only for each changed raster
 // revision, never each crop, reuse, hidden frame or general world frame.
 // A pre-existing error cannot be attributed to the new upload; hold anyway.
 function checked(phase,readError=true){
  const began=now();
  try{
   guardLostChecks++;if(gl.isContextLost())throw Error("context lost ("+phase+")");
   if(readError){guardChecks++;const code=gl.getError();if(code!==gl.NO_ERROR)throw Error("WebGL error 0x"+code.toString(16)+" ("+phase+")");
    guardLostChecks++;if(gl.isContextLost())throw Error("context lost ("+phase+")");}
  }finally{push(checkSamples,now()-began);}
 }
 function rejected(phase,error){
  if(phase==="source")sourceFailures++;else glFailures++;
  const fault=asError(phase,error);lastFailure=fault.message;
  // The target owner also deletes its texture and rejects its entire frame.
  // No new monitor revision or successful upload may survive this transaction.
  park();throw fault;
 }
 function paint(texture,pose){
  if(hidden()||!texture||!Object.isFrozen(pose)||!Number.isFinite(pose.t)||pose.t<0||!Number.isFinite(pose.activation)||pose.activation>pose.t)throw Error("Invalid monitor raster revision");
  try{checked("before raster upload");}catch(error){rejected("GL preflight",error);}
  try{
   const t=now();source.activate(pose.activation);source.update(pose.t,false);paints++;push(sourceSamples,now()-t);
   if(hidden()||surface?.width!==W||surface.height!==H)throw Error("Monitor raster source hidden or invalid");
  }catch(error){rejected("source",error);}
  try{
   checked("before transfer",false);
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
   const u=now();
   try{
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    uploadAttempts++;gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,surface);
   }finally{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);push(uploadSamples,now()-u);}
   checked("after raster upload");
  }catch(error){rejected("GL upload",error);}
  uploads++;bytes+=BYTES;return true;
 }
 return Object.freeze({paint,park,snapshot:()=>({paints,uploads,bytes,uploadAttempts,sourceFailures,glFailures,lastFailure,guardChecks,guardLostChecks,sourceAllocations,sourceReleases,sourcePixels:surface?PIXELS:0,sourceByteCap:BYTES,uploadByteCap:BYTES,bitmapPixels:IMAGE_PIXELS,bitmapByteCap:IMAGE_PIXELS*4,cpuSourceMs:stat(sourceSamples),cpuUploadCallMs:stat(uploadSamples),cpuGuardCheckMs:stat(checkSamples),performanceProxy:true})});
}
