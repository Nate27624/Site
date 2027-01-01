// Optional responsive authority on exact combined53 authored providers.
// Mock DOM, GPU and transaction stage; actual typed/media controllers and packed backend.
import assert from "node:assert/strict";import fs from "node:fs";import crypto from "node:crypto";
import {createMultiRegionAssembly,MULTI_PROJECTED_CAT_CAPS} from "../labs/world/native-multi-region.js";
import {createPrivateResponsiveViewAuthority} from "../labs/world/native-private-responsive-view-adapter.js";
import {createNativeAssetRegistry} from "../labs/world/native-asset-registry.js";
import {createLibraryShapeGpuProgram} from "../labs/world/gpu-library-provider.js";
import {measurePrivateBootView} from "../labs/world/native-static-projected-boot.js";
import {createStaticPlateViewTransaction} from "../labs/world/native-static-projected-plates.js";
import {planCatDreamGeometry,catDreamSparseTransferRows} from "../labs/world/native-cat-dream-pending-geometry.js";
import {createNativeWorldRuntime,validateNativeWorldAssembly,takeCanonicalActorSourceFrame,claimCanonicalActorSourceReceiver} from "../labs/world/native-world-runtime.js";
import {createNativeScenePlan} from "../labs/world/native-scene-order.js";
import {NATIVE_ASSET_ALIASES} from "../labs/world/native-asset-contract.js";
import {createNativeMailboxHit,MAIL_MASKS} from "../labs/world/native-mailbox-provider.js";
import {spriteHit} from "../labs/world/sprite-hit.js";
import {monitorHit,monitorBox} from "../labs/world/monitor-motion.js";
import {createMonitorRoomOwner,currentOriginalMonitorRow,MONITOR_RASTER_CAPABILITIES,MONITOR_SLOT,MONITOR_TARGET,MONITOR_SIZE} from "../labs/world/native-monitor-provider.js";
import {planNativeTargets,validateNativeTargetGroups} from "../labs/world/gpu-native-target-owner.js";
import {validateScopedCommands,drawScopedCommands} from "../labs/world/gpu-scoped-command-pass.js";
import {createNativeStencilScopes} from "../labs/world/gpu-native-stencil-scopes.js";
import {extendNativePondAssembly} from "../labs/world/native-pond-assembly.js";
import {extendNativeOriginalAmbientAssembly} from "../labs/world/native-original-ambient.js";
import {planDenseImmutableTexturePages} from "../labs/world/gpu-dense-immutable-atlas.js";
import {MONITOR_SOURCE_SHA,MONITOR_SOURCE_SIZE} from "../labs/world/native-monitor-provider.js";
const manifest=JSON.parse(fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json")),rows=new Map(manifest.files.map(r=>[r.destination,r])),gr="labs/world/art/native-mailbox-glyphs/";
const hash=b=>crypto.createHash("sha256").update(b).digest("hex");
const glyphRaw=fs.readFileSync(gr+"manifest.json");assert.equal(hash(glyphRaw),"6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d");const glyphs=JSON.parse(glyphRaw).glyphs;assert.equal(Object.keys(glyphs).length,12);
for(const [k,r] of Object.entries(glyphs)){const b=fs.readFileSync(gr+k+".png");assert.equal(b.length,r.bytes);assert.equal(hash(b),r.sha256);}
function bytes(k){const r=rows.get(NATIVE_ASSET_ALIASES[k].path);assert.ok(r,k);const b=fs.readFileSync(r.source);assert.equal(hash(b),r.sha256);return new Uint8Array(b);}
const map=JSON.parse(new TextDecoder().decode(bytes("worldMap"))),meta=JSON.parse(new TextDecoder().decode(bytes("pondMap"))),motion=JSON.parse(new TextDecoder().decode(bytes("blossomMotion"))),obs=new Map();
const observe=(id,s,c)=>obs.set(id,{...s,clock:c});
import {createOrderedGpuBackend} from "../labs/world/gpu-packed-backend.js";
import {createCombinedProjectedLoungeSpecs,COMBINED_PROJECTED_LOUNGE_LIMITS} from "../labs/world/native-projected-lounge-catalog.js";
import {createProjectedActorOwner} from "../labs/world/native-projected-actor-owner.js";
import {createNativePath} from "../labs/world/native-vector-recorder.js";
import {projectedMugTargets} from "../labs/world/native-multi-region.js";
import {gestureLegacyName,TYPED_GESTURE_CAP} from "../labs/world/native-typed-lounge-gesture.js";
import {createProjectedCatLoungeAdapter} from "../labs/world/native-projected-cat-lounge-adapter.js";
import {createProjectedMugLoungeAdapter} from "../labs/world/native-projected-mug-lounge-adapter.js";
import {createNativeVectorRecorder} from "../labs/world/native-vector-recorder.js";
import {paintWiiProps} from "../labs/world/wii-props.js";
import {createSpriteRecorder,spriteTokens} from "../labs/world/gpu-command-stream.js";
import {drawHeading} from "../labs/world/player-atlas.js";
import {createSharedSeatResolver,SHARED_PLAYER_MASKS} from "../labs/world/native-shared-player-room.js";
import {prepareDepthOcclusion,activeDepth} from "../labs/world/depth-occlusion.js";
const catMode=process.env.CAT_DREAM_SOURCE==='1',catWriterMode=process.env.CAT_DREAM_WRITER_SOURCE==='1';assert(!catWriterMode||catMode);const catLegacyOrderMode=process.env.CAT_LEGACY_ORDER_SOURCE==='1';assert(!catLegacyOrderMode||catMode&&!catWriterMode);const legacyOrderCounts={left:0,right:0,nonpet:0,reduced:0,landing:0,departure:0,ordinary:0,sideGap:0,normal:0};let catOnlyFrames=0,catSparseRows=0,catSampleRows=0,catStateRestores=0;let catReduced=false,catPaintFrames=0,catPetFrames=0,catFullIntents=0,catPartialIntents=0,catSourceMax=0;const catEvents=[],catCanvases=[];
const expanded=(typed=false,observeFn=null,cat=false)=>extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:typed,includeCatDreamWitness:cat,observe:observeFn}),map,{observe:observeFn}),map,{observe:observeFn});
const typedAssembly=expanded(true),prior=expanded(false);
assert.equal(typedAssembly.fixture.slotKeys.length,53);assert.deepEqual(typedAssembly.fixture.slotKeys,prior.fixture.slotKeys);assert.deepEqual(typedAssembly.fixture.inputKeys,prior.fixture.inputKeys);assert.deepEqual(validateNativeWorldAssembly(typedAssembly).routes,validateNativeWorldAssembly(prior).routes);assert(!prior.capabilities.includes(TYPED_GESTURE_CAP));assert.throws(()=>createMultiRegionAssembly(map,{includeTypedWii:true}),/Typed Wii source requires/);
const textureSizes=Object.fromEntries(typedAssembly.fixture.inputKeys.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture").map(k=>[k,NATIVE_ASSET_ALIASES[k].supplemental?glyphs[k].size:rows.get(NATIVE_ASSET_ALIASES[k].path).dimensions]));
assert.equal(Object.keys(textureSizes).length,55);assert.equal(planDenseImmutableTexturePages(textureSizes,{includeBlossom:true,includeMonitor:true}).pixels,17777160);
const oldCat=createProjectedCatLoungeAdapter({map,textureSizes,capabilities:prior.capabilities}),oldMug=createProjectedMugLoungeAdapter({map,textureSizes,capabilities:prior.capabilities}),tokens=spriteTokens(textureSizes),seated={atlas:tokens.playerCompact,compactEntries:map.playerCompact.entries.seated};
const hitMailbox=createNativeMailboxHit(map,Object.fromEntries(Object.keys(MAIL_MASKS).map(k=>[k,bytes(k+"Hit")])));
class Doc extends EventTarget{hidden=false;listeners=new Set();set(v){this.hidden=v;this.dispatchEvent(new Event("visibilitychange"));}addEventListener(k,v){if(k==="visibilitychange")this.listeners.add(v);super.addEventListener(k,v);}removeEventListener(k,v){if(k==="visibilitychange")this.listeners.delete(v);super.removeEventListener(k,v);}}
function immutable(x){if(x&&typeof x==="object"&&!Object.isFrozen(x)){for(const v of Object.values(x))immutable(v);Object.freeze(x);}return x;}
const native=c=>c.kind==="projected-authored-gesture"?{kind:"projected-authored-target",key:gestureLegacyName(c),state:c.state}:c;
function find(box,pred){const [x,y,w,h]=box;let best=null,e=Infinity;for(let v=y+.5;v<y+h;v++)for(let u=x+.5;u<x+w;u++){const a=(u-x-w/2)**2+(v-y-h/2)**2;if(a<e&&pred([u,v])){best=[u,v];}}assert.ok(best);return best;}
const B=map.boxes.cat,catMask=bytes("catHit"),left=find([B[0],B[1],B[2]/2,B[3]],p=>spriteHit(catMask,map.catSprite.size,B,p,1)),right=find([B[0]+B[2]/2,B[1],B[2]/2,B[3]],p=>spriteHit(catMask,map.catSprite.size,B,p,1)),mail=find(map.boxes.mailbox,p=>hitMailbox(p,1)),tv=[266.5,410.5],wii=[272.5,457.5];
const seatResolver=createSharedSeatResolver(map,Object.fromEntries(SHARED_PLAYER_MASKS.map(k=>[k,bytes(k+"Hit")]))),depth=prepareDepthOcclusion(map.depthOcclusion,bytes("depthBytes"));
const sofa=find(map.boxes.sofa,p=>[.27,1,1.252900232].every(u=>{const q=seatResolver.seat(p,u);return !seatResolver.hit("cat",p,u)&&q?.id==="sofa"&&(q.place.x<406||q.place.x>507)&&!activeDepth(depth,p,u).length;}));
assert(spriteHit(bytes("lounge-wii-consoleHit"),map.mediaMasks["lounge-wii-console"].size,map.mediaMasks["lounge-wii-console"].box,wii,1));
globalThis.Path2D=class{constructor(s){return createNativePath(s);}};
const reports=[];
const images=Object.fromEntries(Object.entries(textureSizes).map(([k,[width,height]])=>[k,{width,height}]));
let sourceLive=0,projectedLive=0,sourceCloses=0,projectedCloses=0;const manifestRaw=fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json"),dimensions=new Map(manifest.files.filter(r=>r.dimensions).map(r=>[r.sha256,r.dimensions]));for(const r of Object.values(glyphs))dimensions.set(r.sha256,r.size);
function fakeBitmap(w,h,projected){let closed=false;if(projected)projectedLive++;else sourceLive++;return {width:w,height:h,close(){assert(!closed);closed=true;if(projected){projectedLive--;projectedCloses++;}else{sourceLive--;sourceCloses++;}},closed:()=>closed};}
globalThis.createImageBitmap=async blob=>{const dim=dimensions.get(hash(Buffer.from(await blob.arrayBuffer())));assert(dim);return fakeBitmap(...dim,false);};
const fakeCtx=new Proxy({}, {get:(o,k)=>k==="createLinearGradient"||k==="createRadialGradient"?()=>({addColorStop(){}}):()=>{},set:()=>true});
globalThis.OffscreenCanvas=class{constructor(w,h){
 this.width=w;this.height=h;
 if(catMode&&((w===514&&h===191)||(w===70&&h===80))){
  assert(!catCanvases.some(c=>c.width>1&&c.height>1),"One shared monitor or reduced cat scratch slot");
  catCanvases.push(this);
 }
 const canvas=this,target={globalAlpha:1,strokeStyle:"",lineWidth:1};const stack=[];
 this.catCtx=new Proxy(target,{get(o,k){if(k==="save")return()=>stack.push({...o});if(k==="restore")return()=>Object.assign(o,stack.pop());if(k==="clearRect")return(...a)=>{if((canvas.width===514&&canvas.height===191&&a.join(",")==="300,0,70,80")||(canvas.width===70&&canvas.height===80&&a.join(",")==="0,0,70,80"))catEvents.push({kind:"cat-clear",size:[canvas.width,canvas.height],rect:a});};if(k==="stroke")return()=>{if(["#493951","#fff0d4","#e9e3ce"].includes(o.strokeStyle))catEvents.push({kind:"cat-stroke",style:o.strokeStyle,width:o.lineWidth});};if(k in o)return o[k];return fakeCtx[k];},set(o,k,v){o[k]=v;return true;}});
 }getContext(){return catMode?this.catCtx:fakeCtx;}transferToImageBitmap(){return fakeBitmap(this.width,this.height,true);}};
const realPerformance=globalThis.performance;let fakeNow=0;globalThis.performance={now:()=>{fakeNow+=.01;return fakeNow;}};
function fakeGL(){let n=10;const names=new Map(),state=new Map(),bindings=new Map(),progUniforms=new Map();let active=null,pbo=null,program=null,restoreState=null,sparseSeen=false;
 const o={NO_ERROR:0,isContextLost:()=>false,getError:()=>0,getParameter(k){
  if(!catWriterMode)return 4096;
  if(k===proxy.ACTIVE_TEXTURE){active??=proxy.TEXTURE0;restoreState={active,pbo,bound:bindings.get(proxy.TEXTURE0)??null,params:[...state]};sparseSeen=false;return active;}
  if(k===proxy.PIXEL_UNPACK_BUFFER_BINDING)return pbo;if(k===proxy.TEXTURE_BINDING_2D)return bindings.get(active??proxy.TEXTURE0)??null;
  if([proxy.UNPACK_ALIGNMENT,proxy.UNPACK_ROW_LENGTH,proxy.UNPACK_IMAGE_HEIGHT,proxy.UNPACK_SKIP_PIXELS,proxy.UNPACK_SKIP_ROWS,proxy.UNPACK_SKIP_IMAGES,proxy.UNPACK_PREMULTIPLY_ALPHA_WEBGL,proxy.UNPACK_FLIP_Y_WEBGL].includes(k))return state.get(k)??(k===proxy.UNPACK_ALIGNMENT?4:0);
  return 4096;
 },getShaderParameter:()=>true,getProgramParameter:()=>true,getUniformLocation:(p,k)=>k,getAttribLocation:()=>0,createShader:()=>({}),createProgram:()=>({}),createVertexArray:()=>({}),createBuffer:()=>({}),createTexture:()=>({}),createFramebuffer:()=>({}),createRenderbuffer:()=>({}),checkFramebufferStatus:()=>proxy.FRAMEBUFFER_COMPLETE,getExtension:()=>null,
 activeTexture(a){active=a;if(catWriterMode&&sparseSeen){assert.equal(active,restoreState.active);assert.equal(pbo,restoreState.pbo);assert.equal(bindings.get(proxy.TEXTURE0)??null,restoreState.bound);for(const k of [proxy.UNPACK_ALIGNMENT,proxy.UNPACK_ROW_LENGTH,proxy.UNPACK_IMAGE_HEIGHT,proxy.UNPACK_SKIP_PIXELS,proxy.UNPACK_SKIP_ROWS,proxy.UNPACK_SKIP_IMAGES,proxy.UNPACK_PREMULTIPLY_ALPHA_WEBGL,proxy.UNPACK_FLIP_Y_WEBGL])assert.equal(state.get(k)??(k===proxy.UNPACK_ALIGNMENT?4:0),new Map(restoreState.params).get(k)??(k===proxy.UNPACK_ALIGNMENT?4:0));sparseSeen=false;restoreState=null;catStateRestores++;}},
 bindTexture(t,v){if(t===proxy.TEXTURE_2D)bindings.set(active??proxy.TEXTURE0,v);},bindBuffer(t,v){if(t===proxy.PIXEL_UNPACK_BUFFER)pbo=v;},pixelStorei(k,v){state.set(k,v);},
 useProgram(p){program=p;},uniform2f(k,...v){if(!progUniforms.has(program))progUniforms.set(program,{});progUniforms.get(program)[k]=v;},uniform2i(k,...v){if(!progUniforms.has(program))progUniforms.set(program,{});progUniforms.get(program)[k]=v;},uniform1i(k,...v){if(!progUniforms.has(program))progUniforms.set(program,{});progUniforms.get(program)[k]=v;},
 drawArrays(){const u=progUniforms.get(program);if(catWriterMode&&u?.uAtlas?.[0]>=300){assert.equal(u.uHeight?.length,1);catEvents.push({kind:"cat-sample",start:u.uStart,extent:u.uExtent,atlas:u.uAtlas,height:u.uHeight[0],size:u.uSize});}},
 texSubImage2D(...a){const im=a.at(-1);if(catMode&&im instanceof OffscreenCanvas){
  if(a.length===9&&(im.width===514&&im.height===191||im.width===70&&im.height===80)){
   assert(catWriterMode&&restoreState&&pbo===null&&active===proxy.TEXTURE0&&state.get(proxy.UNPACK_FLIP_Y_WEBGL)===true&&state.get(proxy.UNPACK_PREMULTIPLY_ALPHA_WEBGL)===true&&state.get(proxy.UNPACK_ROW_LENGTH)===0&&state.get(proxy.UNPACK_IMAGE_HEIGHT)===0&&state.get(proxy.UNPACK_SKIP_IMAGES)===0);
   sparseSeen=true;catEvents.push({kind:"cat-sparse-upload",source:[im.width,im.height],skip:[state.get(proxy.UNPACK_SKIP_PIXELS),state.get(proxy.UNPACK_SKIP_ROWS)],upload:a.slice(2,4),extent:a.slice(4,6)});
  }else if(im.width===514&&im.height===191)catEvents.push({kind:"full-monitor-upload",argc:a.length});
  else if(im.width===70&&im.height===80)catEvents.push({kind:"forbidden-cat-upload"});
 }}
 };const proxy=new Proxy(o,{get(t,k){if(k in t)return t[k];if(typeof k==="string"&&/^[A-Z0-9_]+$/.test(k)){if(!names.has(k))names.set(k,++n);return names.get(k);}return ()=>{};}});return proxy;}


// Full emitted source stream comparison uses real old/new stencil+stroke
// adapter and fake GL. The depth-group boundary is an explicit ordered
// barrier; native body/depth/composition and flat draws are not rasterized.
const batchWitness={samples:0,oldCalls:0,newCalls:0,groups:0,batchedGroups:0,clears:0,oldScratchClears:0,newScratchClears:0,phases:[]};
function scopedWitness(commands,p,r,batched){
 const gl=fakeGL(),scopes=createNativeStencilScopes(gl,{batchedNativeStrokes:batched}),clear=[],order=[];
 let mask=0,rect=null,inStroke=false;gl.stencilMask=v=>{mask=v};gl.scissor=(x,y,w,h)=>{rect=[x,y,w,h]};gl.clear=()=>clear.push({scratch:inStroke,mask,rect:[...rect]});
 const originalPush=scopes.push.bind(scopes),originalPop=scopes.pop.bind(scopes),originalStroke=scopes.strokeUnion.bind(scopes);
 // Exact flattened command/source sequence, including clip and all actor
 // descriptors, is observed at the adapter boundary.
 const wrappers={...scopes,push(...args){order.push(["push",args[0]]);return originalPush(...args)},pop(){order.push(["pop"]);return originalPop()},strokeUnion(...args){order.push(["stroke",args[0],args[1],args[2],args[3]]);inStroke=true;try{return originalStroke(...args)}finally{inStroke=false}}};
 if(scopes.strokeBatch)wrappers.strokeBatch=(rows,dirty)=>{for(const c of rows)order.push(["stroke",c.segments,c.width,c.premul,c.sourceToWorld]);inStroke=true;try{return scopes.strokeBatch(rows,dirty)}finally{inStroke=false}};
 let calls=0,groups=0;let chunk=[];
 function flush(){if(!chunk.length)return;groups+=chunk.filter(c=>c.kind==="native-stroke-union").length;const q=drawScopedCommands(chunk,{gl,scopes:wrappers,width:r[2],height:r[3],projection:p,rect:r,allowTargetGroups:true,allowProjectedTargets:true,allowTypedGesture:true,allowShadowGroups:true,boundedLibraryStencilMarks:true,drawFlat:b=>{order.push(...b.map(c=>["flat",c]));return 1;}});calls+=q.stencilCalls;chunk=[]}
 for(const c of commands){if(c.kind==="avatar-depth"){flush();order.push(["depth",c]);}else chunk.push(c);}flush();
 const snap=scopes.strokeBatchSnapshot?.();assert.equal(scopes.depth,0);scopes.dispose();return {order,clear,calls,groups,snap};
}
function compareStrokeOnTypedFrame(commands,p,r,phase){
 const a=scopedWitness(commands,p,r,false),b=scopedWitness(commands,p,r,true);
 assert.deepEqual(b.order,a.order,"Original complete typed/batch painter sequence");assert.deepEqual(b.clear.filter(c=>!c.scratch),a.clear.filter(c=>!c.scratch),"Full reusable clip-scope clears unchanged");
 const scratchA=a.clear.filter(c=>c.scratch),scratchB=b.clear.filter(c=>c.scratch);assert(scratchA.length<=a.groups&&scratchB.length<=b.snap.fallbackGroups);assert.equal(scratchA.length-scratchB.length,b.snap.groups,"Only temporary stroke scratch clears removed");
 for(const c of [...scratchA,...scratchB])assert.deepEqual(c.rect,[r[0],0,r[2]-r[0],r[3]-r[1]],"Remaining stroke scratch clear full destination");
 assert.equal(b.snap.bufferBytes,13312);assert(b.snap.enabled);assert.equal(b.groups,a.groups);assert.equal(b.snap.groups+b.snap.fallbackGroups+b.snap.culledGroups,a.groups);
 assert(b.calls<=a.calls);batchWitness.samples++;batchWitness.oldCalls+=a.calls;batchWitness.newCalls+=b.calls;batchWitness.groups+=a.groups;batchWitness.batchedGroups+=b.snap.groups;batchWitness.clears+=a.clear.length-scratchA.length;batchWitness.oldScratchClears+=scratchA.length;batchWitness.newScratchClears+=scratchB.length;batchWitness.phases.push({phase,groups:a.groups,oldCalls:a.calls,newCalls:b.calls,batched:b.snap.groups});
}



const doc=new Doc();globalThis.document=doc;globalThis.window={};let stored="off",storageWrites=[];globalThis.localStorage={getItem:()=>stored,setItem:(k,v)=>{assert.equal(k,"personalRealm.loungeTvPower");stored=v;storageWrites.push(v);}};
const observed=new Map(),assembly=expanded(true,(id,s,c)=>observed.set(id,{...s,clock:c}),catMode),pending=new Map(),errors=[],events=[],models=[],mediaOwners=[],typedOwners=[],registryHandles=[],locks=[],backendMaps=[];
let time=0,serial=0,registries=0,mounts=0,uiDisposes=0,uiSuspended=false,onLost,lastMedia=null,lastTyped=null,lastDraw=null,uiArgs=null,deferOwner=false,failResume=false,draftVersion=0,queuedOwnerChange=false,draft="unsaved",deferFetch=false,releaseFetch=null,fetches=0,mismatchRecovery=false,terminalOwner=false,readinessTickets=[],uiCompletionFrames=0,uiCompletionCallbacks=0;
let raw={w:1920,h:1080,dpr:1},desired=()=>measurePrivateBootView(raw),lastAuthority=null;
const canvas=new EventTarget();canvas.width=canvas.height=1;
const viewAuthority=createPrivateResponsiveViewAuthority({measure:()=>({...raw}),applyBacking(v){canvas.width=v.width;canvas.height=v.height;events.push("backing:"+v.width+"x"+v.height);return true;}});
function registryFactory(o){
 registries++;
 const reg=createNativeAssetRegistry({...o,stageRoot:"http://127.0.0.1/stage/",manifestURL:"frozen-art-manifest.json",mailboxRoot:"http://127.0.0.1/stage/test/mail-glyphs/",privateProjectionBorrow:true,fetchBytes:async u=>{
 const p=new URL(u).pathname.replace(/^\/stage\//,"");if(p==="frozen-art-manifest.json")return manifestRaw;if(p==="test/mail-glyphs/manifest.json")return glyphRaw;if(p.startsWith("test/mail-glyphs/"))return fs.readFileSync(gr+p.split("/").at(-1));const row=rows.get(p);assert(row,p);return fs.readFileSync(row.source);}});
 registryHandles.push(reg);if(mismatchRecovery)return {...reg,async load(req){const a=await reg.load(req),different=Object.freeze({...a.json("worldMap"),mockMismatch:true});return {...a,json:k=>k==="worldMap"?different:a.json(k)};}};return reg;
}
const canonicalSourceOnly=process.env.CANONICAL_ACTOR_SOURCE==="1";
if(canonicalSourceOnly){
 const make=()=>createMonitorRoomOwner({map,assets:{textureSizes},capabilities:MONITOR_RASTER_CAPABILITIES,raster:true,privateActorFrameSourceOnly:true});
 const a=make(),b=make(),ctx=(revision,t,reduced=false)=>({clock:Object.freeze({revision,t,reduced,visible:true})});
 a.initialize(ctx(1,.1));b.initialize(ctx(1,.1));
 const row=a.snapshot().slots[MONITOR_SLOT];assert(currentOriginalMonitorRow(a,row,1));assert(!currentOriginalMonitorRow(b,row,1));assert(!currentOriginalMonitorRow(a,Object.freeze({...row}),1));
 a.advance(ctx(2,.1));assert(!currentOriginalMonitorRow(a,row,1));assert(currentOriginalMonitorRow(a,row,2));
 a.advance(ctx(3,.2));assert(!currentOriginalMonitorRow(a,row,3));const rr=a.snapshot().slots[MONITOR_SLOT];assert(currentOriginalMonitorRow(a,rr,3));
 a.advance(ctx(4,.3,true));const reduced=a.snapshot().slots[MONITOR_SLOT];assert.equal(reduced.commands.length,0);assert(currentOriginalMonitorRow(a,reduced,4));a.dispose();b.dispose();assert(!currentOriginalMonitorRow(a,reduced,4));
}let lastCanonicalReceipt=null,lastCanonicalCommands=null,lastCanonicalProjection=null,lastCanonicalRects=null,canonicalCases=0,canonicalCleanupFaults=0,injectCanonicalRetirementFault=false,jointFault=null,jointFaults=0,cleanSeen=0,dirtySeen=0,staticSeen=0,staticOnlySeen=0;
const rt=createNativeWorldRuntime({...assembly,doc,privateActorFrameSourceOnly:canonicalSourceOnly,privateCatDreamSourceOnly:catMode,privateCatDreamWriterSourceOnly:catWriterMode,privateCatLegacyOrderSourceOnly:catLegacyOrderMode,reduced:()=>catMode&&catReduced,registryFactory,viewAuthority,
 backendFactory({images,sizes,map:exactMap,assets,hidden,retainTexture,persistentScreenSource,typedGestureProvider,initialView,verifiedProjectionBorrow,canonicalActorSourcePort,privateCatDreamSourceOnly,privateCatDreamWriterSourceOnly,onLost:lost}){
  assert.equal(canvas.width,initialView.width);assert.equal(canvas.height,initialView.height);assert(persistentScreenSource?.owns);assert(typedGestureProvider?.owns&&!typedGestureProvider.seal);mediaOwners.push(persistentScreenSource);typedOwners.push(typedGestureProvider);backendMaps.push(exactMap);onLost=lost;
  const gl=fakeGL(),gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>({ok:true,renderer:"source full fake GL",gl}),hidden,retainTexture,persistentScreenSource,typedGestureProvider,canonicalActorSourcePort,privateCatDreamSourceOnly,privateCatDreamWriterSourceOnly,onLost:lost,maxCommands:assembly.maxCommands-(catMode?1:0),maxPixels:20_000_000,denseImmutableAtlas:true,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,enableStencilScopes:true,enableNativeSpriteShadows:true,depthData:prepareDepthOcclusion(exactMap.depthOcclusion,assets.bytes("depthBytes")),maxMeshVertices:2048,boundedLibraryStencilMarks:true,batchedNativeStrokes:true,analyticSingleSpriteClips:true,nativeTargets:{[MONITOR_TARGET]:{width:514,height:191,stencil:false,raster:true}},shapeFactory:createLibraryShapeGpuProgram,
  privateResponsiveProjection:{token:verifiedProjectionBorrow,map:exactMap,measurement:initialView.authority,manifestBytes:manifestRaw,fetchBytes:async p=>{fetches++;const row=rows.get(p);assert(row,p);if(deferFetch&&!releaseFetch){await new Promise(r=>{releaseFetch=r;});}return fs.readFileSync(row.source);}}});
  assert(gpu.ok,gpu.reason);if(canonicalSourceOnly)assert.throws(()=>claimCanonicalActorSourceReceiver(canonicalActorSourcePort),/Foreign\/repeated/);let oldestMonitor=null,oldestDream=null;assert(assembly.capabilities.filter(c=>c!=='native-cat-dream-controller-witness').every(c=>gpu.capabilities.includes(c)));assert(!gpu.capabilities.includes('native-cat-dream-controller-witness'));models.push(gpu);
  return {...gpu,dispose(...args){if(canonicalSourceOnly&&injectCanonicalRetirementFault){injectCanonicalRetirementFault=false;let first=true;gl.deleteTexture=()=>{if(first){first=false;canonicalCleanupFaults++;throw Error("injected cleanup deletion failure");}};}return gpu.dispose(...args);},draw(cmds,p,r,receipt){
   assert.equal(doc.hidden,false);const f=observed.get("player-room").state,me=observed.get("lounge-media").state;
   const gs=cmds.filter(c=>c.kind==="projected-authored-gesture"),crt=cmds.filter(c=>c.kind==="projected-authored-target");assert.deepEqual(crt.map(c=>c.key),["wii-crt"]);assert(persistentScreenSource.owns(crt[0]));assert(gs.every(c=>typedGestureProvider.owns(c)&&c.revision===f.revision));assert.equal(f.revision,observed.get("lounge-media").clock.revision);
   if(lastTyped&&lastTyped.revision!==f.revision)assert(!typedGestureProvider.owns(lastTyped));if(lastMedia&&lastMedia!==crt[0])assert(!persistentScreenSource.owns(lastMedia));
   if(canonicalSourceOnly){
    const mon=cmds.filter(c=>c.kind==="native-target-group");assert.equal(mon.length,catMode&&catReduced?0:3);
    assert.throws(()=>takeCanonicalActorSourceFrame(canonicalActorSourcePort,Object.freeze({}),cmds,p,r),/Foreign\/stale/);
    assert.throws(()=>takeCanonicalActorSourceFrame(canonicalActorSourcePort,receipt,Object.freeze(cmds.filter(c=>c!==mon[0])),p,r),/Foreign\/stale/);
    assert.throws(()=>takeCanonicalActorSourceFrame(canonicalActorSourcePort,receipt,Object.freeze([...cmds,mon[0]]),p,r),/Foreign\/stale/);
    if(lastCanonicalReceipt){
     assert.throws(()=>takeCanonicalActorSourceFrame(canonicalActorSourcePort,lastCanonicalReceipt,lastCanonicalCommands,lastCanonicalProjection,lastCanonicalRects),/Foreign\/stale/);
     const old=lastCanonicalCommands.filter(c=>c.kind==="native-target-group");
     if(old.some((c,i)=>c!==mon[i]))assert.throws(()=>takeCanonicalActorSourceFrame(canonicalActorSourcePort,receipt,Object.freeze(cmds.map(c=>mon.includes(c)?old[mon.indexOf(c)]:c)),p,r),/Foreign\/stale/);
    }
   }
   const before=gpu.snapshot(),catEventStart=catEvents.length;
   if(catMode){const dreams=cmds.filter(c=>c.kind==="native-cat-dream-source");assert.equal(dreams.length,catWriterMode?1:0);assert(cmds.every(c=>c.key!=="cat-dreams"||c.kind==="native-cat-dream-source"));}
   if(canonicalSourceOnly&&jointFault){
    const mode=jointFault;jointFault=null;let drawSeen=false;
    const oldDraw=gl.drawArrays,oldDrawInstanced=gl.drawArraysInstanced,oldBind=gl.bindFramebuffer,oldSub=gl.texSubImage2D;
    gl.drawArrays=(...a)=>{drawSeen=true;return oldDraw(...a);};gl.drawArraysInstanced=(...a)=>{drawSeen=true;return oldDrawInstanced(...a);};
    if(mode==="error")gl.getError=()=>drawSeen?0x502:0;
    if(mode==="lost")gl.isContextLost=()=>drawSeen;
    if(mode==="cat-upload")gl.texSubImage2D=(...args)=>{const im=args.at(-1),sparse=args.length===9&&im instanceof OffscreenCanvas&&(im.width===514&&im.height===191||im.width===70&&im.height===80);const result=oldSub(...args);if(sparse)throw Error("injected source-only cat sparse write");return result;};
    if(mode==="restore")gl.bindFramebuffer=(...a)=>{throw Error("injected parent restoration failure");};
    if(mode==="geometry")gl.getError=()=>{if(drawSeen)raw={...raw,visual:[raw.w,raw.h,1,19,0]};return 0;};
    let commands=cmds;if(mode==="stale-monitor")commands=Object.freeze(cmds.map(c=>c.kind==="native-target-group"?oldestMonitor.shift():c));
    if(mode==="stale-cat")commands=Object.freeze(cmds.map(c=>c.kind==="native-cat-dream-source"?oldestDream:c));
    if(mode==="duplicate-cat")commands=Object.freeze([...cmds,cmds.find(c=>c.kind==="native-cat-dream-source")]);
    if(mode==="repeated")commands=Object.freeze([...cmds,cmds.find(c=>c.kind==="native-target-group")]);
    if(mode==="omitted")commands=Object.freeze(cmds.filter(c=>c!==cmds.find(x=>x.kind==="native-target-group")));
    let fault=null;try{gpu.draw(commands,p,r,mode==="foreign-receipt"?Object.freeze({}):mode==="expired-receipt"?lastCanonicalReceipt:receipt);}catch(e){fault=e;}
    if(!fault&&mode==='cat-upload'){gl.drawArrays=oldDraw;gl.drawArraysInstanced=oldDrawInstanced;gl.texSubImage2D=oldSub;jointFault=mode;canonicalCases++;return true;}
    assert(fault,mode);const failed=gpu.snapshot(),retired=failed.canonicalSourceOnly.retiredActors;
    assert(failed.closed&&canvas.width===1&&canvas.height===1,mode);
    assert.deepEqual([failed.frames,failed.privateResponsiveAtlas.presentations,failed.canonicalSourceOnly.acceptedCalls,failed.canonicalSourceOnly.acceptedGeometryBytes,retired.transaction.frames,retired.transaction.acceptedBytes,retired.transaction.draws,retired.gesture.frames,retired.gesture.draws,retired.screen.commits],[before.frames,before.privateResponsiveAtlas.presentations,before.canonicalSourceOnly.acceptedCalls,before.canonicalSourceOnly.acceptedGeometryBytes,before.sharedActorTransaction.frames,before.sharedActorTransaction.acceptedBytes,before.sharedActorTransaction.draws,before.typedGestures.frames,before.typedGestures.draws,before.persistentScreens.commits],mode);
    if(catMode){assert.equal(retired.screen.catSourceDiagnostic.frames,before.persistentScreens.catSourceDiagnostic.frames);assert.equal(retired.screen.catSourceDiagnostic.partialIntents,before.persistentScreens.catSourceDiagnostic.partialIntents);}
    jointFaults++;throw fault;
   }
   assert(gpu.draw(cmds,p,r,receipt));const q=gpu.snapshot();
   if(catMode){
    const d=q.persistentScreens.catSourceDiagnostic,last=d.last,tx=q.sharedActorTransaction,events=catEvents.slice(catEventStart);
    assert(d&&last&&d.frames===q.frames&&tx.catBudgetFrames===q.frames&&tx.catMaxAggregate<=19669&&last.pixels<=1140&&last.partialBytes<=4560&&!last.legacyPixelParity);
    assert.equal(last.revision,f.revision);assert.equal(last.state.t,f.t);assert.equal(last.state.still,f.reduced);assert.equal(last.state.petting,f.petPose?.kind==="petting");
    if(catLegacyOrderMode){const o=last.legacyOrder,rr=o.roles;assert(Object.isFrozen(o)&&Object.isFrozen(rr)&&Object.isFrozen(o.current)&&o.sourceOnly&&o.normal53Unchanged&&!o.totalOrderQualified&&!o.legacyPixelsQualified);assert.equal(o.revision,f.revision);assert.equal(o.backendGeneration,last.backendGeneration);assert.equal(o.t,f.t);assert.equal(o.reduced,f.reduced);assert.equal(rr.dream,last.ordinal);assert.equal(cmds[rr.cat-(rr.cat>rr.dream?1:0)].key,'cat');if(rr.table!==null)assert.equal(cmds[rr.table-(rr.table>rr.dream?1:0)].key,'coffee-table');for(const [id,k] of [['avatar','playerCompact'],['arm','arm'],['glove','glove-heart']])if(rr[id]!==null){const c=cmds[rr[id]-(rr[id]>rr.dream?1:0)];assert.equal(id==='avatar'?c.key:c.part,k);if(id!=='avatar')assert(typedGestureProvider.owns(c));}assert(o.current.every((n,i)=>i===0||n>o.current[i-1]));
     if(o.status==='local-stable'){assert(o.requiresReorder&&Object.isFrozen(o.legacyRequired));assert.deepEqual([...o.legacyRequired].sort((a,b)=>a-b),o.current);const idx=x=>o.legacyRequired.indexOf(rr[x]);assert(idx('dream')<idx('table')&&idx('table')<idx('avatar'));if(o.raised){assert(idx('avatar')<idx('cat'));if(rr.arm!==null)assert(idx('avatar')<idx('arm')&&idx('arm')<idx('cat')&&idx('cat')<idx('glove'));legacyOrderCounts.right++;}else{assert(idx('cat')<idx('dream'));if(rr.arm!==null)assert(idx('avatar')<idx('arm')&&idx('arm')<idx('glove'));if(f.petPose.kind==='petting')legacyOrderCounts.left++;else legacyOrderCounts.nonpet++;}if(f.reduced)legacyOrderCounts.reduced++;}
     else if(o.status==='held'){assert.equal(o.legacyRequired,null);if(o.reason.includes('landing'))legacyOrderCounts.landing++;else if(o.reason.includes('departure'))legacyOrderCounts.departure++;else if(o.reason.includes('seat side'))legacyOrderCounts.sideGap++;else legacyOrderCounts.ordinary++;}else{assert.equal(o.status,'local-normal');legacyOrderCounts.normal++;}}
    else assert.equal(last.legacyOrder,undefined);
    assert(!events.some(x=>x.kind==="forbidden-cat-upload"));
    const planned=planCatDreamGeometry(last.state,last.projection),uploads=events.filter(x=>x.kind==="cat-sparse-upload"),samples=events.filter(x=>x.kind==="cat-sample");
    if(catWriterMode){
     const expect=last.partialRows?catDreamSparseTransferRows(planned,!last.state.still):[];
     assert.deepEqual(uploads.map(({skip,upload,extent,source})=>({skip,upload,extent,source})),expect.map(row=>({skip:row.skip,upload:row.upload,extent:[row.w,row.h],source:last.state.still?[70,80]:[514,191]})));
     assert.deepEqual(samples.map(({start,extent,atlas,height,size})=>({start,extent,atlas,height,size})),planned.rows.map(row=>({start:row.rect.slice(0,2),extent:row.rect.slice(2),atlas:row.atlas.slice(0,2),height:canvas.height,size:[canvas.width,canvas.height]})));
     assert.equal(last.actualCatPartialUploads,uploads.length);assert.equal(last.actualCatSamples,samples.length);assert.equal(last.sourceWriterBytes,expect.reduce((n,r)=>n+r.w*r.h*4,0));
     catSparseRows+=uploads.length;catSampleRows+=samples.length;
     const prev=before.persistentScreens,gt=before.typedGestures;
     if(uploads.length&&q.persistentScreens.monitorUploads===prev.monitorUploads&&q.persistentScreens.crtUploads===prev.crtUploads&&q.typedGestures.uploads===gt.uploads){catOnlyFrames++;assert.equal(q.persistentScreens.guards-prev.guards,2);assert.equal(q.sharedActorTransaction.acceptedBytes-before.sharedActorTransaction.acceptedBytes,last.sourceWriterBytes);}
    }else{assert.equal(d.actualPartialUploads,0);assert.equal(d.actualSamples,0);assert.equal(uploads.length+samples.length,0);}
    if(last.painted){catPaintFrames++;assert(events.some(x=>x.kind==="cat-clear"));assert(events.some(x=>x.kind==="cat-stroke"));}if(last.state.petting)catPetFrames++;
    if(last.fullMonitorGapIntent){catFullIntents++;const ci=events.findIndex(x=>x.kind==="cat-clear"),ui=events.findIndex(x=>x.kind==="full-monitor-upload");assert(ci>=0&&ui>ci,"Original dream paint before existing full monitor upload");}
    if(last.partialRows){catPartialIntents++;assert(!last.fullMonitorGapIntent);assert(!events.some(x=>x.kind==="full-monitor-upload"));}
    if(last.state.still){assert.equal(q.persistentScreens.monitorSourcePixels,0);assert.equal(d.reducedScratchPixels,5600);}else{assert.equal(d.reducedScratchPixels,0);}
    catSourceMax=Math.max(catSourceMax,tx.catMaxAggregate);
   }
   if(canonicalSourceOnly){
    assert(q.canonicalSourceOnly.frames>0&&q.canonicalSourceOnly.jointActorCommit);assert.equal(q.canonicalSourceOnly.pendingFrames,q.privateResponsiveAtlas.presentations);
    const tx=q.sharedActorTransaction,old=before.sharedActorTransaction,sc=q.persistentScreens,os=before.persistentScreens;
    assert.equal(tx.frames,q.frames);assert.equal(q.typedGestures.frames,q.frames);
    const dirty=tx.dirtyBatches-old.dirtyBatches,pending=tx.staticPendingFrames-old.staticPendingFrames;
    assert.equal(tx.fullGuards-old.fullGuards,dirty||pending?1:0);
    assert.equal(sc.guards-os.guards,dirty+(dirty||pending?1:0));
    cleanSeen+=!dirty&&!pending?1:0;dirtySeen+=dirty;staticSeen+=pending;staticOnlySeen+=tx.staticOnlyFrames-old.staticOnlyFrames;
    if(!oldestMonitor)oldestMonitor=cmds.filter(c=>c.kind==="native-target-group");if(catWriterMode&&!oldestDream)oldestDream=cmds.find(c=>c.kind==='native-cat-dream-source');
    assert.throws(()=>takeCanonicalActorSourceFrame(canonicalActorSourcePort,receipt,cmds,p,r),/Foreign\/stale/);
    lastCanonicalReceipt=receipt;lastCanonicalCommands=cmds;lastCanonicalProjection=p;lastCanonicalRects=r;canonicalCases++;
   }assert.equal(q.uploads,55);assert.equal(q.allocatedPixels,17777160);assert.equal(q.pages,2);assert.equal(q.strokeBatch.bufferBytes,13312);assert(q.analyticSingleSpriteClip.enabled);assert.equal(q.persistentScreens.textureCount,1);assert(q.typedGestures.targetCount<=2);assert.equal(q.projectedTargets,undefined);
   lastMedia=crt[0];lastTyped=gs[0]??lastTyped;lastDraw={revision:f.revision,wii:f.petPose?.wii?.phase??null,media:me.revision,gestures:gs.map(c=>c.gesture),activeKey:q.privateResponsiveAtlas.activeKey};events.push("guarded-draw:"+lastDraw.activeKey);return true;
  }};
 },
 uiFactory(a){uiArgs=a;mounts++;
  const lockKey=()=>a.context().view.authority.key;
  return {blocked:()=>false,state:()=>({owner:null,mailbox:{open:false,motionAt:null,openedAt:null},draftVersion}),hitMailbox:()=>null,activateMailbox:()=>false,needsFrame:()=>uiCompletionFrames>0,flush(){assert(!uiSuspended);if(uiCompletionFrames>0){uiCompletionFrames--;uiCompletionCallbacks++;assert.equal(uiArgs.context().view.authority.key,lastAuthority);if(!uiCompletionFrames){deferOwner=false;assert(readinessTickets.at(-1).notifyReady());}}},notePointer(){},resize(){assert.fail("unlocked geometry mutation");},afterSubmit(frame,{currentPointer}){if(uiSuspended)assert.equal(currentPointer,false);},park(){},
   canSuspendView(ctx,next,ticket){const expected=lastAuthority??desired().key;assert.equal(ctx.view.authority.key,expected);assert.equal(lockKey(),expected);assert.equal(typeof ticket.notifyReady,"function");assert.equal(ticket.notifyReady(),false,"readiness not armed until actual defer");readinessTickets.push(ticket);events.push("can:"+expected);return deferOwner?"defer":"ready";},
   quiesceView(ctx,next){const expected=lastAuthority??desired().key;assert.equal(ctx.view.authority.key,expected);events.push("quiesce:"+expected);return true;},
   suspendView(ctx){assert(!uiSuspended);uiSuspended=true;events.push("suspend:"+ctx.view.authority.key);return true;},
   resizeLocked(v,ctx){assert(uiSuspended);assert.equal(lockKey(),ctx.view.authority.key);if(lastAuthority)assert.equal(ctx.view.authority.key,lastAuthority);locks.push({old:ctx.view.authority.key,next:v.authority.key});return true;},
   reconcileView(v,ctx){assert(uiSuspended);assert.equal(lockKey(),ctx.view.authority.key);if(queuedOwnerChange){queuedOwnerChange=false;draftVersion++;a.stateChanged();}return true;},
   resumeView(ctx){assert(uiSuspended);assert.equal(ctx.view.authority.key,lastDraw.activeKey);assert.equal(lockKey(),lastDraw.activeKey);events.push("resume:"+ctx.view.authority.key);lastAuthority=ctx.view.authority.key;uiSuspended=false;return !failResume;},
   holdView(){uiSuspended=true;if(deferOwner)terminalOwner=true;events.push("held");return true;},ownerRecoveryAllowed:()=>!terminalOwner,dispose(){uiDisposes++;}};
 },
 readView:()=>{assert.fail("optional runtime invoked mutable legacy view");},projectPointer:(e,v)=>({point:[e.clientX,e.clientY],unit:v.unit}),request(fn){const id=++serial;pending.set(id,fn);return id;},cancel:id=>pending.delete(id),now:()=>time,wallNow:()=>1700000000000+time,debugTrace:true,debugInputQueue:true,onError:e=>errors.push(String(e))});
function tick(n=1){for(let i=0;i<n&&pending.size;i++){assert.equal(pending.size,1);time+=1000/60+.001;const [id,fn]=pending.entries().next().value;pending.delete(id);fn(time);}}
const evt=(type,p)=>({type,clientX:p[0],clientY:p[1],isTrusted:true,isPrimary:type!=="click",button:0,pointerId:1,pointerType:"mouse",timeStamp:time});
const fresh=(type,p=wii)=>{time+=.002;return evt(type,p);};
const scene=e=>rt.handlePointer(e,rt.inputIngress.receive(e,"scene"));
const waitFor=async f=>{for(let i=0;i<600&&!f();i++){if(rt.snapshot().status==="failed"||rt.snapshot().status==="renderer-held")break;await new Promise(r=>setTimeout(r,5));}assert(f(),JSON.stringify({status:rt.snapshot().status,failure:rt.snapshot().failure,errors,events:events.slice(-6)}));};
const settled=async()=>waitFor(()=>rt.snapshot().status==="ready"&&!rt.snapshot().viewAuthority.inputLocked&&!rt.snapshot().viewAuthority.blocked);
const ready=rt.start();await waitFor(()=>rt.snapshot().status==="first-frame");assert(uiSuspended);tick();await ready;assert.equal(errors.length,0);assert.equal(lastAuthority,desired().key);assert.equal(models[0].snapshot().privateResponsiveAtlas.activeMode,"linear");assert.equal(sourceLive,1);assert.equal(projectedLive,0);

// Optional host receipt is opaque, authority- and event-bound, consumed in
// the same task. A direct unreceipted entry, cross-source replay, delayed or
// out-of-order receipt and stale timestamp cannot enter the scene queue.
assert.equal(uiArgs.inputIngress,rt.inputIngress);
const direct=fresh("pointermove");assert.equal(rt.handlePointer(direct),false);const future={...fresh("pointermove"),timeStamp:time+100};assert.equal(rt.inputIngress.receive(future,"scene"),null);
const received=fresh("pointermove"),receipt=rt.inputIngress.receive(received,"scene");assert(receipt);assert.equal(rt.inputIngress.receive(received,"scene"),null);assert.equal(rt.handlePointer(received,receipt),true);assert.equal(rt.handlePointer(received,receipt),false);
const a=fresh("pointermove"),ar=rt.inputIngress.receive(a,"scene"),b=fresh("pointermove"),br=rt.inputIngress.receive(b,"scene");assert(rt.handlePointer(b,br));assert.equal(rt.handlePointer(a,ar),false);
const delayed=fresh("pointermove"),dr=rt.inputIngress.receive(delayed,"scene");await Promise.resolve();assert.equal(rt.handlePointer(delayed,dr),false);
const mailboxEvent=fresh("click"),mailReceipt=uiArgs.inputIngress.receive(mailboxEvent,"mailbox");assert(mailReceipt);assert.equal(uiArgs.inputIngress.consume(mailboxEvent,mailReceipt,"mailbox"),true);assert.equal(uiArgs.inputIngress.consume(mailboxEvent,mailReceipt,"mailbox"),false);
const cross=fresh("click"),crossReceipt=uiArgs.inputIngress.receive(cross,"mailbox");assert.equal(rt.inputIngress.receive(cross,"scene"),null);assert.equal(rt.handlePointer(cross,crossReceipt),false);
tick(3);
for(const type of ["pointermove","pointerdown","pointerup","click"])assert(scene(fresh(type)));tick(120);assert(lastDraw.wii);assert(lastDraw.gestures.includes("wii"));assert.equal(stored,"off");
const before=rt.snapshot();const desktopKey=lastAuthority,staleEvent=fresh("pointermove"),staleToken=rt.inputIngress.receive(staleEvent,"scene");assert(staleToken);deferOwner=true;raw={w:390,h:844,dpr:2};assert(rt.invalidateView());assert.equal(rt.handlePointer(staleEvent,staleToken),false);await waitFor(()=>rt.snapshot().viewAuthority.deferred);assert.equal(rt.snapshot().viewAuthority.committed.authority.key,desktopKey);assert.equal(rt.snapshot().viewAuthority.inputLocked,true);assert.equal(uiSuspended,false);assert.equal(pending.size,0);assert.equal(scene(fresh("pointerdown")),false);assert.equal(fetches,0);
const originalTicket=readinessTickets.at(-1),oldEpoch=originalTicket.epoch;raw={w:391,h:844,dpr:2};rt.invalidateView();await waitFor(()=>readinessTickets.at(-1).epoch>oldEpoch);assert.equal(originalTicket.notifyReady(),false);
const supersededTicket=readinessTickets.at(-1);raw={w:390,h:844,dpr:2};uiCompletionFrames=1;rt.invalidateView();await waitFor(()=>readinessTickets.at(-1).epoch>supersededTicket.epoch);assert.equal(supersededTicket.notifyReady(),false);
const readyTicket=readinessTickets.at(-1),beforeService=rt.snapshot();deferFetch=true;assert.equal(pending.size,1);tick();const afterService=rt.snapshot();assert.equal(uiCompletionCallbacks,1);assert.equal(afterService.revision,beforeService.revision);assert.equal(afterService.submitted,beforeService.submitted);assert.equal(afterService.scheduler.simulated,beforeService.scheduler.simulated);assert.equal(afterService.scheduler.callbacks,beforeService.scheduler.callbacks+1);assert.equal(pending.size,0);assert.equal(readyTicket.notifyReady(),false);await waitFor(()=>!!releaseFetch);assert(uiSuspended);assert.equal(canvas.width,before.viewAuthority.committed.width);assert.equal(uiArgs.context().view.authority.key,desktopKey);assert.equal(rt.snapshot().revision,before.revision);
raw={w:1920,h:1080,dpr:1};rt.invalidateView();await new Promise(setImmediate);assert(uiSuspended);assert.equal(rt.snapshot().submitted,before.submitted);releaseFetch();await settled();assert.equal(rt.snapshot().revision,before.revision);assert.equal(lastAuthority,desktopKey);assert.equal(models[0].snapshot().privateResponsiveAtlas.acceptedWrites,0);assert.equal(models[0].snapshot().privateResponsiveAtlas.zeroWritePresents,1);
deferFetch=false;releaseFetch=null;raw={w:390,h:844,dpr:2};queuedOwnerChange=true;const preMobile=rt.snapshot();rt.invalidateView();await settled();const mob=rt.snapshot();assert.equal(mob.revision,preMobile.revision+1);assert.equal(mob.viewAuthority.committed.authority.key,desired().key);assert.equal(rt.inputIngress.receive(staleEvent,"scene"),null);assert(mob.viewAuthority.ingressEpoch>before.viewAuthority.ingressEpoch);assert.equal(mob.viewAuthority.readinessAccepted,1);assert.equal(models[0].snapshot().privateResponsiveAtlas.activeMode,"projected");assert.equal(models[0].snapshot().privateResponsiveAtlas.acceptedWrites,12);assert.equal(draftVersion,1);assert.equal(sourceLive,1);assert.equal(projectedLive,0);assert(lastDraw.wii);assert.equal(locks.at(-1).old,desktopKey);assert.equal(locks.at(-1).next,desired().key);
const mobileKey=lastAuthority,fetchBefore=fetches;raw={...raw,visual:[390,844,1.1,0,0]};rt.invalidateView();await settled();assert.equal(rt.snapshot().revision,mob.revision+1);assert.notEqual(lastAuthority,mobileKey);assert.equal(fetches,fetchBefore);assert.equal(models[0].snapshot().privateResponsiveAtlas.acceptedWrites,12);
const warmBefore=rt.snapshot(),mediaBefore=lastMedia;doc.set(true);assert.equal(pending.size,0);assert(uiSuspended);assert(!mediaOwners[0].owns(mediaBefore));doc.set(false);await settled();assert.equal(rt.snapshot().revision,warmBefore.revision+1);assert.equal(rt.snapshot().viewAuthority.mediaRecaptures,1);assert.equal(fetches,fetchBefore);assert.equal(models[0].snapshot().privateResponsiveAtlas.acceptedWrites,12);assert.equal(models[0].snapshot().privateResponsiveAtlas.zeroWritePresents,3);assert(lastDraw.wii);
const restoreBefore=rt.snapshot(),warmRaw={...raw};deferFetch=true;releaseFetch=null;raw={w:1600,h:1000,dpr:1};rt.invalidateView();await waitFor(()=>!!releaseFetch);assert(uiSuspended);assert.equal(registries,1);assert.equal(rt.snapshot().revision,restoreBefore.revision);
onLost();assert.equal(rt.snapshot().status,"context-lost");assert.equal(canvas.width,1);raw=warmRaw;assert(rt.restoreContext({type:"webglcontextrestored",isTrusted:true}));await new Promise(r=>setTimeout(r,10));assert.equal(registries,1,"fresh registry must wait for retired actual acquisition drain");assert.equal(rt.snapshot().status,"recovering");releaseFetch();deferFetch=false;releaseFetch=null;await waitFor(()=>rt.snapshot().status==="first-frame");assert(uiSuspended);assert.equal(canvas.width,desired().view.width);tick();await settled();assert.equal(rt.snapshot().revision,restoreBefore.revision+1);assert.equal(rt.snapshot().viewAuthority.mediaRecaptures,2);assert.equal(registries,2);assert.equal(mounts,1);assert.equal(mediaOwners[1],mediaOwners[0]);assert.equal(typedOwners[1],typedOwners[0]);assert.notEqual(backendMaps[1],backendMaps[0]);assert.equal(JSON.stringify(backendMaps[1]),JSON.stringify(backendMaps[0]));assert.equal(sourceLive,1);assert.equal(models[0].snapshot().closed,true);assert.equal(models[1].snapshot().privateResponsiveAtlas.activeKey,desired().key);assert(lastDraw.wii);
const last=rt.snapshot();raw={w:1600,h:1000,dpr:1};failResume=true;rt.invalidateView();await waitFor(()=>rt.snapshot().status==="renderer-held");assert.equal(uiSuspended,true);assert.equal(rt.snapshot().viewAuthority.inputLocked,true);assert.equal(models[1].snapshot().closed,true);assert.equal(canvas.width,1);assert.equal(sourceLive,0);assert.equal(projectedLive,0);assert.equal(uiDisposes,0);assert.equal(draft,"unsaved");assert.equal(scene(fresh("pointerdown")),false);assert.equal(mounts,1);doc.set(true);doc.set(false);await new Promise(setImmediate);assert.equal(registries,2);assert.equal(rt.snapshot().status,"renderer-held");
failResume=false;assert(rt.restoreContext({type:"webglcontextrestored",isTrusted:true}));await waitFor(()=>rt.snapshot().status==="first-frame");assert.equal(canvas.width,desired().view.width);tick();await settled();assert.equal(registries,3);assert.equal(mounts,1);assert.equal(mediaOwners[2],mediaOwners[0]);assert.equal(typedOwners[2],typedOwners[0]);assert.notEqual(backendMaps[2],backendMaps[1]);assert.equal(JSON.stringify(backendMaps[2]),JSON.stringify(backendMaps[0]));assert.equal(sourceLive,1);assert.equal(uiDisposes,0);assert.equal(draft,"unsaved");assert.equal(storageWrites.length,0);

// An injected registry-map identity/content mismatch must fail before opening
// a new backend, retaining the mounted old authored source owners and draft.
mismatchRecovery=true;onLost();assert.equal(rt.snapshot().status,"context-lost");assert(rt.restoreContext({type:"webglcontextrestored",isTrusted:true}));await waitFor(()=>rt.snapshot().status==="renderer-held");assert.match(rt.snapshot().failure,/Verified recovery map differs/);assert.equal(backendMaps.length,3);assert.equal(registries,4);assert.equal(mounts,1);assert.equal(uiDisposes,0);assert(uiSuspended);assert.equal(draft,"unsaved");assert.equal(sourceLive,0);assert.equal(projectedLive,0);assert.equal(scene(fresh("pointerdown")),false);

// The actual real owner may be terminal fail-locked; this mock declares
// that state explicitly. A forced hidden defer cannot bypass quiesce and
// no trusted context-restored event may reopen a terminal owner.
mismatchRecovery=false;assert(rt.restoreContext({type:"webglcontextrestored",isTrusted:true}));await waitFor(()=>rt.snapshot().status==="first-frame");tick();await settled();
if(catMode){
 const target=left;for(const type of ["pointermove","pointerdown","pointerup","click"])assert(scene(fresh(type,target)));tick(90);
 assert(catPetFrames>0,"Actual original trusted cat pet source reached");
 if(catLegacyOrderMode){
  const lastOrder=()=>models.at(-1).snapshot().persistentScreens.catSourceDiagnostic.last.legacyOrder;
  assert.equal(lastOrder().status,"local-stable");assert.equal(lastOrder().legacySide,"left");
  assert(scene(fresh("pointermove",[355,304])));tick(45);assert.equal(observed.get("player-room").state.petPose,null);
  for(const type of ["pointermove","pointerdown","pointerup","click"])assert(scene(fresh(type,right)));tick(90);
  assert.equal(lastOrder().status,"local-stable");assert.equal(lastOrder().legacySide,"right");assert(lastOrder().raised);
  assert(scene(fresh("pointermove",[355,304])));tick(45);assert.equal(observed.get("player-room").state.petPose,null);
  for(const type of ["pointermove","pointerdown","pointerup","click"])assert(scene(fresh(type,sofa)));tick(90);
  assert.equal(lastOrder().status,"local-stable");assert.equal(lastOrder().nativeKind,"seated");assert(!lastOrder().raised);
  assert(scene(fresh("pointermove",[355,304])));tick(45);
  for(const type of ["pointermove","pointerdown","pointerup","click"])assert(scene(fresh(type,right)));tick(90);
  assert.equal(lastOrder().legacySide,"right");
 }
 if(catWriterMode){assert(scene(fresh("pointermove",[355,304])));tick(45);assert.equal(observed.get("player-room").state.petPose,null);}
 const current=models.at(-1);catReduced=true;raw={...raw,visual:[raw.w,raw.h,1,7,0]};rt.invalidateView();await settled();
 let d=current.snapshot().persistentScreens.catSourceDiagnostic;assert(d.last.state.still&&d.reducedScratchPixels===5600);
 if(catLegacyOrderMode){assert.equal(d.last.legacyOrder.status,"local-stable");assert(d.last.legacyOrder.raised&&d.last.legacyOrder.reduced);}
  const paints=d.paints;tick(3);assert.equal(current.snapshot().persistentScreens.catSourceDiagnostic.paints,paints,"No unchanged reduced source paint");
 if(catWriterMode){const beforeClean=current.snapshot();assert(scene(fresh("pointermove",[355,304])));tick(3);const afterClean=current.snapshot();assert(afterClean.frames>beforeClean.frames,"Actual unchanged reduced source submission");assert.equal(afterClean.persistentScreens.catSourceDiagnostic.paints,paints);assert.equal(afterClean.persistentScreens.guards,beforeClean.persistentScreens.guards);assert(afterClean.sharedActorTransaction.cleanFrames>beforeClean.sharedActorTransaction.cleanFrames,"Real clean loss-only source frame");}
 catReduced=false;raw={...raw,visual:[raw.w,raw.h,1,8,0]};rt.invalidateView();await settled();d=current.snapshot().persistentScreens.catSourceDiagnostic;assert(!d.last.state.still&&!d.reducedScratchPixels);
 assert(catFullIntents>0&&catPartialIntents>0&&catPaintFrames>0);
}
if(canonicalSourceOnly){
 // Nine isolated source faults on actual canonical packed draws, each
 // requires a fresh verified recovery. Geometry changes are injected only
 // by a final getError callback, after actual main submission.
 for(const mode of ["error","lost","restore","geometry","stale-monitor","repeated","omitted","foreign-receipt","expired-receipt",...(catWriterMode?["stale-cat","duplicate-cat"]:[])]){
  tick(8);jointFault=mode;raw={...raw,visual:[raw.w,raw.h,1,mode==="geometry"?2:3,mode.length]};rt.invalidateView();
  await waitFor(()=>rt.snapshot().status==="renderer-held");assert.equal(jointFault,null,mode);assert.equal(canvas.width,1);
  // Remove the injected desired visual offset before honest fresh recovery.
  raw={...raw,visual:[raw.w,raw.h,1,0,0]};assert(rt.restoreContext({type:"webglcontextrestored",isTrusted:true}));await waitFor(()=>rt.snapshot().status==="first-frame");tick();await settled();
 }
 if(catWriterMode){jointFault='cat-upload';for(let i=0;i<12&&rt.snapshot().status!=='renderer-held';i++)tick();await waitFor(()=>rt.snapshot().status==='renderer-held');assert.equal(jointFault,null);raw={...raw,visual:[raw.w,raw.h,1,0,0]};assert(rt.restoreContext({type:'webglcontextrestored',isTrusted:true}));await waitFor(()=>rt.snapshot().status==='first-frame');tick();await settled();}
 assert.equal(jointFaults,catWriterMode?12:9);assert(dirtySeen>0&&staticSeen>0&&cleanSeen>0);
}
if(catMode)assert(catCanvases.some(c=>c.width===514&&c.height===191));
const registryBeforeTerminal=registries;
if(canonicalSourceOnly)injectCanonicalRetirementFault=true;
deferOwner=true;raw={w:390,h:844,dpr:2};rt.invalidateView();await waitFor(()=>rt.snapshot().viewAuthority.deferred);const hiddenTicket=readinessTickets.at(-1);doc.set(true);await waitFor(()=>rt.snapshot().status==="renderer-held");assert.equal(hiddenTicket.notifyReady(),false);assert.match(rt.snapshot().failure,/quiesce/);assert(terminalOwner&&uiSuspended);doc.set(false);assert.equal(hiddenTicket.notifyReady(),false);assert.equal(rt.restoreContext({type:"webglcontextrestored",isTrusted:true}),false);await new Promise(setImmediate);assert.equal(registries,registryBeforeTerminal);assert.equal(uiDisposes,0);assert.equal(draft,"unsaved");assert.equal(scene(fresh("pointerdown")),false);
if(canonicalSourceOnly){assert.equal(canonicalCleanupFaults,1);assert.equal(canvas.width,1);assert.equal(canvas.height,1);assert(models.at(-1).snapshot().closed);assert.equal(models.at(-1).snapshot().canonicalSourceOnly.retirementErrors,1);}
if(canonicalSourceOnly)assert.equal(rt.snapshot().submitted,canonicalCases);if(catWriterMode)assert(catOnlyFrames>0&&catSparseRows>0&&catSampleRows>0&&catStateRestores>0);if(catMode)assert(catCanvases.every(c=>c.width===1&&c.height===1));if(catLegacyOrderMode)assert(legacyOrderCounts.left>0&&legacyOrderCounts.right>0&&legacyOrderCounts.nonpet>0&&legacyOrderCounts.reduced>0&&legacyOrderCounts.landing>0&&legacyOrderCounts.departure>0&&legacyOrderCounts.ordinary>0);rt.dispose();assert.equal(uiDisposes,1);assert.equal(sourceLive,0);assert.equal(projectedLive,0);globalThis.performance=realPerformance;
console.log(JSON.stringify({catMode,catWriterMode,catLegacyOrderMode,legacyOrderCounts,catOnlyFrames,catSparseRows,catSampleRows,catStateRestores,catPaintFrames,catPetFrames,catFullIntents,catPartialIntents,catSourceMax,canonicalSourceOnly,canonicalCases,canonicalCleanupFaults,jointFaults,cleanSeen,dirtySeen,staticSeen,staticOnlySeen,sourceOnly:true,actualBrowser:false,fullWorldCommandsFakeGL:true,realDOM:false,releaseQualified:false,slots:53,immutableTextures:55,atlasPixels:17777160,strokeVboBytes:13312,registries,mounts,sourceCloses,projectedCloses,fetches,locks:locks.length,heldResumeFailure:true,oldAuthorityDeferred:true,typedOwnersRetained:true,mediaOwnersRetained:true,freshVerifiedMapIdentity:true,mismatchedRecoveryHeld:true,pendingRecoveryDrained:true,readinessEdgeTriggered:true,staleReadinessRejected:true,receiptEpochChecked:true,mailboxReceiptChecked:true,terminalOwnerRecoveryHeld:true,deferredUiServiceOnly:true,duplicateRawEventRejected:true}));
