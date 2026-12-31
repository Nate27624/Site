// Opt-in bounded projected authored actor targets. No full-map canvas, no
// readback, no mutable atlas, no fallback. A target represents one contiguous
// source-over painter pass at the exact main framebuffer physical projection.
// This module is NOT enabled in the native world runtime until independent
// real-browser parity and hardware cost qualification.
const finite=a=>Array.isArray(a)&&a.every(Number.isFinite);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const fail=(s)=>{throw Error("HOLD projected authored target: "+s);};
const same=(a,b)=>!!a&&!!b&&a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
export const PROJECTED_TARGET_LIMITS=Object.freeze({maxTargets:2,maxDim:128,maxTargetPixels:12288,maxResidentPixels:20000,maxDirtyPixelsPerFrame:20000,maxUploadBytesPerFrame:80000,maxPaintMsPerFrame:2,maxPaintMsTotal60:60,maxUploadCallMsPerFrame:2,maxTotalCpuMsPerFrame:3,maxPrepareMsPerFrame:4});
export function planProjectedTarget(bounds,projection,{maxWorldWidth,maxWorldHeight,apron=2,maxDim=128,maxTargetPixels=12288}={}){
 if(!finite(bounds)||bounds.length!==4||bounds[2]<bounds[0]||bounds[3]<bounds[1]||!finite(projection)||projection.length!==4||projection[0]<=0||projection[1]<=0||
 !Number.isFinite(maxWorldWidth)||maxWorldWidth<=0||!Number.isFinite(maxWorldHeight)||maxWorldHeight<=0||!positive(apron)||!positive(maxDim)||!positive(maxTargetPixels))fail("invalid support/projection");
 const [l,t,r,b]=bounds,[sx,sy,ox,oy]=projection;
 if(r-l>maxWorldWidth+1e-9||b-t>maxWorldHeight+1e-9)fail("source exceeded certified world support");
 const x=Math.floor(l*sx+ox)-apron,y=Math.floor(t*sy+oy)-apron,w=Math.ceil(maxWorldWidth*sx)+2*apron+1,h=Math.ceil(maxWorldHeight*sy)+2*apron+1;
 if(![x,y,w,h].every(Number.isSafeInteger)||w<1||h<1||w>maxDim||h>maxDim||w*h>maxTargetPixels||Math.ceil(r*sx+ox)+apron>x+w||Math.ceil(b*sy+oy)+apron>y+h)fail("projected target exceeded pixel budget");
 return Object.freeze({rect:Object.freeze([x,y,w,h]),local:Object.freeze([sx,sy,ox-x,oy-y]),pixels:w*h});
}
export function prepareProjectedCanvas(c,g,plan,paint,state){
 const [x,y,w,h]=plan.rect;
 // Size depends on scale and a certified per-actor bound, not moving pose.
 if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
 // Offscreen2D reset is required capability, no leaking clip/style, no
 // expensive readback. Canvas source uses default sRGB and source-over.
 if(typeof g.reset!=="function")fail("Canvas reset capability absent");
 g.reset();g.setTransform(plan.local[0],0,0,plan.local[1],plan.local[2],plan.local[3]);
 paint(g,state);
}
// Optional isolated paired planes retain separate authored source-over painter
// passes. The atlas is exactly one bounded source canvas/texture, never a
// composited scene or independent extra target.
export function planProjectedPair(entries,projection,{maxDim=128,maxTargetPixels=12288}={}){
 if(!Array.isArray(entries)||entries.length!==2||new Set(entries.map(e=>e.key)).size!==2)fail("exact paired plane inventory");
 const planes=new Map();let w=0,h=0;
 for(const e of entries){
  const p=planProjectedTarget(e.spec.bounds(e.state),projection,{...e.spec,maxDim,maxTargetPixels});
  const plane=Object.freeze({...p,offset:Object.freeze([0,h])});
  planes.set(e.key,plane);w=Math.max(w,p.rect[2]);h+=p.rect[3];
 }
 if(!positive(w)||!positive(h)||w>maxDim||h>maxDim||w*h>maxTargetPixels)fail("packed gesture target exceeded pixel budget");
 return {rect:Object.freeze([0,0,w,h]),pixels:w*h,planes};
}
export function prepareProjectedPairCanvas(c,g,plan,entries){
 const [, ,w,h]=plan.rect;if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
 if(typeof g.reset!=="function")fail("Canvas reset capability absent");
 g.reset();
 for(const e of entries){
  const p=plan.planes.get(e.key);if(!p)fail("paired source plane absent");
  const [ox,oy]=p.offset;g.save();
  try{
   g.setTransform(1,0,0,1,0,0);g.beginPath();g.rect(ox,oy,p.rect[2],p.rect[3]);g.clip();
   g.setTransform(p.local[0],0,0,p.local[1],p.local[2]+ox,p.local[3]+oy);e.spec.paint(g,e.state);
  }finally{g.restore();}
 }
}
const PAIR_KEYS=Object.freeze({"cat-pair":Object.freeze(["cat-pet-arm","cat-pet-glove-heart"]),"mug-pair":Object.freeze(["mug-sip-arm","mug-sip-glove"])});
const LOGICAL_TO_PHYSICAL=Object.freeze({"wii-crt":"wii-crt","wii-props":"wii-props","cat-pet-arm":"cat-pair","cat-pet-glove-heart":"cat-pair","mug-sip-arm":"mug-pair","mug-sip-glove":"mug-pair"});
const primitive=v=>v===null||typeof v==="boolean"||typeof v==="string"||Number.isFinite(v);
function equalImmutable(a,b){
 if(primitive(a)||primitive(b))return Object.is(a,b);
 if(!a||!b||typeof a!=="object"||typeof b!=="object"||!Object.isFrozen(a)||!Object.isFrozen(b)||Array.isArray(a)!==Array.isArray(b))return false;
 const ak=Object.keys(a),bk=Object.keys(b);
 return same(ak,bk)&&ak.every(k=>equalImmutable(a[k],b[k]));
}
const canonicalSignature=sig=>Array.isArray(sig)&&sig.every(v=>typeof v==="boolean"||Number.isFinite(v));
function pairedRows(groups,table,projection,lim,deviceMax){
 const logical=new Map(),families=new Set();
 for(const c of groups){
  const resource=LOGICAL_TO_PHYSICAL[c?.key];
  if(c?.kind!=="projected-authored-target"||!resource||!table.has(resource)||logical.has(c.key)||!Object.isFrozen(c.state))fail("unknown, duplicate, or mutable paired source state");
  logical.set(c.key,c);if(resource!=="wii-crt")families.add(resource);
 }
 if(!logical.has("wii-crt")||families.size>1)fail("original TV background required; exclusive gesture groups mixed");
 const out=[],spatial={maxDim:Math.min(lim.maxDim,deviceMax),maxTargetPixels:lim.maxTargetPixels};
 for(const resource of ["wii-crt",...families]){
  const spec=table.get(resource),names=PAIR_KEYS[resource]??[resource];
  const entries=names.map(key=>{
   const c=logical.get(key);if(!c)fail("missing original paired output "+key);
   const s=spec.planes?.[key]??spec,sig=s.signature(c.state);
   if(!canonicalSignature(sig))fail("noncanonical paired source signature");
   return {key,spec:s,state:c.state,sig};
  });
  if(entries.length===2&&!equalImmutable(entries[0].state,entries[1].state))fail("paired outputs do not share actual immutable source pose");
  const p=entries.length===2?planProjectedPair(entries,projection,spatial):planProjectedTarget(spec.bounds(entries[0].state),projection,{...spec,...spatial});
  const signature=entries.flatMap(e=>[...e.sig,...(p.planes?.get(e.key).rect??p.rect)]);
  const current=new Map(entries.map(e=>[e.key,e.state]));
  out.push({key:resource,p,entries,current,signature:[...signature,...projection,...p.rect],paint(c,g){if(entries.length===2)prepareProjectedPairCanvas(c,g,p,entries);else prepareProjectedCanvas(c,g,p,spec.paint,entries[0].state)}});
 }
 return out;
}
const VERTEX=`#version 300 es
precision highp float;uniform vec2 uSize,uOrigin,uExtent;void main(){
 vec2 p=vec2((gl_VertexID==1||gl_VertexID==3||gl_VertexID==4)?1.:0.,(gl_VertexID==2||gl_VertexID==4||gl_VertexID==5)?1.:0.);
 vec2 q=uOrigin+uExtent*p;gl_Position=vec4(q.x/uSize.x*2.-1.,1.-q.y/uSize.y*2.,0.,1.);
}`;
const FRAGMENT=`#version 300 es
precision highp float;precision highp int;uniform sampler2D uTexture;uniform ivec2 uStart;uniform int uHeight;out vec4 frag;
void main(){ivec2 local=ivec2(int(floor(gl_FragCoord.x)),uHeight-1-int(floor(gl_FragCoord.y)))-uStart;frag=texelFetch(uTexture,local,0);}`;
const PAIRED_FRAGMENT=FRAGMENT.replace("uniform int uHeight;","uniform int uHeight;uniform ivec2 uTile;").replace("texelFetch(uTexture,local,0)","texelFetch(uTexture,local+uTile,0)");
export const PROJECTED_PAIRED_FRAGMENT=PAIRED_FRAGMENT;
export const PROJECTED_ACTOR_SHADERS=Object.freeze({vertex:VERTEX,fragment:FRAGMENT});
export function createProjectedActorOwner(gl,specs,{hidden=()=>false,limits=PROJECTED_TARGET_LIMITS,makeCanvas=()=>new OffscreenCanvas(1,1),makeProgram,now=()=>performance.now(),pairedLounge=false}={}){
 const lim={...PROJECTED_TARGET_LIMITS,...limits};
 const expanded=Object.hasOwn(lim,"maxCatalogTargets"),catalogLimit=expanded?lim.maxCatalogTargets:lim.maxTargets;
 if(pairedLounge&&(catalogLimit!==4||lim.maxTargets!==2||["maxDim","maxTargetPixels","maxResidentPixels","maxDirtyPixelsPerFrame","maxUploadBytesPerFrame"].some(k=>lim[k]>PROJECTED_TARGET_LIMITS[k])))fail("paired lounge spatial budget");
 if(Object.values(lim).some(n=>!positive(n))||typeof makeProgram!=="function"||!specs||Object.keys(specs).length>catalogLimit)fail("invalid owner budget");
 // Larger immutable source catalog is explicit, not a larger active budget.
 // Only two mutually exclusive groups of at most two projected source passes.
 if(expanded&&(catalogLimit!==4||lim.maxTargets!==2||lim.maxResidentPixels>PROJECTED_TARGET_LIMITS.maxResidentPixels||lim.maxDirtyPixelsPerFrame>PROJECTED_TARGET_LIMITS.maxDirtyPixelsPerFrame||lim.maxUploadBytesPerFrame>PROJECTED_TARGET_LIMITS.maxUploadBytesPerFrame))fail("invalid exclusive source catalog budget");
 const deviceMax=gl.getParameter(gl.MAX_TEXTURE_SIZE);if(!positive(deviceMax))fail("invalid device texture limit");
 const table=new Map(Object.entries(specs));
 const validSpec=s=>s&&typeof s.bounds==="function"&&typeof s.signature==="function"&&typeof s.paint==="function";
 if(pairedLounge){
  if(!same([...table.keys()].sort(),["cat-pair","mug-pair","wii-crt","wii-props"]))fail("exact four paired profiles required");
  for(const [key,s] of table){
   if(PAIR_KEYS[key]){if(!s.planes||!same(Object.keys(s.planes),PAIR_KEYS[key])||!Object.values(s.planes).every(validSpec))fail("unbound exact source plane");}
   else if(!validSpec(s))fail("unbound original TV/Wii source");
  }
 }else for(const [key,s] of table)if(!key||!validSpec(s))fail("unbound exact original source callback");
 if(expanded&&!pairedLounge){
  const declared=new Map();for(const s of table.values()){if(typeof s.exclusiveGroup!=="string"||!s.exclusiveGroup)fail("unbound exclusive source group");declared.set(s.exclusiveGroup,(declared.get(s.exclusiveGroup)??0)+1);}
  if(declared.size>2||[...declared.values()].some(n=>n>lim.maxTargets))fail("invalid exclusive source groups");
 }
 let program=null,vao=null,uniforms=null,closed=false;const targets=new Map();
 let frames=0,painted=0,uploads=0,uploadedPixels=0,draws=0,reused=0,releases=0,residentPixels=0,paintMs=0,maxPaintMs=0,lastDirtyPixels=0,lastUploadBytes=0,lastPaintMs=0,lastUploadCallMs=0,uploadCallMs=0,lastPrepareMs=0,maxPrepareMs=0,maxFramePaintMs=0,maxFrameUploadCallMs=0,maxFrameCpuMs=0,maxRollingPaintMs=0,proposedCpuExceededFrames=0,blocked=null,history=[];
 function remove(v){if(v.tex)gl.deleteTexture(v.tex);if(v.canvas){v.canvas.width=v.canvas.height=1;}residentPixels-=v.pixels;releases++;}
 function park(){for(const v of targets.values())remove(v);targets.clear();history=[];lastDirtyPixels=lastUploadBytes=lastPaintMs=lastUploadCallMs=lastPrepareMs=0;}
 function dispose(){if(closed)return;park();if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);closed=true;}
 try{program=makeProgram(gl,VERTEX,pairedLounge?PAIRED_FRAGMENT:FRAGMENT);vao=gl.createVertexArray();if(!program||!vao)fail("shader allocation");uniforms=Object.fromEntries(["uSize","uOrigin","uExtent","uStart","uHeight","uTexture",...(pairedLounge?["uTile"]:[])].map(k=>[k,gl.getUniformLocation(program,k)]));if(Object.values(uniforms).some(v=>v===null))fail("shader ABI");gl.useProgram(program);gl.uniform1i(uniforms.uTexture,0);}
 catch(e){dispose();throw e;}
 function allocate(p){const c=makeCanvas(),g=c.getContext("2d",{alpha:true,colorSpace:"srgb"});if(!g||typeof g.reset!=="function")fail("exact offscreen canvas unavailable");
  const tex=gl.createTexture();if(!tex)fail("texture allocation");
  try{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);for(const v of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,v,gl.NEAREST);
   for(const v of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,v,gl.CLAMP_TO_EDGE);
   gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,p.rect[2],p.rect[3]);residentPixels+=p.pixels;return {tex,canvas:c,g,pixels:p.pixels,size:p.rect.slice(2),signature:null,plan:null};
  }catch(e){gl.deleteTexture(tex);c.width=c.height=1;throw e;}}
 function prepare(groups,projection,{restoreParent}={}){
  if(closed||blocked)fail(blocked??"closed");if(hidden()){park();return false;}if(typeof restoreParent!=="function"||!Array.isArray(groups))fail("missing ordered prepass");
  const prepareStart=now(),seen=new Map();let pixels=0,dirty=0,attemptPaintMs=0,attemptUploadMs=0,exclusive=null;
  try{
   // Plan/validate the entire frame before touching any pixels or main draw.
   if(pairedLounge){
    for(const r of pairedRows(groups,table,projection,lim,deviceMax)){
     const v=targets.get(r.key),changed=!v||!same(v.signature,r.signature);
     pixels+=r.p.pixels;if(changed)dirty+=r.p.pixels;seen.set(r.key,{...r,key:r.signature,changed});
    }
   }else for(const c of groups){
    if(c?.kind!=="projected-authored-target"||!table.has(c.key)||seen.has(c.key)||!Object.isFrozen(c.state))fail("unknown, duplicate, or mutable source state");
    const s=table.get(c.key);
    if(expanded){if(exclusive!==null&&exclusive!==s.exclusiveGroup)fail("mutually exclusive source groups mixed in one frame");exclusive=s.exclusiveGroup;}
    const p=planProjectedTarget(s.bounds(c.state),projection,{...s,maxDim:Math.min(lim.maxDim,deviceMax),maxTargetPixels:lim.maxTargetPixels}),sig=s.signature(c.state);
    if(!Array.isArray(sig)||!sig.every(v=>typeof v==="boolean"||Number.isFinite(v)))fail("noncanonical source signature");
    const v=targets.get(c.key),key=[...sig,...projection,...p.rect],changed=!v||!same(v.signature,key);
    pixels+=p.pixels;if(changed)dirty+=p.pixels;seen.set(c.key,{c,s,p,key,changed});
   }
   if(seen.size>lim.maxTargets||pixels>lim.maxResidentPixels||dirty>lim.maxDirtyPixelsPerFrame||dirty*4>lim.maxUploadBytesPerFrame)fail("aggregate target/upload budget");
   for(const [key,v] of targets)if(!seen.has(key)||pairedLounge&&!same(v.size,seen.get(key).p.rect.slice(2))){remove(v);targets.delete(key);}
   for(const [key,r] of seen){
    if(hidden()){park();return false}let v=targets.get(key);
    if(!r.changed){v.current=pairedLounge?r.current:r.c.state;reused++;continue}
    if(v&&!same(v.size,r.p.rect.slice(2))){remove(v);targets.delete(key);v=null;}
    if(!v){v=allocate(r.p);targets.set(key,v);}
    const start=now();if(pairedLounge)r.paint(v.canvas,v.g);else prepareProjectedCanvas(v.canvas,v.g,r.p,r.s.paint,r.c.state);const cost=now()-start;
    if(!Number.isFinite(cost)||cost<0)fail("invalid local paint clock");attemptPaintMs+=cost;painted++;paintMs+=cost;maxPaintMs=Math.max(maxPaintMs,cost);
    if(attemptPaintMs>lim.maxPaintMsPerFrame||history.reduce((a,b)=>a+b,0)+attemptPaintMs>lim.maxPaintMsTotal60)fail("CPU local paint budget exceeded");
    if(hidden()){park();return false}
    // Source canvas is uploaded directly, never read back, no rescale/filter.
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,v.tex);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    const uploadStart=now();gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,v.canvas);const uploadCost=now()-uploadStart;if(!Number.isFinite(uploadCost)||uploadCost<0)fail("invalid upload call clock");attemptUploadMs+=uploadCost;uploadCallMs+=uploadCost;uploads++;uploadedPixels+=r.p.pixels;if(attemptUploadMs>lim.maxUploadCallMsPerFrame||attemptPaintMs+attemptUploadMs>lim.maxTotalCpuMsPerFrame)fail("upload/total CPU budget exceeded");v.signature=r.key;v.plan=r.p;v.current=pairedLounge?r.current:r.c.state;
   }
   const elapsed=now()-prepareStart;if(!Number.isFinite(elapsed)||elapsed<0||elapsed>lim.maxPrepareMsPerFrame)fail("total prepass CPU wall budget exceeded");lastPrepareMs=elapsed;maxPrepareMs=Math.max(maxPrepareMs,elapsed);maxFramePaintMs=Math.max(maxFramePaintMs,attemptPaintMs);maxFrameUploadCallMs=Math.max(maxFrameUploadCallMs,attemptUploadMs);maxFrameCpuMs=Math.max(maxFrameCpuMs,attemptPaintMs+attemptUploadMs);const rolling=history.reduce((a,b)=>a+b,0)+attemptPaintMs;maxRollingPaintMs=Math.max(maxRollingPaintMs,rolling);if(attemptPaintMs>PROJECTED_TARGET_LIMITS.maxPaintMsPerFrame||attemptUploadMs>PROJECTED_TARGET_LIMITS.maxUploadCallMsPerFrame||attemptPaintMs+attemptUploadMs>PROJECTED_TARGET_LIMITS.maxTotalCpuMsPerFrame||elapsed>PROJECTED_TARGET_LIMITS.maxPrepareMsPerFrame||rolling>PROJECTED_TARGET_LIMITS.maxPaintMsTotal60)proposedCpuExceededFrames++;frames++;history.push(attemptPaintMs);if(history.length>=60)history.shift();lastDirtyPixels=dirty;lastUploadBytes=dirty*4;lastPaintMs=attemptPaintMs;lastUploadCallMs=attemptUploadMs;return true;
  }catch(e){blocked=String(e);park();throw e;}finally{restoreParent();}
 }
 function sample(c,width,height){
  const v=targets.get(pairedLounge?LOGICAL_TO_PHYSICAL[c.key]:c.key);
  if(closed||blocked||hidden()||!v||!v.plan||(pairedLounge?v.current.get(c.key)!==c.state:v.current!==c.state)||!positive(width)||!positive(height))fail("unprepared target sample");
  const plane=pairedLounge?v.plan.planes?.get(c.key):null;
  if(pairedLounge&&v.plan.planes&&!plane)fail("unprepared source plane");
  const [x,y,w,h]=(plane??v.plan).rect;gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,v.tex);
  gl.uniform2f(uniforms.uSize,width,height);gl.uniform2f(uniforms.uOrigin,x,y);gl.uniform2f(uniforms.uExtent,w,h);gl.uniform2i(uniforms.uStart,x,y);gl.uniform1i(uniforms.uHeight,height);if(pairedLounge)gl.uniform2i(uniforms.uTile,...(plane?.offset??[0,0]));gl.drawArrays(gl.TRIANGLES,0,6);draws++;
 }
 return {capabilities:Object.freeze(["projected-authored-target",...(pairedLounge?["projected-authored-paired-gestures"]:[])]),rasterQualified:false,prepare,sample,park,dispose,snapshot:()=>({frames,painted,uploads,uploadedPixels,uploadedBytes:uploadedPixels*4,draws,reused,releases,residentPixels,targetCount:targets.size,paintMs,maxPaintMs,lastDirtyPixels,lastUploadBytes,lastPaintMs,lastUploadCallMs,uploadCallMs,lastPrepareMs,maxPrepareMs,maxFramePaintMs,maxFrameUploadCallMs,maxFrameCpuMs,maxRollingPaintMs,proposedCpuExceededFrames,blocked,closed,cpuReadbacks:0,...(expanded?{catalogTargets:table.size,activeKeys:Object.freeze([...targets.keys()])}:{}),...(pairedLounge?{pairedLounge:true,activeOutputs:Object.freeze([...targets.values()].flatMap(v=>[...v.current.keys()]))}:{})})};
}
