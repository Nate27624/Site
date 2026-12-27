import {packAtlas} from './atlas-pack.js';
import {createDamageProbe} from './damage-grid.js';
import {canvas2D} from '../canvas-context.js';
import {sceneOrder,normalizeDirtyRect} from './retained-scene.js';

// One texture atlas and one ordered GPU draw for the entire migrated
// scene. Authoring sources upload only when their paint revision changes.
const vertex=`#version 300 es
in vec2 aPosition;
in vec2 aUv;
in vec2 aMin;
in vec2 aMax;
in float aAlpha;
in float aGrade;
in vec2 aLocal;
in vec2 aRamp;
in vec4 aShadow;
in float aShadowAlpha;
in vec2 aParentLocal;
in float aParentClip;
uniform vec2 uSize;
out vec2 vUv;
out vec2 vMin;
out vec2 vMax;
out float vAlpha;
out float vGrade;
out vec2 vLocal;
out vec2 vRamp;
out vec4 vShadow;
out float vShadowAlpha;
out vec2 vParentLocal;
out float vParentClip;
void main(){
 gl_Position=vec4(aPosition/uSize*vec2(2.0,-2.0)+vec2(-1.0,1.0),0.0,1.0);
 vUv=aUv;vMin=aMin;vMax=aMax;vAlpha=aAlpha;vGrade=aGrade;vLocal=aLocal;vRamp=aRamp;vShadow=aShadow;vShadowAlpha=aShadowAlpha;vParentLocal=aParentLocal;vParentClip=aParentClip;
}`;
const fragment=`#version 300 es
precision highp float;
uniform sampler2D uAtlas;
in vec2 vUv;
in vec2 vMin;
in vec2 vMax;
in float vAlpha;
in float vGrade;
in vec2 vLocal;
in vec2 vRamp;
in vec4 vShadow;
in float vShadowAlpha;
in vec2 vParentLocal;
in float vParentClip;
out vec4 color;
void main(){
 if(vParentClip>0.5&&(any(lessThan(vParentLocal,vec2(0.0)))||any(greaterThan(vParentLocal,vec2(1.0)))))discard;
 vec4 t=texture(uAtlas,clamp(vUv,vMin,vMax));
 if(vShadowAlpha>0.0){
  float distance=length((vLocal-vShadow.xy)/vShadow.zw);
  vec4 center=vec4(vec3(25.0,20.0,34.0)/255.0*vShadowAlpha,vShadowAlpha);
  vec4 middle=vec4(vec3(32.0,25.0,39.0)/255.0*vShadowAlpha*.45,vShadowAlpha*.45);
  vec4 shade=distance<.55?mix(center,middle,distance/.55):mix(middle,vec4(0.0),clamp((distance-.55)/.45,0.0,1.0));
  color=shade*t.a;return;
 }
 if(vGrade>0.5&&t.a>0.0){
  vec3 rgb=t.rgb/t.a;
  float l=dot(rgb,vec3(.213,.715,.072));
  rgb=mix(vec3(l),rgb,.76)*.97;
  rgb=clamp((rgb-vec3(.5))*.91+vec3(.5),0.0,1.0);
  t.rgb=rgb*t.a;
 }
 color=t*vAlpha*(vRamp.y>vRamp.x?clamp((vLocal.x-vRamp.x)/(vRamp.y-vRamp.x),0.0,1.0):1.0);
}`;
function shader(gl,type,src){
 const s=gl.createShader(type);if(!s)throw Error('GL shader allocation');
 gl.shaderSource(s,src);gl.compileShader(s);
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const message=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(message||'GL shader compilation');}
 return s;
}
function program(gl){
 const v=shader(gl,gl.VERTEX_SHADER,vertex),f=shader(gl,gl.FRAGMENT_SHADER,fragment),p=gl.createProgram();
 if(!p)throw Error('GL program allocation');
 gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS)){const message=gl.getProgramInfoLog(p);gl.deleteProgram(p);throw Error(message||'GL program link');}
 return p;
}
const corners=[[0,0],[1,0],[0,1],[1,1]],triangles=[0,1,2,2,1,3];
export const sceneAtlasStride=22;
export const retainedNodeFloats=sceneAtlasStride*12;
// A retained node has room for its image and a receiver-local shadow. A
// missing/hidden node is degenerate geometry, not a new buffer allocation.
export function writeSceneNode(data,offset,r,packed,shadow=null){
 const slot=packed.slots.get(r.textureId??r.id);
 if(!r.visible||!slot)return offset;
 // A cropped immutable upload still maps to the original authored UV
 // coordinates. The clipped quad preserves the source's pose and grading.
 const [cropX,cropY]=slot.crop??[0,0],sourceWidth=slot.crop?r.w:slot.width,sourceHeight=slot.crop?r.h:slot.height;
 const u0=(slot.x-cropX)/packed.width,v0=(slot.y-cropY)/packed.height,u1=u0+sourceWidth/packed.width,v1=v0+sourceHeight/packed.height;
 const minX=(slot.x+.5)/packed.width,minY=(slot.y+.5)/packed.height;
 const maxX=(slot.x+slot.width-.5)/packed.width,maxY=(slot.y+slot.height-.5)/packed.height;
 const clip=r.effects?.clip??[0,0,1,1],coverage=r.coverage??[0,0,1,1];
 const l=Math.max(clip[0],coverage[0]),t=Math.max(clip[1],coverage[1]),rr=Math.min(clip[2],coverage[2]),bottom=Math.min(clip[3],coverage[3]);
 if(rr<=l||bottom<=t)return offset;
 const ramp=r.effects?.ramp??[0,0];
 const [x0,y0,x1,y1,x2,y2]=r.geometry;
 const parentLocal=r.parentLocal,pl=parentLocal??[0,0,1,0,0,1,1,1];
 function quad(shade){
  const sx=shade?shade.u/100:0,sy=shade?shade.v/100:0,rx=shade?shade.rx/100:1,ry=shade?shade.ry/100:1,alpha=shade?shade.alpha:0;
  for(const i of triangles){
   const [a,b]=corners[i],u=l+a*(rr-l),v=t+b*(bottom-t);
   data[offset++]=x0+(x1-x0)*u+(x2-x0)*v;data[offset++]=y0+(y1-y0)*u+(y2-y0)*v;
   data[offset++]=u0+(u1-u0)*u;data[offset++]=v0+(v1-v0)*v;
   data[offset++]=minX;data[offset++]=minY;data[offset++]=maxX;data[offset++]=maxY;
   data[offset++]=shade?1:r.alpha;data[offset++]=shade?0:r.grade?1:0;
   data[offset++]=u;data[offset++]=v;data[offset++]=ramp[0];data[offset++]=ramp[1];
   data[offset++]=sx;data[offset++]=sy;data[offset++]=rx;data[offset++]=ry;data[offset++]=alpha;
   data[offset++]=pl[0]+(pl[2]-pl[0])*u+(pl[4]-pl[0])*v;data[offset++]=pl[1]+(pl[3]-pl[1])*u+(pl[5]-pl[1])*v;data[offset++]=parentLocal?1:0;
  }
 }
 quad(null);
 if(shadow&&shadow.alpha>0&&shadow.rx>0&&shadow.ry>0)quad(shadow);
 return offset;
}
export function sceneAtlasVertices(records,packed,shadows=null){
 const ordered=records.filter(r=>r.visible).sort(sceneOrder),data=new Float32Array(ordered.length*retainedNodeFloats);
 let offset=0;for(const r of ordered)offset=writeSceneNode(data,offset,r,packed,shadows?.get(r.element));
 return data.subarray(0,offset);
}
const equalShadow=(a,b)=>a===b||!!a&&!!b&&a.u===b.u&&a.v===b.v&&a.rx===b.rx&&a.ry===b.ry&&a.alpha===b.alpha;
// Pure retained vertex state; GPU only receives whole bytes on topology or
// order changes and merged small ranges otherwise. Authoring records can be
// direct scene nodes or temporary DOM-adapter records during migration.
export function createRetainedVertices(graph,packed){
 let data=new Float32Array(0),version=-1,slots=new Map(),byElement=new Map(),priorShadows=new Map();
 return {update(shadows=new Map(),geometryChanges=null){
  const dirty=new Set(geometryChanges??graph.takeGeometry());
  let rebuild=version!==graph.orderVersion;
  if(rebuild){
   const ordered=graph.ordered;data=new Float32Array(ordered.length*retainedNodeFloats);
   slots=new Map(ordered.map((r,i)=>[r,i]));byElement=new Map(ordered.map(r=>[r.element,r]));version=graph.orderVersion;
   for(const r of ordered)writeSceneNode(data,slots.get(r)*retainedNodeFloats,r,packed,shadows.get(r.element));
  }else{
   for(const [el,previous] of priorShadows){if(!equalShadow(previous,shadows.get(el))&&byElement.has(el))dirty.add(byElement.get(el));}
   for(const [el,now] of shadows){if(!equalShadow(now,priorShadows.get(el))&&byElement.has(el))dirty.add(byElement.get(el));}
  }
  priorShadows=new Map([...shadows].map(([el,shade])=>[el,{...shade}]));
  const changed=rebuild?[]:[...dirty].map(r=>slots.get(r)).filter(i=>i!==undefined).sort((a,b)=>a-b);
  const ranges=[];
  for(const i of changed){
   const start=i*retainedNodeFloats,end=start+retainedNodeFloats,r=graph.ordered[i];
   data.fill(0,start,end);writeSceneNode(data,start,r,packed,shadows.get(r.element));
   const last=ranges.at(-1);if(last&&last.end===start)last.end=end;else ranges.push({start,end});
  }
  return {rebuild,data,ranges,changed:rebuild?slots.size:changed.length,vertexCount:data.length/sceneAtlasStride};
 }};
}
// Probe accelerated capability before discovering hundreds of native
// elements or constructing any optional retained texture. The exact same
// context is subsequently used by the atlas; there is no extra GPU canvas.
export function sceneGpuContext(canvas,{sharpGpu=false,allowSoftwareGpu=false,partialWorldPreserve=false,partialWorldStencil=false}={}){
 try{
  const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:partialWorldPreserve&&partialWorldStencil,preserveDrawingBuffer:partialWorldPreserve,failIfMajorPerformanceCaveat:sharpGpu&&!allowSoftwareGpu});
  if(!gl)return null;
  if(sharpGpu&&!allowSoftwareGpu){
   const info=gl.getExtension('WEBGL_debug_renderer_info');
   const name=String(info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER));
   if(/swiftshader|llvmpipe|softpipe|basic render driver|software rasterizer/i.test(name))return null;
  }
  return gl;
 }catch{return null;}
}
export function createGpuSceneBackend(canvas,registry,onLost,{sharpGpu=false,allowSoftwareGpu=false,paceGpu=false,cropImmutableAlpha=false,probeDamage=false,partialWorld=false,partialWorldStencil=false,partialWorldPreserve=false}={},providedContext=null){
 const init=performance.now(),setupPhases={inventoryMs:0,packingMs:0,programMs:0,textureMs:0,bindingsMs:0};
 const gl=providedContext??sceneGpuContext(canvas,{sharpGpu,allowSoftwareGpu,partialWorldPreserve,partialWorldStencil});
 if(!gl)return null;
 let prog,tex,buffer,vao,scratch=null,scratchPen=null,worldTarget=null,worldColor=null,worldStencil=null,pendingFence=null,paceSupported=paceGpu?null:false;
 let fencesIssued=0,fencesCompleted=0,gpuBusySkips=0,fenceWaitMs=0,maxFenceWaitMs=0;
 const dispose=()=>{
  if(pendingFence){gl.deleteSync(pendingFence.sync);pendingFence=null;}
  if(buffer)gl.deleteBuffer(buffer);if(vao)gl.deleteVertexArray(vao);
  if(tex)gl.deleteTexture(tex);if(prog)gl.deleteProgram(prog);
  if(worldTarget)gl.deleteFramebuffer(worldTarget);if(worldColor)gl.deleteTexture(worldColor);if(worldStencil)gl.deleteRenderbuffer(worldStencil);
  if(scratch)scratch.width=scratch.height=0;
 };
 try{
  const limit=Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE));
  const initialRecords=registry.gpuRecords??registry.records;
  const kindOf=r=>r.sourceKind??r.element.tagName;
  const cropFor=r=>cropImmutableAlpha&&r.coverage&&kindOf(r)==='IMG'
   ?[Math.round(r.coverage[0]*r.w),Math.round(r.coverage[1]*r.h),Math.round(r.coverage[2]*r.w),Math.round(r.coverage[3]*r.h)]:null;
  const required=initialRecords.filter(r=>r.visible||(kindOf(r)==='CANVAS'&&(!r.root||r.registered)));
  const sizes=new Map(required.map(r=>{
   // Static texture resolution follows the low-res scene, not the
   // original artwork's high-resolution image. Dynamic authoring canvases
   // retain their native pixels to avoid a resample on each revision.
   const staticSource=kindOf(r)==='IMG'||(r.root&&!r.registered)||r.element.dataset?.kitchenPart==='gateway-stonework';
   const [x0,y0,x1,y1,x2,y2]=r.geometry;
   const w=!sharpGpu&&staticSource&&r.visible?Math.min(r.w,Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)))):r.w;
   const h=!sharpGpu&&staticSource&&r.visible?Math.min(r.h,Math.max(1,Math.ceil(Math.hypot(x2-x0,y2-y0)))):r.h;
   const key=r.textureId??r.id,crop=cropFor(r);return [key,crop?{id:key,width:crop[2]-crop[0],height:crop[3]-crop[1],crop}:{id:key,width:w,height:h}];
  }));
  setupPhases.inventoryMs=performance.now()-init;const packStart=performance.now();
  const packed=packAtlas([...sizes.values()],{maxWidth:limit,maxHeight:limit,maxArea:Math.min(limit*limit,sharpGpu?16777216:8388608)});
  setupPhases.packingMs=performance.now()-packStart;if(!packed)throw Error('Scene atlas exceeds GPU texture bounds');
  for(const [key,size] of sizes)if(size.crop)packed.slots.get(key).crop=size.crop;
  const programStart=performance.now();prog=program(gl);setupPhases.programMs=performance.now()-programStart;
  const textureStart=performance.now();tex=gl.createTexture();buffer=gl.createBuffer();vao=gl.createVertexArray();
  if(!tex||!buffer||!vao)throw Error('GL resource allocation');
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,packed.width,packed.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  setupPhases.textureMs=performance.now()-textureStart;const bindingsStart=performance.now();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const [name,size,offset] of [['aPosition',2,0],['aUv',2,2],['aMin',2,4],['aMax',2,6],['aAlpha',1,8],['aGrade',1,9],['aLocal',2,10],['aRamp',2,12],['aShadow',4,14],['aShadowAlpha',1,18],['aParentLocal',2,19],['aParentClip',1,21]]){
   const location=gl.getAttribLocation(prog,name);if(location<0)throw Error('Missing GL attribute '+name);
   gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,size,gl.FLOAT,false,sceneAtlasStride*4,offset*4);
  }
  gl.useProgram(prog);gl.uniform2f(gl.getUniformLocation(prog,'uSize'),canvas.width,canvas.height);
  gl.uniform1i(gl.getUniformLocation(prog,'uAtlas'),0);
  gl.viewport(0,0,canvas.width,canvas.height);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0,0,0,0);
  // Experimental persistent transparent world target. Native pointer,
  // waterfall and UI remain outside this target as before. The only new
  // operation is a full-size GL blit after the dirty tiles are replayed.
  if(partialWorldPreserve){
   const attrs=gl.getContextAttributes();
   if(!attrs?.preserveDrawingBuffer||partialWorldStencil&&!attrs.stencil)throw Error('Preserved world buffer unavailable');
  }
  if(partialWorld&&!partialWorldPreserve){
   worldTarget=gl.createFramebuffer();worldColor=gl.createTexture();
   if(!worldTarget||!worldColor)throw Error('Partial world allocation');
   gl.bindTexture(gl.TEXTURE_2D,worldColor);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,canvas.width,canvas.height);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
   gl.bindFramebuffer(gl.FRAMEBUFFER,worldTarget);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,worldColor,0);
   if(partialWorldStencil){
    worldStencil=gl.createRenderbuffer();if(!worldStencil)throw Error('Partial world stencil allocation');
    gl.bindRenderbuffer(gl.RENDERBUFFER,worldStencil);gl.renderbufferStorage(gl.RENDERBUFFER,gl.STENCIL_INDEX8,canvas.width,canvas.height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.STENCIL_ATTACHMENT,gl.RENDERBUFFER,worldStencil);gl.bindRenderbuffer(gl.RENDERBUFFER,null);
   }
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Partial world framebuffer unavailable');
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,tex);
  }
  if(gl.getError()!==gl.NO_ERROR)throw Error('GL atlas initialization');setupPhases.bindingsMs=performance.now()-bindingsStart;
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();onLost();});
  const damage=probeDamage||partialWorld?createDamageProbe(canvas.width,canvas.height):null,externalDamage=[];
  let partialFrames=0,fullFrames=0,scissorDraws=0,damageClears=0,damagePixels=0,blits=0,lastDamage=null;
  const uploadSummary=new Map(),revisions=new Map(),retained=sharpGpu&&registry.retained?createRetainedVertices(registry.retained,packed):null;let primed=0,frames=0,geometry=-1,vertexCount=0,vertexBytes=0,vertexAllocations=0,vertexUpdates=0,partialUploads=0,partialSupported=null,externalSupported=null;
  function upload(r,dirty=null){
   const slot=packed.slots.get(r.textureId??r.id);
   if(!slot||!r.visible||revisions.get(r.textureId??r.id)===r.revision)return false;
   let source=r.element;
   // Sparse immutable art uses its exact source rectangle and texel guard,
   // not a resampled bitmap. If the driver cannot crop DOM images safely,
   // fail the experimental renderer and restore the original native layers.
   if(slot.crop){
    const [x,y]=slot.crop;
    try{
     gl.pixelStorei(gl.UNPACK_ROW_LENGTH,r.w);gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,x);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,y);
     gl.texSubImage2D(gl.TEXTURE_2D,0,slot.x,slot.y,slot.width,slot.height,gl.RGBA,gl.UNSIGNED_BYTE,source);
     // The first render checks context errors before activation. Avoid a
     // synchronous driver round trip for every immutable startup upload.
    }finally{gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0);gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,0);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,0);}
    revisions.set(r.textureId??r.id,r.revision);return slot.width*slot.height;
   }
   // WebGL2 can upload a subrectangle straight from the original DOM
   // source without a CPU readback or an intermediate cropped canvas.
   if(sharpGpu&&dirty&&partialSupported!==false&&revisions.has(r.textureId??r.id)&&slot.width===r.w&&slot.height===r.h){
    const regions=Array.isArray(dirty[0])?dirty:[dirty];let ok=true,pixels=0;
    try{
     gl.pixelStorei(gl.UNPACK_ROW_LENGTH,r.w);
     for(const [x,y,w,h] of regions){
      gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,x);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,y);
      gl.texSubImage2D(gl.TEXTURE_2D,0,slot.x+x,slot.y+y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,source);pixels+=w*h;
     }
     if(partialSupported===null)ok=gl.getError()===gl.NO_ERROR;
    }catch{ok=false;}finally{gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0);gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,0);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,0);}
    partialSupported=ok;
    if(ok){partialUploads+=regions.length;revisions.set(r.textureId??r.id,r.revision);return pixels;}
   }
   if(slot.width!==r.w||slot.height!==r.h){
    scratch??=document.createElement('canvas');scratch.width=slot.width;scratch.height=slot.height;
    scratchPen??=canvas2D(scratch);if(!scratchPen)throw Error('Low-res source projection unavailable');
    scratchPen.clearRect(0,0,slot.width,slot.height);scratchPen.drawImage(r.element,0,0,slot.width,slot.height);source=scratch;
   }
   gl.texSubImage2D(gl.TEXTURE_2D,0,slot.x,slot.y,gl.RGBA,gl.UNSIGNED_BYTE,source);
   revisions.set(r.textureId??r.id,r.revision);return slot.width*slot.height;
  }
  // Explicit, already-cropped texture sources for a future asynchronous
  // producer. The same atlas receives all regions of a revision before the
  // next draw; no DOM source, readback, or alternate renderer is required.
  function publishExternalPatches(r,patches){
   const key=r.textureId??r.id,slot=packed.slots.get(key),prior=revisions.get(key);
   if(externalSupported===false||!sharpGpu||!slot||slot.width!==r.w||slot.height!==r.h||prior===undefined||r.revision<=prior||!Array.isArray(patches)||!patches.length)throw Error('Invalid external texture revision');
   const parts=patches.map(({rect,source})=>({rect:normalizeDirtyRect(rect,r.w,r.h),source}));
   if(parts.some(p=>!p.rect||p.source?.width!==p.rect[2]||p.source?.height!==p.rect[3]))throw Error('Invalid external texture patch bounds');
   gl.bindTexture(gl.TEXTURE_2D,tex);let pixels=0;
   for(const {rect:[x,y,w,h],source} of parts){gl.texSubImage2D(gl.TEXTURE_2D,0,slot.x+x,slot.y+y,gl.RGBA,gl.UNSIGNED_BYTE,source);pixels+=w*h;}
   if(externalSupported===null){externalSupported=gl.getError()===gl.NO_ERROR;if(!externalSupported)throw Error('External texture patch upload failed');}
   revisions.set(key,r.revision);if(partialWorld)externalDamage.push({record:r,rect:parts.map(p=>p.rect)});return {uploads:parts.length,uploadPixels:pixels};
  }
  // Do not queue another full world draw behind unfinished GPU commands.
  // A zero-timeout poll leaves the main pointer and simulation clock free;
  // dirty source revisions accumulate until the next actual draw. The fence
  // is command completion, not a promise of compositor presentation.
  function readyToRender(){
   if(!pendingFence)return true;
   if(gl.isContextLost())throw Error('GL context lost');
   const status=gl.clientWaitSync(pendingFence.sync,0,0);
   if(status===gl.TIMEOUT_EXPIRED){gpuBusySkips++;return false;}
   gl.deleteSync(pendingFence.sync);
   if(status===gl.WAIT_FAILED){pendingFence=null;paceSupported=false;return true;}
   const wait=performance.now()-pendingFence.at;fenceWaitMs+=wait;maxFenceWaitMs=Math.max(maxFenceWaitMs,wait);fencesCompleted++;pendingFence=null;return true;
  }
  function markSubmitted(){
   if(!paceGpu||paceSupported===false)return;
   if(pendingFence)throw Error('Previous GPU draw still pending');
   const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
   if(!sync){paceSupported=false;return;}
   paceSupported=true;pendingFence={sync,at:performance.now()};fencesIssued++;gl.flush();
  }
  // Development-only exact same-pose proof. Read the retained target,
  // replay the entire identical atlas into the normal output, and compare.
  // Never call during a performance run or use the readback to present.
  function validateWorld(){
   if((!worldTarget&&!partialWorldPreserve)||!vertexCount)return null;
   const size=canvas.width*canvas.height*4,prior=new Uint8Array(size),reference=new Uint8Array(size);
   gl.bindFramebuffer(gl.FRAMEBUFFER,worldTarget);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,prior);
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);
   gl.bindTexture(gl.TEXTURE_2D,tex);gl.bindVertexArray(vao);gl.useProgram(prog);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,vertexCount);
   gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,reference);
   if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error('World validation readback unavailable');
   let channels=0,pixels=0,max=0,total=0,minX=canvas.width,minY=canvas.height,maxX=-1,maxY=-1;
   for(let i=0;i<size;i+=4){let changed=false;for(let c=0;c<4;c++){const d=Math.abs(prior[i+c]-reference[i+c]);if(d){channels++;changed=true;max=Math.max(max,d);total+=d;}}
    if(changed){pixels++;const x=i/4%canvas.width,y=Math.floor(i/4/canvas.width);minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);}
   }
   return {channels,pixels,max,mean:total/size,bounds:pixels?[minX,minY,maxX,maxY]:null};
  }
  return {
   kind:'webgl2',atlasPixels:packed.area,atlasMembers:sizes.size,croppedPixels:[...sizes.values()].reduce((n,s)=>n+(s.crop?s.width*s.height:0),0),cropCount:[...sizes.values()].filter(s=>s.crop).length,setupPhases:()=>({...setupPhases}),
   needsRebuild:()=>(registry.gpuRecords??registry.records).some(r=>{if(!r.visible)return false;const slot=packed.slots.get(r.textureId??r.id);return !slot||cropImmutableAlpha&&(slot.crop||r.coverage)&&(slot.crop??[]).join(',')!==(cropFor(r)??[]).join(',');}),
   prime(){
    // Keep native source surfaces visible during initial uploads and
    // spread the texture work across normal animation frames.
    const start=performance.now();let count=0;
    while(primed<initialRecords.length&&count<6){
     if(upload(initialRecords[primed++]))count++;
     if(count&&performance.now()-start>=2)break;
    }
    return primed===initialRecords.length;
   },
   progress:()=>({loaded:primed,total:initialRecords.length}),
   publishExternalPatches,readyToRender,validateWorld,damageStats:()=>damage?.stats()??null,resetDamage:()=>damage?.reset(),worldDamageStats:()=>({enabled:partialWorld,stencil:partialWorldStencil,preserve:partialWorldPreserve,partialFrames,fullFrames,scissorDraws,damageClears,damagePixels,blits,lastDamage}),
   pacingStats:()=>({requested:paceGpu,supported:paceSupported,fencesIssued,fencesCompleted,gpuBusySkips,pending:!!pendingFence,meanFenceWaitMs:fencesCompleted?fenceWaitMs/fencesCompleted:0,maxFenceWaitMs}),
   retainedStats:()=>({vertexBytes,vertexAllocations,vertexUpdates,vertices:vertexCount,partialUploads,partialSupported,topUploads:[...uploadSummary].map(([id,v])=>({id,...v})).sort((a,b)=>b.pixels-a.pixels).slice(0,12)}),
   render(){
    if(gl.isContextLost())throw Error('GL context lost');
    gl.bindTexture(gl.TEXTURE_2D,tex);let uploads=0,uploadPixels=0;
    const changedTextures=retained?registry.retained.takeTextures():registry.records,geometryChanges=retained?registry.retained.takeGeometry():null;
    const damagePlan=damage&&retained?damage.update(registry.retained.ordered,externalDamage.length?[...changedTextures,...externalDamage.splice(0)]:changedTextures,registry.shadows,geometryChanges):null;
    for(const item of changedTextures){const r=retained?item.record:item;const pixels=upload(r,retained?item.rect:null);if(pixels){uploads++;uploadPixels+=pixels;if(sharpGpu){const old=uploadSummary.get(r.id)??{label:r.definition?.id??r.element.dataset?.kitchenPart??r.element.dataset?.motion??r.id,count:0,pixels:0};old.count++;old.pixels+=pixels;uploadSummary.set(r.id,old);}}}
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    const nextGeometry=registry.geometrySerial+':'+(registry.shadowSerial??0);
    if(retained){
     const next=retained.update(registry.shadows??new Map(),geometryChanges);vertexCount=next.vertexCount;
     if(next.rebuild){gl.bufferData(gl.ARRAY_BUFFER,next.data,gl.DYNAMIC_DRAW);vertexBytes+=next.data.byteLength;vertexAllocations++;}
     else for(const {start,end} of next.ranges){const slice=next.data.subarray(start,end);gl.bufferSubData(gl.ARRAY_BUFFER,start*4,slice);vertexBytes+=slice.byteLength;vertexUpdates++;}
    }else if(geometry!==nextGeometry){
     const data=sceneAtlasVertices(registry.records,packed,registry.shadows);
     gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);vertexCount=data.length/sceneAtlasStride;geometry=nextGeometry;vertexBytes+=data.byteLength;vertexAllocations++;
    }
    gl.useProgram(prog);
    if(worldTarget||partialWorldPreserve){
     const plan=damagePlan??{coverage:1,pixels:canvas.width*canvas.height,scissorRects:1,rectangles:[[0,0,canvas.width,canvas.height]]};
     lastDamage={coverage:plan.coverage,pixels:plan.pixels,scissorRects:plan.scissorRects,tile:plan.tile??0};
     gl.bindFramebuffer(gl.FRAMEBUFFER,worldTarget);
     if((worldStencil||partialWorldPreserve&&partialWorldStencil)&&plan.coverage<1&&plan.rectangles.length){
      // Encode the union of all changed tiles into the stencil. One
      // ordered atlas draw then visits only those tiles; no repeated
      // per-rectangle vertex replay. Clear old colors at the same time.
      gl.disable(gl.SCISSOR_TEST);gl.stencilMask(0xff);gl.clearStencil(0);gl.clear(gl.STENCIL_BUFFER_BIT);
      gl.enable(gl.SCISSOR_TEST);gl.clearStencil(1);
      for(const [l,t,r,b] of plan.rectangles){
       gl.scissor(l,canvas.height-b,r-l,b-t);gl.clear(gl.COLOR_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);damageClears++;
      }
      gl.disable(gl.SCISSOR_TEST);gl.enable(gl.STENCIL_TEST);gl.stencilMask(0);gl.stencilFunc(gl.EQUAL,1,0xff);gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP);
      gl.drawArrays(gl.TRIANGLES,0,vertexCount);scissorDraws++;
      gl.disable(gl.STENCIL_TEST);gl.stencilMask(0xff);
     }else{
      gl.enable(gl.SCISSOR_TEST);
      for(const [l,t,r,b] of plan.rectangles){
       gl.scissor(l,canvas.height-b,r-l,b-t);gl.clear(gl.COLOR_BUFFER_BIT);damageClears++;
       gl.drawArrays(gl.TRIANGLES,0,vertexCount);scissorDraws++;
      }
      gl.disable(gl.SCISSOR_TEST);
     }
     if(worldTarget){
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,worldTarget);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
      gl.blitFramebuffer(0,0,canvas.width,canvas.height,0,0,canvas.width,canvas.height,gl.COLOR_BUFFER_BIT,gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);blits++;
     }
     damagePixels+=plan.pixels;
     if(plan.coverage<1)partialFrames++;else fullFrames++;
    }else{gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,vertexCount);}
    if((frames++%120===0)&&gl.getError()!==gl.NO_ERROR)throw Error('GL atlas publication');
    markSubmitted();
    return {drawCalls:1,uploads,uploadPixels};
   },
   dispose
  };
 }catch{dispose();return null;}
}
