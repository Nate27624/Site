import {NATIVE_WORLD_POINT_GLSL,NATIVE_LINE_WIND_GLSL} from "./native-line-membership.js";
import {createGpuWorldLiveCache} from './gpu-world-live-cache.js';
import {packAtlas} from './atlas-pack.js';
import {canvas2D} from '../canvas-context.js';
import {sceneOrder} from './retained-scene.js';

// One texture atlas and one ordered GPU draw for the entire migrated
// scene. Authoring sources upload only when their paint revision changes.
const vertex=`#version 300 es
in vec4 iWorldX;
in vec2 iWorldY;
in vec4 iUv;
in vec4 iClamp;
in vec4 iLocal;
in vec4 iMeta;
in vec2 iRamp;
in vec4 iShadow;
in vec4 iParentX;
in vec2 iParentY;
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
 int n=gl_VertexID;
 vec2 corner=vec2(n==1||n==4||n==5?1.0:0.0,n==2||n==3||n==5?1.0:0.0);
 vec2 local=iLocal.xy+corner*(iLocal.zw-iLocal.xy);
 vec2 pos=iWorldX.xy+iWorldX.zw*local.x+iWorldY*local.y;
 gl_Position=vec4(pos/uSize*vec2(2.0,-2.0)+vec2(-1.0,1.0),0.0,1.0);
 vUv=iUv.xy+(iUv.zw-iUv.xy)*local;vMin=iClamp.xy;vMax=iClamp.zw;
 vAlpha=iMeta.x;vGrade=iMeta.y;vParentClip=iMeta.z;vShadowAlpha=iMeta.w;
 vLocal=local;vRamp=iRamp;vShadow=iShadow;
 vParentLocal=iParentX.xy+iParentX.zw*local.x+iParentY*local.y;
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
// Same vertex shader, exact packed instances and original sample path. The
// optional fragment adds only the original binary line winding predicate.
export const SCENE_ANALYTIC_CLIP_FRAGMENT=fragment.replace(
 "precision highp float;","precision highp float;\nprecision highp int;\nuniform int uClipEnabled;\nuniform vec2 uSize;\nuniform vec4 uProj;\nuniform vec4 uClipEdges[4];"
).replace("void main(){",`void main(){
 if(uClipEnabled!=0){
  ${NATIVE_WORLD_POINT_GLSL}
  int wind=0;
  for(int j=0;j<4;j++){
   vec4 e=uClipEdges[j];vec2 a=e.xy,b=e.zw;
   ${NATIVE_LINE_WIND_GLSL}
  }
  if(wind==0)discard;
 }
`);
export function createAnalyticClipSceneProgram(gl){
 let v=null,f=null,p=null;
 try{v=shader(gl,gl.VERTEX_SHADER,vertex);f=shader(gl,gl.FRAGMENT_SHADER,SCENE_ANALYTIC_CLIP_FRAGMENT);p=gl.createProgram();
  if(!p)throw Error('Analytic clip program allocation');
  gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p)||'Analytic clip link');
  return p;
 }catch(e){if(p)gl.deleteProgram(p);throw e;}finally{if(v)gl.deleteShader(v);if(f)gl.deleteShader(f);}
}
// Optional native packed two-page program. The native packed ABI writes
// iMeta.y=page only on this path (ordinary packed commands never grade).
// Preserve original texel clamps, alpha/ramp and analytic clip in both pages.
export function createDualPageAnalyticClipSceneProgram(gl){
 const v=vertex.replace("out float vGrade;","out float vGrade;\nflat out int vPage;")
  .replace("vGrade=iMeta.y;","vGrade=0.0;vPage=int(iMeta.y);");
 const f=SCENE_ANALYTIC_CLIP_FRAGMENT.replace("uniform sampler2D uAtlas;","uniform sampler2D uAtlas;\nuniform sampler2D uAtlasSecond;\nflat in int vPage;")
  .replace("vec4 t=texture(uAtlas,clamp(vUv,vMin,vMax));","vec2 uv=clamp(vUv,vMin,vMax);vec4 t=vPage==0?texture(uAtlas,uv):texture(uAtlasSecond,uv);");
 if(v===vertex||f===SCENE_ANALYTIC_CLIP_FRAGMENT||!f.includes("texture(uAtlasSecond,uv)"))throw Error("HOLD exact dual page shader construction");
 return createSceneProgram(gl,v,f);
}
function shader(gl,type,src){
 const s=gl.createShader(type);if(!s)throw Error('GL shader allocation');
 gl.shaderSource(s,src);gl.compileShader(s);
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const message=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(message||'GL shader compilation');}
 return s;
}
export function createSceneProgram(gl,vsrc=vertex,fsrc=fragment){
 const v=shader(gl,gl.VERTEX_SHADER,vsrc),f=shader(gl,gl.FRAGMENT_SHADER,fsrc),p=gl.createProgram();
 if(!p)throw Error('GL program allocation');
 gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS)){const message=gl.getProgramInfoLog(p);gl.deleteProgram(p);throw Error(message||'GL program link');}
 return p;
}
// A single quad descriptor replaces six redundant vertex records. The
// shader expands corners in painter order via gl_VertexID.
export function primeBatchBudget(adaptive,elapsedFrame,gap){
 return {maxCount:!adaptive?6:gap>50||elapsedFrame>12?3:gap>26||elapsedFrame>8?6:24,timeBudget:adaptive&&elapsedFrame>8?1:2,pixelBudget:adaptive?524288:Infinity};
}
export const sceneInstanceStride=34;
export const retainedNodeFloats=sceneInstanceStride*2;
// A retained node has room for its image and a receiver-local shadow. A
// missing/hidden node is degenerate geometry, not a new buffer allocation.
export function writeSceneNodeInstances(data,offset,r,packed,shadow=null,cropShadow=false){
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
  // The shader returns transparent beyond the ellipse radius. Restrict
  // its raster quad to a conservatively padded receiver-local footprint,
  // preserving the source UV, clip, and gradient coordinate at every point.
  const pad=.0001,local=shade&&cropShadow?[Math.max(l,sx-rx-pad),Math.max(t,sy-ry-pad),Math.min(rr,sx+rx+pad),Math.min(bottom,sy+ry+pad)]:[l,t,rr,bottom];
  if(local[2]<=local[0]||local[3]<=local[1])return;
  data.set([x0,y0,x1-x0,y1-y0,x2-x0,y2-y0,
   u0,v0,u1,v1,minX,minY,maxX,maxY,...local,
   shade?1:r.alpha,shade?0:r.grade?1:0,parentLocal?1:0,alpha,ramp[0],ramp[1],
   sx,sy,rx,ry,pl[0],pl[1],pl[2]-pl[0],pl[3]-pl[1],pl[4]-pl[0],pl[5]-pl[1]],offset);
  offset+=sceneInstanceStride;
 }
 quad(null);
 if(shadow&&shadow.alpha>0&&shadow.rx>0&&shadow.ry>0)quad(shadow);
 return offset;
}
export function sceneAtlasInstances(records,packed,shadows=null,cropShadow=false){
 const ordered=records.filter(r=>r.visible).sort(sceneOrder),data=new Float32Array(ordered.length*retainedNodeFloats);
 let offset=0;for(const r of ordered)offset=writeSceneNodeInstances(data,offset,r,packed,shadows?.get(r.element),cropShadow);
 return data.subarray(0,offset);
}
const equalShadow=(a,b)=>a===b||!!a&&!!b&&a.u===b.u&&a.v===b.v&&a.rx===b.rx&&a.ry===b.ry&&a.alpha===b.alpha;
// Pure retained instance state; GPU only receives whole bytes on topology or
// order changes and merged small ranges otherwise. Authoring records can be
// direct scene nodes or temporary DOM-adapter records during migration.
export function createRetainedInstances(graph,packed,{cropShadow=false}={}){
 let data=new Float32Array(0),version=-1,slots=new Map(),byElement=new Map(),priorShadows=new Map();
 return {update(shadows=new Map()){
  const dirty=new Set(graph.takeGeometry());
  let rebuild=version!==graph.orderVersion;
  if(rebuild){
   const ordered=graph.ordered;data=new Float32Array(ordered.length*retainedNodeFloats);
   slots=new Map(ordered.map((r,i)=>[r,i]));byElement=new Map(ordered.map(r=>[r.element,r]));version=graph.orderVersion;
   for(const r of ordered)writeSceneNodeInstances(data,slots.get(r)*retainedNodeFloats,r,packed,shadows.get(r.element),cropShadow);
  }else{
   for(const [el,previous] of priorShadows){if(!equalShadow(previous,shadows.get(el))&&byElement.has(el))dirty.add(byElement.get(el));}
   for(const [el,now] of shadows){if(!equalShadow(now,priorShadows.get(el))&&byElement.has(el))dirty.add(byElement.get(el));}
  }
  priorShadows=new Map([...shadows].map(([el,shade])=>[el,{...shade}]));
  const changed=rebuild?[]:[...dirty].map(r=>slots.get(r)).filter(i=>i!==undefined).sort((a,b)=>a-b);
  const ranges=[];
  for(const i of changed){
   const start=i*retainedNodeFloats,end=start+retainedNodeFloats,r=graph.ordered[i];
   data.fill(0,start,end);writeSceneNodeInstances(data,start,r,packed,shadows.get(r.element),cropShadow);
   const last=ranges.at(-1);if(last&&last.end===start)last.end=end;else ranges.push({start,end});
  }
  return {rebuild,data,ranges,changed:rebuild?slots.size:changed.length,instanceCount:data.length/sceneInstanceStride};
 }};
}
// Probe accelerated capability before discovering hundreds of native
// elements or constructing any optional retained texture. The exact same
// context is subsequently used by the atlas; there is no extra GPU canvas.
export function sceneGpuContext(canvas,{sharpGpu=false,allowSoftwareGpu=false}={}){
 try{
  const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:sharpGpu&&!allowSoftwareGpu});
  if(!gl)return null;
  if(sharpGpu&&!allowSoftwareGpu){
   const info=gl.getExtension('WEBGL_debug_renderer_info');
   const name=String(info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER));
   if(/swiftshader|llvmpipe|softpipe|basic render driver|software rasterizer/i.test(name))return null;
  }
  return gl;
 }catch{return null;}
}
export function createGpuSceneBackend(canvas,registry,onLost,{sharpGpu=false,allowSoftwareGpu=false,cropImmutableAlpha=false,reuseGpuResize=false,gpuPrimeBudget=false,gpuShadowCrop=false,gpuLiveStaticWorld=false}={},providedContext=null){
 const init=performance.now(),setupPhases={inventoryMs:0,packingMs:0,programMs:0,textureMs:0,bindingsMs:0};
 const gl=providedContext??sceneGpuContext(canvas,{sharpGpu,allowSoftwareGpu});
 if(!gl)return null;
 let prog,tex,buffer,vao,scratch=null,scratchPen=null,liveCache=null;
 const dispose=()=>{
  liveCache?.dispose();
  if(buffer)gl.deleteBuffer(buffer);if(vao)gl.deleteVertexArray(vao);
  if(tex)gl.deleteTexture(tex);if(prog)gl.deleteProgram(prog);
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
   const key=r.textureId??r.id,crop=cropFor(r);
   // Only the viewport-length waterfall body changes intrinsic height.
   // Reserve capacity in the same atlas for its exact future source pixels.
   const variable=reuseGpuResize&&r.element.id==='layered-water-body'&&!crop;
   if(variable)return [key,{id:key,width:r.w,height:Math.min(limit,Math.max(r.h,2048)),contentWidth:r.w,contentHeight:r.h}];
   return [key,crop?{id:key,width:crop[2]-crop[0],height:crop[3]-crop[1],crop}:{id:key,width:w,height:h}];
  }));
  setupPhases.inventoryMs=performance.now()-init;const packStart=performance.now();
  const packed=packAtlas([...sizes.values()],{maxWidth:limit,maxHeight:limit,maxArea:Math.min(limit*limit,sharpGpu?16777216:8388608)});
  setupPhases.packingMs=performance.now()-packStart;if(!packed)throw Error('Scene atlas exceeds GPU texture bounds');
  for(const [key,size] of sizes){
   const slot=packed.slots.get(key);if(size.crop)slot.crop=size.crop;
   if(size.contentHeight){slot.capacityHeight=slot.height;slot.width=size.contentWidth;slot.height=size.contentHeight;}
  }
  const programStart=performance.now();prog=createSceneProgram(gl);setupPhases.programMs=performance.now()-programStart;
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
  for(const [name,size,offset] of [['iWorldX',4,0],['iWorldY',2,4],['iUv',4,6],['iClamp',4,10],['iLocal',4,14],['iMeta',4,18],['iRamp',2,22],['iShadow',4,24],['iParentX',4,28],['iParentY',2,32]]){
   const location=gl.getAttribLocation(prog,name);if(location<0)throw Error('Missing GL attribute '+name);
   gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,size,gl.FLOAT,false,sceneInstanceStride*4,offset*4);gl.vertexAttribDivisor(location,1);
  }
  gl.useProgram(prog);gl.uniform2f(gl.getUniformLocation(prog,'uSize'),canvas.width,canvas.height);
  gl.uniform1i(gl.getUniformLocation(prog,'uAtlas'),0);
  gl.viewport(0,0,canvas.width,canvas.height);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0,0,0,0);
  if(gl.getError()!==gl.NO_ERROR)throw Error('GL atlas initialization');setupPhases.bindingsMs=performance.now()-bindingsStart;
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();onLost();});
  const uploadSummary=new Map(),revisions=new Map(),retained=sharpGpu&&registry.retained?createRetainedInstances(registry.retained,packed,{cropShadow:gpuShadowCrop}):null;let primed=0,frames=0,geometry=-1,instanceCount=0,vertexBytes=0,vertexAllocations=0,vertexUpdates=0,partialUploads=0,partialSupported=null,rasterResizes=0,sourceResizes=0,rebuildReason=null,lastPrimeFrame=null,primeBatches=0,primeLargestBatch=0,primeUploads=0,skippedOriginalUpdates=0,liveCacheBypass=false;const primeSourceCosts=[];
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
  // Geometry dirt accumulates in the retained graph while its original
  // renderer is not being drawn. On deopt, synchronize its latest CPU
  // instances and GPU buffer before displaying it in the very same frame.
  // Do not simultaneously assemble/upload a second world every cached frame.
  function synchronizeOriginal(){
   gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
   const nextGeometry=registry.geometrySerial+':'+(registry.shadowSerial??0);
   if(retained){
    const next=retained.update(registry.shadows??new Map());instanceCount=next.instanceCount;
    if(next.rebuild){gl.bufferData(gl.ARRAY_BUFFER,next.data,gl.DYNAMIC_DRAW);vertexBytes+=next.data.byteLength;vertexAllocations++;}
    else for(const {start,end} of next.ranges){const slice=next.data.subarray(start,end);gl.bufferSubData(gl.ARRAY_BUFFER,start*4,slice);vertexBytes+=slice.byteLength;vertexUpdates++;}
   }else if(geometry!==nextGeometry){
    const data=sceneAtlasInstances(registry.records,packed,registry.shadows,gpuShadowCrop);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);instanceCount=data.length/sceneInstanceStride;geometry=nextGeometry;vertexBytes+=data.byteLength;vertexAllocations++;
   }
  }
  if(gpuLiveStaticWorld&&retained)liveCache=createGpuWorldLiveCache({gl,sourceTexture:tex,sourceProgram:prog,sourceVao:vao,sourceBuffer:buffer,vertex,fragment,makeProgram:createSceneProgram,packed,writeInstances:sceneAtlasInstances,writeNode:(data,offset,r,atlas,shadow)=>writeSceneNodeInstances(data,offset,r,atlas,shadow,gpuShadowCrop),stride:sceneInstanceStride});
  return {
   kind:'webgl2',atlasPixels:packed.area,atlasMembers:sizes.size,croppedPixels:[...sizes.values()].reduce((n,s)=>n+(s.crop?s.width*s.height:0),0),cropCount:[...sizes.values()].filter(s=>s.crop).length,setupPhases:()=>({...setupPhases}),
   get rebuildReason(){return rebuildReason;},
   needsRebuild:()=>(registry.gpuRecords??registry.records).some(r=>{
    if(!r.visible)return false;const slot=packed.slots.get(r.textureId??r.id);
    if(!slot||cropImmutableAlpha&&(slot.crop||r.coverage)&&(slot.crop??[]).join(',')!==(cropFor(r)??[]).join(',')){rebuildReason='texture membership/crop: '+r.id;return true;}
    if(slot.capacityHeight&&(slot.height!==r.h||slot.width!==r.w)){
     if(r.h>slot.capacityHeight||r.w!==slot.width||r.h<1){rebuildReason='waterfall atlas capacity: '+r.id;return true;}
     // Update only the texture's sampling bounds, not its allocated area.
     slot.height=r.h;sourceResizes++;
    }
    return false;
   }),
   prime(ms=performance.now()){
    // Keep the actual native scene responsive while the GPU is primed.
    // On a healthy frame, many tiny uploads can fit the existing 2ms
    // budget. Isolate a large transfer and back off when frames run late.
    const start=performance.now(),elapsedFrame=Math.max(0,start-ms),gap=lastPrimeFrame===null?16.7:ms-lastPrimeFrame;
    lastPrimeFrame=ms;
    const {maxCount,timeBudget,pixelBudget}=primeBatchBudget(gpuPrimeBudget,elapsedFrame,gap);
    let count=0,pixels=0;
    while(primed<initialRecords.length&&count<maxCount){
     const record=initialRecords[primed],slot=packed.slots.get(record.textureId??record.id);
     const estimate=record.visible&&slot&&revisions.get(record.textureId??record.id)!==record.revision?slot.width*slot.height:0;
     if(gpuPrimeBudget&&count>0&&estimate+pixels>pixelBudget)break;
     primed++;const begin=performance.now(),uploaded=upload(record);
     if(uploaded){count++;primeUploads++;pixels+=uploaded;primeSourceCosts.push({id:record.id,label:record.definition?.id??record.element?.dataset?.kitchenPart??record.id,pixels:uploaded,ms:performance.now()-begin});}
     if(count&&performance.now()-start>=timeBudget)break;
     if(gpuPrimeBudget&&pixels>=pixelBudget)break;
    }
    primeBatches++;primeLargestBatch=Math.max(primeLargestBatch,count);
    return primed===initialRecords.length;
   },
   progress:()=>({loaded:primed,total:initialRecords.length}),
   setLiveStaticWorldBypass(value){liveCacheBypass=!!value;return liveCache?liveCacheBypass:null;},
   liveStaticWorldProof(){
    if(!liveCache?.stats().active||gl.isContextLost())return null;
    synchronizeOriginal();
    const w=canvas.width,h=canvas.height,a=new Uint8Array(w*h*4),b=new Uint8Array(w*h*4);
    gl.bindVertexArray(vao);gl.useProgram(prog);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArraysInstanced(gl.TRIANGLES,0,6,instanceCount);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a);
    if(!liveCache.drawProof(registry.retained.ordered,registry.shadows??new Map(),w,h))return null;
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);
    let total=0,max=0,alpha=0,above10=0;
    for(let i=0;i<a.length;i+=4){
     let peak=Math.abs(a[i+3]-b[i+3]);alpha=Math.max(alpha,peak);
     for(let j=0;j<3;j++)peak=Math.max(peak,Math.abs(a[i+j]-b[i+j]));
     total+=peak;max=Math.max(max,peak);above10+=Number(peak>10);
    }
    return {mean:total/(w*h),max,alpha,fractionAbove10:above10/(w*h),pixels:w*h};
   },
   shadowCropProof(){
    if(!gl||gl.isContextLost()||!registry.shadows?.size)return null;
    const records=registry.gpuRecords??registry.records,shadows=registry.shadows;
    const original=sceneAtlasInstances(records,packed,shadows,false),cropped=sceneAtlasInstances(records,packed,shadows,true);
    const count=gl.drawingBufferWidth*gl.drawingBufferHeight,before=new Uint8Array(count*4),after=new Uint8Array(count*4);
    const draw=(data,out)=>{
     gl.bindTexture(gl.TEXTURE_2D,tex);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);gl.useProgram(prog);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArraysInstanced(gl.TRIANGLES,0,6,data.length/sceneInstanceStride);
     gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,out);
    };
    let beforeArea=0,afterArea=0,receivers=0;
    const area=(data,at)=>Math.abs(data[at+2]*data[at+5]-data[at+3]*data[at+4])*(data[at+16]-data[at+14])*(data[at+17]-data[at+15]);
    for(let i=0;i<original.length;i+=sceneInstanceStride)if(original[i+21]>0){beforeArea+=area(original,i);receivers++;}
    for(let i=0;i<cropped.length;i+=sceneInstanceStride)if(cropped[i+21]>0)afterArea+=area(cropped,i);
    try{
     draw(original,before);draw(cropped,after);
     if(gl.getError()!==gl.NO_ERROR)throw Error('Shadow crop framebuffer diagnostic');
     let sum=0,max=0,changed=0,alpha=0;
     for(let i=0;i<before.length;i+=4){let peak=Math.abs(before[i+3]-after[i+3]);alpha=Math.max(alpha,peak);for(let j=0;j<3;j++)peak=Math.max(peak,Math.abs(before[i+j]-after[i+j]));sum+=peak;max=Math.max(max,peak);changed+=Number(peak>0);}
     return {mean:sum/count,max,alpha,changed,count,beforeArea,afterArea,receivers,ids:[...shadows.keys()].map(e=>e.id)};
    }finally{
     // Restore the retained buffer exactly, not a separately ordered
     // compact draw, before normal animation resumes.
     const restored=retained?.update(shadows)?.data??sceneAtlasInstances(registry.records,packed,shadows,gpuShadowCrop);
     gl.bufferData(gl.ARRAY_BUFFER,restored,gl.DYNAMIC_DRAW);instanceCount=restored.length/sceneInstanceStride;
     gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArraysInstanced(gl.TRIANGLES,0,6,instanceCount);
    }
   },
   resize(width,height){
    if(gl.isContextLost())throw Error('GL context lost during resize');
    if(canvas.width===width&&canvas.height===height)return false;
    canvas.width=width;canvas.height=height;
    if(gl.drawingBufferWidth!==width||gl.drawingBufferHeight!==height)throw Error('GL resize allocation failed');
    // Output size is independent of the exact authored texture atlas.
    // Resizing the drawing buffer does not invalidate WebGL objects.
    gl.viewport(0,0,width,height);gl.useProgram(prog);
    gl.uniform2f(gl.getUniformLocation(prog,'uSize'),width,height);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    rasterResizes++;return true;
   },
   uploadsForLabel:label=>[...uploadSummary.values()].filter(v=>v.label===label).reduce((sum,v)=>({count:sum.count+v.count,pixels:sum.pixels+v.pixels}),{count:0,pixels:0}),
   retainedStats:()=>({liveStaticWorld:liveCache?.stats(),skippedOriginalUpdates,rasterResizes,sourceResizes,primeBatches,primeLargestBatch,primeUploads,primeSlowSources:primeSourceCosts.slice().sort((a,b)=>b.ms-a.ms).slice(0,12),vertexBytes,vertexAllocations,vertexUpdates,vertices:instanceCount*6,instances:instanceCount,geometryFormat:'instanced-quads',partialUploads,partialSupported,topUploads:[...uploadSummary].map(([id,v])=>({id,...v})).sort((a,b)=>b.pixels-a.pixels).slice(0,12)}),
   render(){
    if(gl.isContextLost())throw Error('GL context lost');
    gl.bindTexture(gl.TEXTURE_2D,tex);let uploads=0,uploadPixels=0;
    const changedTextures=retained?registry.retained.takeTextures():registry.records;
    for(const item of changedTextures){const r=retained?item.record:item;const pixels=upload(r,retained?item.rect:null);if(pixels){uploads++;uploadPixels+=pixels;if(sharpGpu){const old=uploadSummary.get(r.id)??{label:r.definition?.id??r.element.dataset?.kitchenPart??r.element.dataset?.motion??r.id,count:0,pixels:0};old.count++;old.pixels+=pixels;uploadSummary.set(r.id,old);}}}
    if(liveCache?.render(registry.retained.ordered,registry.shadows??new Map(),canvas.width,canvas.height,registry.retained.orderVersion,performance.now(),liveCacheBypass)){
     skippedOriginalUpdates++;
    }else{
     synchronizeOriginal();
     gl.clear(gl.COLOR_BUFFER_BIT);gl.useProgram(prog);gl.drawArraysInstanced(gl.TRIANGLES,0,6,instanceCount);
    }
    if((frames++%120===0)&&gl.getError()!==gl.NO_ERROR)throw Error('GL atlas publication');
    return {drawCalls:1,uploads,uploadPixels};
   },
   dispose
  };
 }catch{dispose();return null;}
}
