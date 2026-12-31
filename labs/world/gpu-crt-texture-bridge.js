// Narrow, opt-in exception for the ORIGINAL 55x50 authored CRT only.
// One cached detached CPU source raster and one GPU texture; no readback,
// fallback canvas, per-frame allocation, extra visible surface or RAF.
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {NATIVE_TARGET_VERTEX,NATIVE_TARGET_FRAGMENT} from "./gpu-native-target-owner.js";
import {CRT_BACKING_PIN,makeCrtOpaqueSupportPath,validateCrtOpaqueBacking} from "./crt-opaque-backing.js";
const W=55,H=50,BYTES=W*H*4,KEY="lounge-crt-target",Q=[239,386,294,386,239,436,294,436],S=[0,0,W,H];
const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
export function validateCrtRasterDescriptor(d){
 if(d?.kind!=="native-crt-raster"||d.key!==KEY||!same(d.size,[W,H])||!same(d.source,S)||!same(d.quad,Q)||d.alpha!==1||d.parentLocal!=null||d.painterSlot!=="table:mountain-screen"||
    typeof d.paint!=="function"||(typeof d.revision!=="string"&&!Number.isFinite(d.revision))||d.revision==="")throw Error("HOLD only exact authored lounge CRT raster is allowed");
 return d;
}
function sourceCanvas(){const c=document.createElement("canvas");c.width=W;c.height=H;return c}
function samples(){const a=new Float64Array(256);let n=0,total=0,peak=0,last=0;return {add(v){if(!Number.isFinite(v)||v<0)throw Error("Invalid CRT timing");a[n++%a.length]=v;total+=v;last=v;peak=Math.max(peak,v)},snapshot(){const v=[...a.slice(0,Math.min(n,a.length))].sort((x,y)=>x-y);return {count:n,total,last,max:peak,p95:v.length?v[Math.ceil((v.length-1)*.95)]:0}}}}
export function createBoundedCrtTextureBridge(gl,{hidden=()=>document.hidden,canvasFactory=sourceCanvas,clock=()=>performance.now(),opaqueBacking=null}={}){
 const backingImage=opaqueBacking?validateCrtOpaqueBacking(opaqueBacking):null;
 let program=null,vao=null,uniforms=null,texture=null,source=null,g=null,transfer=null,tg=null,support=null,revision=null,paint=null,closed=false,allocations=0,released=0,uploads=0,draws=0,bytes=0,reuses=0;
 const paintMs=samples(),uploadMs=samples();
 function park(){if(texture){gl.deleteTexture(texture);texture=null;released++}if(source){source.width=source.height=1;source=null;g=null}if(transfer){transfer.width=transfer.height=1;transfer=null;tg=null;support=null}revision=paint=null}
 function dispose(){if(closed)return;park();if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);vao=program=null;closed=true}
 try{
  program=createSceneProgram(gl,NATIVE_TARGET_VERTEX,NATIVE_TARGET_FRAGMENT);vao=gl.createVertexArray();if(!program||!vao)throw Error("CRT sampler allocation");
  uniforms=Object.fromEntries(["uSize","uOrigin","uDx","uDy","uParentOrigin","uParentDx","uParentDy","uTarget","uSource","uTargetSize","uAlpha","uParentClip"].map(k=>[k,gl.getUniformLocation(program,k)]));
  if(Object.values(uniforms).some(u=>u===null))throw Error("CRT sampler ABI");
  gl.useProgram(program);gl.uniform1i(uniforms.uTarget,0);
 }catch(e){dispose();throw e}
 function allocate(){
  source=canvasFactory();if(!source||source.width!==W||source.height!==H||source.isConnected===true)throw Error("HOLD CRT must be a detached exact 55x50 raster");
  g=source.getContext("2d",{alpha:!backingImage});if(!g)throw Error("CRT source context unavailable");
  if(backingImage){transfer=canvasFactory();if(!transfer||transfer===source||transfer.width!==W||transfer.height!==H||transfer.isConnected===true)throw Error("HOLD CRT transfer must be detached exact 55x50");tg=transfer.getContext("2d",{alpha:true});if(!tg)throw Error("CRT transfer context unavailable");support=makeCrtOpaqueSupportPath()}
  texture=gl.createTexture();if(!texture)throw Error("CRT texture allocation");
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
  for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
  allocations++;
 }
 // The common engine calls this once before ordered drawing, with either
 // exactly one source descriptor or nothing. No independent scheduling.
 function prepare(d=null){
  if(closed)throw Error("CRT bridge closed");
  if(hidden()||!d){park();return !hidden()}
  validateCrtRasterDescriptor(d);
  if(revision===d.revision){if(paint!==d.paint)throw Error("Changed CRT painter with unchanged revision");reuses++;return true}
  try{
   if(!texture)allocate();
   const a=clock();g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation="source-over";g.clearRect(0,0,W,H);
   if(backingImage)g.drawImage(backingImage,...CRT_BACKING_PIN.localRect);
   g.save();try{d.paint(g)}finally{g.restore()}
   if(backingImage){tg.setTransform(1,0,0,1,0,0);tg.globalAlpha=1;tg.globalCompositeOperation="source-over";tg.clearRect(0,0,W,H);tg.save();try{tg.clip(support);tg.drawImage(source,0,0)}finally{tg.restore()}}
   paintMs.add(clock()-a);
   if(hidden()){park();return false}
   const b=clock();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
   // Shared target sampler expects the GPU texture row zero to be bottom.
   // HTML canvas source rows start at top; flip only at this bounded upload.
   gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
   try{gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,transfer??source)}
   finally{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)}
   uploadMs.add(clock()-b);uploads++;bytes+=BYTES;revision=d.revision;paint=d.paint;return true;
  }catch(e){park();throw e}
 }
 function sample(d,project,width,height){
  validateCrtRasterDescriptor(d);
  if(closed||hidden()||!texture||revision!==d.revision||paint!==d.paint)throw Error("CRT revision not prepared");
  if(!Array.isArray(project)||project.length!==4||project.some(v=>!Number.isFinite(v))||project[0]<=0||project[1]<=0||!Number.isSafeInteger(width)||width<=0||!Number.isSafeInteger(height)||height<=0)throw Error("Invalid CRT parent projection");
  const [sx,sy,ox,oy]=project;
  gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.uniform2f(uniforms.uSize,width,height);gl.uniform2f(uniforms.uOrigin,239*sx+ox,386*sy+oy);gl.uniform2f(uniforms.uDx,W*sx,0);gl.uniform2f(uniforms.uDy,0,H*sy);
  gl.uniform2f(uniforms.uParentOrigin,0,0);gl.uniform2f(uniforms.uParentDx,1,0);gl.uniform2f(uniforms.uParentDy,0,1);gl.uniform4fv(uniforms.uSource,S);gl.uniform2f(uniforms.uTargetSize,W,H);gl.uniform1f(uniforms.uAlpha,1);gl.uniform1i(uniforms.uParentClip,0);
  // Current framebuffer/scissor/stencil and premultiplied blend are engine-owned.
  gl.drawArrays(gl.TRIANGLES,0,6);draws++;
 }
 return {capabilities:Object.freeze(["bounded-authored-crt-texture",...(backingImage?["bounded-authored-crt-opaque-backing"]:[])]),prepare,sample,park,dispose,rasterQualified:false,
  snapshot:()=>({allocations,released,uploads,uploadBytes:bytes,draws,reuses,residentCpuPixels:(source?W*H:0)+(transfer?W*H:0),opaqueBacking:!!backingImage,residentGpuPixels:texture?W*H:0,paintMs:paintMs.snapshot(),uploadMs:uploadMs.snapshot(),cpuReadbacks:0,closed})};
}
