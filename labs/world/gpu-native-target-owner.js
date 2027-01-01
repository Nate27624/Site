// Shared GPU-local native source target owner. Local geometry only, no CPU pixel
// surfaces. Producer owns pose/revision and immutable command array identity.
// A target may yield several ordered crop outputs or an alpha-depth consumer.
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
const finite=a=>Array.isArray(a)&&a.every(Number.isFinite);
const affine=a=>finite(a)&&a.length===8&&Math.abs(a[6]-a[2]-a[4]+a[0])<=1e-6&&Math.abs(a[7]-a[3]-a[5]+a[1])<=1e-6;
const scope=c=>["clip-push","clip-pop","native-stroke-union"].includes(c.kind);
const allowedLocal=c=>[undefined,"sprite","shape","textured-mesh","repeat-sprite","clip-push","clip-pop","native-stroke-union"].includes(c.kind);
const positiveInt=n=>Number.isSafeInteger(n)&&n>0;
export const NATIVE_TARGET_VERTEX=`#version 300 es
precision highp float;
uniform vec2 uSize;
uniform vec2 uOrigin,uDx,uDy,uParentOrigin,uParentDx,uParentDy;
out vec2 vLocal,vParent;
void main(){
 vec2 p=vec2((gl_VertexID==1||gl_VertexID==3||gl_VertexID==4)?1.:0.,
             (gl_VertexID==2||gl_VertexID==4||gl_VertexID==5)?1.:0.);
 vec2 xy=uOrigin+uDx*p.x+uDy*p.y;
 vLocal=p;vParent=uParentOrigin+uParentDx*p.x+uParentDy*p.y;
 gl_Position=vec4(xy.x/uSize.x*2.-1.,1.-xy.y/uSize.y*2.,0.,1.);
}`;
export const NATIVE_TARGET_FRAGMENT=`#version 300 es
precision highp float;
uniform sampler2D uTarget;
uniform vec4 uSource;
uniform vec2 uTargetSize;
uniform float uAlpha;
uniform bool uParentClip;
in vec2 vLocal,vParent;
out vec4 frag;
void main(){
 if(uParentClip&&(any(lessThan(vParent,vec2(0.)))||any(greaterThan(vParent,vec2(1.)))))discard;
 vec2 xy=clamp(uSource.xy+vLocal*uSource.zw,uSource.xy+vec2(.5),uSource.xy+uSource.zw-vec2(.5));
 // Native target uses top-left logical coordinates; OpenGL render target
 // row zero is bottom. Flip exactly once, never in immutable source upload.
 frag=texture(uTarget,vec2(xy.x/uTargetSize.x,1.-xy.y/uTargetSize.y))*uAlpha;
}`;
export function planNativeTargets(specs,{maxPixels=450000,maxTargets=8,maxDim=2048,maxCommands=1024,maxPixelsWithStencil=150000}={}){
 if(!specs||typeof specs!=="object"||Array.isArray(specs)||![maxPixels,maxTargets,maxDim,maxCommands,maxPixelsWithStencil].every(positiveInt))throw Error("Invalid native target budget");
 const table=new Map();let pixels=0,stencilPixels=0;
 for(const [key,s] of Object.entries(specs)){
  if(!key||!s||!positiveInt(s.width)||!positiveInt(s.height)||s.width>maxDim||s.height>maxDim||s.stencil!==undefined&&typeof s.stencil!=="boolean"||s.raster!==undefined&&typeof s.raster!=="boolean"||s.raster&&(key!=="desk-monitors-target"||s.width!==514||s.height!==191||s.stencil))throw Error("Invalid native target spec "+key);
  const shape=Object.freeze({width:s.width,height:s.height,stencil:!!s.stencil,...(s.raster?{raster:true}:{})});
  pixels+=shape.width*shape.height;if(shape.stencil)stencilPixels+=shape.width*shape.height;table.set(key,shape);
 }
 if(table.size>maxTargets||pixels>maxPixels||stencilPixels>maxPixelsWithStencil)throw Error("Native target residency budget exceeded");
 return {table,pixels,stencilPixels,maxCommands};
}
export function validateNativeTargetGroups(groups,plan,cache=new Map(),validateLocal=()=>{}){
 const seen=new Map();let children=0;
 for(const g of groups){
  if(g?.kind!=="native-target-group")throw Error("Invalid target descriptor");
  const spec=plan.table.get(g.key);
  if(!spec||g.width!==undefined&&g.width!==spec.width||g.height!==undefined&&g.height!==spec.height||
     g.size!==undefined&&(!finite(g.size)||g.size.length!==2||g.size[0]!==spec.width||g.size[1]!==spec.height)||
     g.size===undefined&&(g.width===undefined||g.height===undefined))throw Error("Unpinned native target resolution");
  if(typeof g.revision!=="string"&&!Number.isFinite(g.revision)||g.revision==="")throw Error("Invalid native target revision");
  if(!Array.isArray(g.commands)||g.commands.length>plan.maxCommands||g.commands.some(c=>!c||!allowedLocal(c)))throw Error("HOLD unsupported local target primitive");
  if(spec.raster?(!g.rasterPose||!Object.isFrozen(g.rasterPose)||!Number.isFinite(g.rasterPose.t)||g.rasterPose.t<0||!Number.isFinite(g.rasterPose.activation)||g.rasterPose.activation>g.rasterPose.t||g.commands.length!==0||g.stencil!==false||!positiveInt(g.revision)):g.rasterPose!==undefined)throw Error("Unpinned original monitor raster descriptor");
  if(g.commands.some(scope)&&!spec.stencil)throw Error("HOLD target has no local stencil attachment");
  const [x,y,w,h]=g.source??[];
  if(!finite(g.source)||g.source.length!==4||x<0||y<0||w<1||h<1||x+w>spec.width||y+h>spec.height||
     !affine(g.quad)||!Number.isFinite(g.alpha)||g.alpha<0||g.alpha>1||
     g.parentLocal!=null&&!affine(g.parentLocal))throw Error("Invalid native target crop/affine/alpha");
  const same=seen.get(g.key);
  if(same&&(same.revision!==g.revision||same.commands!==g.commands||same.rasterPose!==g.rasterPose))throw Error("Conflicting target outputs in one frame");
  const prior=cache.get(g.key);
  if(prior?.revision===g.revision&&(prior.commands!==g.commands||prior.rasterPose!==g.rasterPose))throw Error("Changed commands with unchanged target revision");
  if(!same){seen.set(g.key,g);children+=g.commands.length;if(prior?.revision!==g.revision&&!spec.raster)validateLocal(g.commands,spec)}
 }
 if(children>plan.maxCommands)throw Error("Native local target frame capacity");
 return {seen,children};
}
export function createNativeTargetOwner(gl,specs,{hidden=()=>false,validateLocal=()=>{},maxPixels,maxTargets,maxDim,maxCommands,maxPixelsWithStencil,monitorRaster=null}={}){
 const plan=planNativeTargets(specs,{maxPixels,maxTargets,maxDim:Math.min(maxDim??2048,gl.getParameter(gl.MAX_TEXTURE_SIZE)),maxCommands,maxPixelsWithStencil});
 if(!!monitorRaster!==!!plan.table.get("desk-monitors-target")?.raster)throw Error("HOLD monitor raster owner/spec mismatch");
 const cache=new Map();let program=null,vao=null,uniforms=null,closed=false,builds=0,reuses=0,draws=0,allocations=0,released=0,residentPixels=0;
 function remove(target){
  if(target.stencil)gl.deleteRenderbuffer(target.stencil);
  if(target.fbo)gl.deleteFramebuffer(target.fbo);
  if(target.tex)gl.deleteTexture(target.tex);
  if(target.resident){residentPixels-=target.width*target.height;released++}
 }
 function park(){for(const v of cache.values())remove(v);cache.clear();monitorRaster?.park()}
 function dispose(){if(closed)return;park();if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);vao=program=null;closed=true}
 try{
  program=createSceneProgram(gl,NATIVE_TARGET_VERTEX,NATIVE_TARGET_FRAGMENT);vao=gl.createVertexArray();
  if(!program||!vao)throw Error("Native target sampler allocation");
  uniforms=Object.fromEntries(["uSize","uOrigin","uDx","uDy","uParentOrigin","uParentDx","uParentDy","uTarget","uSource","uTargetSize","uAlpha","uParentClip"].map(k=>[k,gl.getUniformLocation(program,k)]));
  if(Object.values(uniforms).some(u=>u===null))throw Error("Native target sampler ABI");
  gl.useProgram(program);gl.uniform1i(uniforms.uTarget,0);
 }catch(e){dispose();throw e}
 function allocate(key){
  const spec=plan.table.get(key),target={width:spec.width,height:spec.height,tex:null,fbo:null,stencil:null,resident:false,revision:null,commands:null};
  try{
   target.tex=gl.createTexture();if(!spec.raster)target.fbo=gl.createFramebuffer();if(!target.tex||!spec.raster&&!target.fbo)throw Error("Native target FBO allocation");
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,target.tex);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,spec.width,spec.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
   for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
   if(spec.raster){target.resident=true;residentPixels+=spec.width*spec.height;allocations++;return target;}
   gl.bindFramebuffer(gl.FRAMEBUFFER,target.fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target.tex,0);
   if(spec.stencil){
    target.stencil=gl.createRenderbuffer();if(!target.stencil)throw Error("Native target stencil allocation");
    gl.bindRenderbuffer(gl.RENDERBUFFER,target.stencil);gl.renderbufferStorage(gl.RENDERBUFFER,gl.STENCIL_INDEX8,spec.width,spec.height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.STENCIL_ATTACHMENT,gl.RENDERBUFFER,target.stencil);
   }
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("HOLD native target framebuffer incomplete");
   target.resident=true;residentPixels+=spec.width*spec.height;allocations++;return target;
  }catch(e){remove(target);if(spec.raster)throw Error("HOLD monitor GL allocation: "+String(e?.message??e),{cause:e});throw e}
 }
 // Explicit prepass: caller must not have an active parent clip/depth scope.
 // All target revisions prepared before any parent clear/draw. Only the opt-in
 // raster transaction checks GL errors; normal native targets do not query.
 // Caller-owned restoreParent reinstates frame state even on failure.
 function prepare(groups,{renderLocal,restoreParent}){
  if(closed)throw Error("Native target owner closed");
  if(hidden()){park();return false}
  if(typeof renderLocal!=="function"||typeof restoreParent!=="function")throw Error("Native target engine callbacks required");
  const {seen}=validateNativeTargetGroups(groups,plan,cache,validateLocal);
  let touched=false;
  try{
   // A missing actor has no resident target; no hidden/reduced stale alpha plane.
   for(const [key,v] of cache)if(!seen.has(key)){touched=true;remove(v);cache.delete(key);if(plan.table.get(key).raster)monitorRaster.park()}
   for(const [key,g] of seen){
    if(hidden()){touched=true;park();return false}
    let v=cache.get(key);if(v?.revision===g.revision){reuses++;continue}
    touched=true;if(!v){v=allocate(key);cache.set(key,v)}
    if(plan.table.get(key).raster){v.revision=null;v.commands=null;v.rasterPose=undefined;if(monitorRaster.paint(v.tex,g.rasterPose)!==true)throw Error("HOLD monitor GL upload unconfirmed");v.revision=g.revision;v.commands=g.commands;v.rasterPose=g.rasterPose;builds++;continue}
    // Never sample the texture while rendering its framebuffer.
    gl.bindTexture(gl.TEXTURE_2D,null);gl.bindFramebuffer(gl.FRAMEBUFFER,v.fbo);
    gl.viewport(0,0,v.width,v.height);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.disable(gl.DEPTH_TEST);gl.colorMask(true,true,true,true);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);
    if(v.stencil){gl.stencilMask(255);gl.clearStencil(0)}gl.clear(gl.COLOR_BUFFER_BIT|(v.stencil?gl.STENCIL_BUFFER_BIT:0));
    v.revision=null;v.commands=null;
    renderLocal(g.commands,{width:v.width,height:v.height,stencil:!!v.stencil,projection:[1,1,0,0],rect:[0,0,v.width,v.height]});
    v.revision=g.revision;v.commands=g.commands;builds++;
   }
   return true;
  }catch(e){park();throw e}finally{if(touched)restoreParent()}
 }
 function sample(g,projection,width,height){
  if(closed||hidden())throw Error("Native target not visible");
  const v=cache.get(g.key);if(!v||v.revision!==g.revision||(v.commands!==g.commands||v.rasterPose!==g.rasterPose))throw Error("Native target revision not prepared");
  if(!finite(projection)||projection.length!==4||projection[0]<=0||projection[1]<=0||!positiveInt(width)||!positiveInt(height))throw Error("Invalid target projection");
  const [sx,sy,ox,oy]=projection,q=g.quad,p=g.parentLocal??[0,0,1,0,0,1,1,1];
  // Preserve current parent stencil/scissor/framebuffer. Draw only in its
  // ordered slot. Parent clip applies to the already composited local target.
  gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,v.tex);
  gl.uniform2f(uniforms.uSize,width,height);gl.uniform2f(uniforms.uOrigin,q[0]*sx+ox,q[1]*sy+oy);
  gl.uniform2f(uniforms.uDx,(q[2]-q[0])*sx,(q[3]-q[1])*sy);gl.uniform2f(uniforms.uDy,(q[4]-q[0])*sx,(q[5]-q[1])*sy);
  gl.uniform2f(uniforms.uParentOrigin,p[0],p[1]);gl.uniform2f(uniforms.uParentDx,p[2]-p[0],p[3]-p[1]);gl.uniform2f(uniforms.uParentDy,p[4]-p[0],p[5]-p[1]);
  gl.uniform4fv(uniforms.uSource,g.source);gl.uniform2f(uniforms.uTargetSize,v.width,v.height);gl.uniform1f(uniforms.uAlpha,g.alpha);gl.uniform1i(uniforms.uParentClip,g.parentLocal?1:0);
  gl.drawArrays(gl.TRIANGLES,0,6);draws++;
 }
 // Borrowed texture for alpha-only consumers; caller owns its ordering/binding,
 // never deletes it. Handle valid only until park, next absent actor or dispose.
 function borrow(key,revision){const v=cache.get(key);if(!v||v.revision!==revision||closed||hidden())throw Error("Native alpha target revision unavailable");return {texture:v.tex,width:v.width,height:v.height,origin:"bottom-left",premultiplied:true}}
 return {capabilities:Object.freeze(["native-target-group","native-target-reuse-multiple-outputs",...(plan.stencilPixels?["native-target-local-stencil"]:[]),...(monitorRaster?["native-monitor-raster"]:[])]),rasterQualified:false,plan,
  prepare,sample,borrow,park,dispose,snapshot:()=>({builds,reuses,draws,allocations,released,residentPixels,targetCount:cache.size,cpuPixelUploads:monitorRaster?.snapshot().uploads??0,cpuReadbacks:0,...(monitorRaster?{monitorRaster:monitorRaster.snapshot()}:{}),closed})};
}
