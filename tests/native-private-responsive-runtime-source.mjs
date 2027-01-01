// Optional responsive authority on exact combined53 authored providers.
// Mock DOM, GPU and transaction stage; actual typed/media controllers and packed backend.
import assert from "node:assert/strict";import fs from "node:fs";import crypto from "node:crypto";
import {createMultiRegionAssembly,MULTI_PROJECTED_CAT_CAPS} from "../labs/world/native-multi-region.js";
import {createPrivateResponsiveViewAuthority} from "../labs/world/native-private-responsive-view-adapter.js";
import {createNativeAssetRegistry} from "../labs/world/native-asset-registry.js";
import {createLibraryShapeGpuProgram} from "../labs/world/gpu-library-provider.js";
import {measurePrivateBootView} from "../labs/world/native-static-projected-boot.js";
import {createStaticPlateViewTransaction} from "../labs/world/native-static-projected-plates.js";
import {createNativeWorldRuntime,validateNativeWorldAssembly} from "../labs/world/native-world-runtime.js";
import {createNativeScenePlan} from "../labs/world/native-scene-order.js";
import {NATIVE_ASSET_ALIASES} from "../labs/world/native-asset-contract.js";
import {createNativeMailboxHit,MAIL_MASKS} from "../labs/world/native-mailbox-provider.js";
import {spriteHit} from "../labs/world/sprite-hit.js";
import {monitorHit,monitorBox} from "../labs/world/monitor-motion.js";
import {MONITOR_RASTER_CAPABILITIES,MONITOR_SLOT,MONITOR_TARGET,MONITOR_SIZE} from "../labs/world/native-monitor-provider.js";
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
import {createOrderedGpuBackend,FROG_STATIC_INVENTORY_CAP} from "../labs/world/gpu-packed-backend.js";
import {FROG_SOURCE_CAP} from "../labs/world/native-frog-source.js";
const frogDiagnostic=process.env.NATIVE_TEST_FROG_DIAGNOSTIC==="1",frogInventory=frogDiagnostic||process.env.NATIVE_TEST_FROG_STATIC_INVENTORY==="1";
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
const expanded=(typed=false,observeFn=null,frog=false)=>extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:typed,observe:observeFn}),map,{observe:observeFn,includeFrogSource:frog}),map,{observe:observeFn});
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
if(frogInventory){
 const bad={frogRock:[40,36],frogPerched:[40,36]},fail=()=>assert.fail("unsupported inventory must reject before driver preflight");
 assert.equal(createOrderedGpuBackend({}, {}, bad,{preflight:fail}).ok,false);
 assert.equal(createOrderedGpuBackend({}, {}, bad,{frogStaticInventorySourceOnly:true,preflight:fail}).ok,false);
 assert.equal(createOrderedGpuBackend({}, {}, {},{frogStaticInventorySourceOnly:"yes",preflight:fail}).ok,false);
}
const reports=[];
const images=Object.fromEntries(Object.entries(textureSizes).map(([k,[width,height]])=>[k,{width,height}]));
let sourceLive=0,projectedLive=0,sourceCloses=0,projectedCloses=0;const manifestRaw=fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json"),dimensions=new Map(manifest.files.filter(r=>r.dimensions).map(r=>[r.sha256,r.dimensions]));for(const r of Object.values(glyphs))dimensions.set(r.sha256,r.size);
function fakeBitmap(w,h,projected){let closed=false;if(projected)projectedLive++;else sourceLive++;return {width:w,height:h,close(){assert(!closed);closed=true;if(projected){projectedLive--;projectedCloses++;}else{sourceLive--;sourceCloses++;}},closed:()=>closed};}
globalThis.createImageBitmap=async blob=>{const dim=dimensions.get(hash(Buffer.from(await blob.arrayBuffer())));assert(dim);return fakeBitmap(...dim,false);};
const fakeCtx=new Proxy({}, {get:(o,k)=>k==="createLinearGradient"||k==="createRadialGradient"?()=>({addColorStop(){}}):()=>{},set:()=>true});
globalThis.OffscreenCanvas=class{constructor(w,h){this.width=w;this.height=h;}getContext(){return fakeCtx;}transferToImageBitmap(){return fakeBitmap(this.width,this.height,true);}};
const realPerformance=globalThis.performance;let fakeNow=0;globalThis.performance={now:()=>{fakeNow+=.01;return fakeNow;}};
function fakeGL(){let n=10;const names=new Map(),o={NO_ERROR:0,isContextLost:()=>false,getError:()=>0,getParameter:()=>4096,getShaderParameter:()=>true,getProgramParameter:()=>true,getUniformLocation:(p,k)=>k,getAttribLocation:()=>0,createShader:()=>({}),createProgram:()=>({}),createVertexArray:()=>({}),createBuffer:()=>({}),createTexture:()=>({}),createFramebuffer:()=>({}),createRenderbuffer:()=>({}),checkFramebufferStatus:()=>proxy.FRAMEBUFFER_COMPLETE,getExtension:()=>null};const proxy=new Proxy(o,{get(t,k){if(k in t)return t[k];if(typeof k==="string"&&/^[A-Z0-9_]+$/.test(k)){if(!names.has(k))names.set(k,++n);return names.get(k);}return ()=>{};}});return proxy;}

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
const observed=new Map(),normalAssembly=expanded(true,(id,s,c)=>observed.set(id,{...s,clock:c}),frogDiagnostic),assembly=frogInventory?{...normalAssembly,fixture:frogDiagnostic?normalAssembly.fixture:{...normalAssembly.fixture,inputKeys:[...normalAssembly.fixture.inputKeys,"frogRock","frogPerched"]},capabilities:[...normalAssembly.capabilities,FROG_STATIC_INVENTORY_CAP]}:normalAssembly,pending=new Map(),errors=[],events=[],models=[],mediaOwners=[],typedOwners=[],registryHandles=[],locks=[],backendMaps=[];
let frogBootRows=0;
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
const rt=createNativeWorldRuntime({...assembly,frogDiagnosticSource:frogDiagnostic,...(frogDiagnostic?{maxQueuedInputs:8}:{}),doc,reduced:()=>false,registryFactory,viewAuthority,
 backendFactory({images,sizes,map:exactMap,assets,hidden,retainTexture,persistentScreenSource,typedGestureProvider,initialView,verifiedProjectionBorrow,onLost:lost}){
  assert.equal(canvas.width,initialView.width);assert.equal(canvas.height,initialView.height);assert(persistentScreenSource?.owns);assert(typedGestureProvider?.owns&&!typedGestureProvider.seal);mediaOwners.push(persistentScreenSource);typedOwners.push(typedGestureProvider);backendMaps.push(exactMap);onLost=lost;
  const gl=fakeGL(),frogImages=frogInventory?[images.frogRock,images.frogPerched]:[],frogWrites=[];let rejectedFrog=false;if(frogInventory){assert.equal(Object.keys(sizes).length,57);assert(frogImages.every(im=>im?.width===40&&im?.height===36));gl.texSubImage2D=(...args)=>{const at=frogImages.indexOf(args.at(-1));if(at>=0)frogWrites.push({at,x:args[2],y:args[3]});};}const gpu=createOrderedGpuBackend(canvas,images,sizes,{frogStaticInventorySourceOnly:frogInventory,preflight:()=>({ok:true,renderer:"source full fake GL",gl}),hidden,retainTexture,persistentScreenSource,typedGestureProvider,onLost:lost,maxCommands:assembly.maxCommands-(frogDiagnostic?81:0),maxPixels:20_000_000,denseImmutableAtlas:true,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,enableStencilScopes:true,enableNativeSpriteShadows:true,depthData:prepareDepthOcclusion(exactMap.depthOcclusion,assets.bytes("depthBytes")),maxMeshVertices:2048,boundedLibraryStencilMarks:true,batchedNativeStrokes:true,analyticSingleSpriteClips:true,nativeTargets:{[MONITOR_TARGET]:{width:514,height:191,stencil:false,raster:true}},shapeFactory:createLibraryShapeGpuProgram,
  privateResponsiveProjection:{token:verifiedProjectionBorrow,map:exactMap,measurement:initialView.authority,manifestBytes:manifestRaw,fetchBytes:async p=>{assert(!p.includes("frog-"));fetches++;const row=rows.get(p);assert(row,p);if(deferFetch&&!releaseFetch){await new Promise(r=>{releaseFetch=r;});}return fs.readFileSync(row.source);}}});
  assert(gpu.ok,gpu.reason);assert(assembly.capabilities.every(c=>gpu.capabilities.includes(c)||frogDiagnostic&&c===FROG_SOURCE_CAP));assert.equal(gpu.capabilities.includes(FROG_STATIC_INVENTORY_CAP),frogInventory);assert(!gpu.capabilities.includes("native-frog-source-compose-only"));if(frogInventory){assert.deepEqual(frogWrites.sort((a,b)=>a.at-b.at),[{at:0,x:1802,y:2802},{at:1,x:1846,y:2802}]);frogBootRows+=2;}models.push(gpu);
  return {...gpu,draw(cmds,p,r){
   assert.equal(doc.hidden,false);const f=observed.get("player-room").state,me=observed.get("lounge-media").state;
   const gs=cmds.filter(c=>c.kind==="projected-authored-gesture"),crt=cmds.filter(c=>c.kind==="projected-authored-target");assert.deepEqual(crt.map(c=>c.key),["wii-crt"]);assert(persistentScreenSource.owns(crt[0]));assert(gs.every(c=>typedGestureProvider.owns(c)&&c.revision===f.revision));assert.equal(f.revision,observed.get("lounge-media").clock.revision);
   if(lastTyped&&lastTyped.revision!==f.revision)assert(!typedGestureProvider.owns(lastTyped));if(lastMedia&&lastMedia!==crt[0])assert(!persistentScreenSource.owns(lastMedia));
   assert(gpu.draw(cmds,p,r));const q=gpu.snapshot();assert.equal(q.uploads,frogInventory?57:55);if(frogInventory){assert.equal(frogWrites.length,2);assert(frogImages.every(im=>im.closed()));assert(!JSON.stringify(cmds).includes("frogRock")&&!JSON.stringify(cmds).includes("frogPerched"));assert(gpu.privateResponsiveLiveGuard(q.privateResponsiveAtlas.activeKey,canvas.width,canvas.height));if(!rejectedFrog){rejectedFrog=true;assert.throws(()=>gpu.draw([...cmds,{kind:"sprite",key:"frogRock"}],p,r),/static frog inventory must not be drawn/);assert.throws(()=>gpu.draw([...cmds,{kind:"avatar-depth",commands:[{key:"frogPerched"}]}],p,r),/static frog inventory must not be drawn/);assert.equal(gpu.snapshot().frames,q.frames);assert.equal(frogWrites.length,2);assert(gpu.privateResponsiveLiveGuard(q.privateResponsiveAtlas.activeKey,canvas.width,canvas.height));}}assert.equal(q.allocatedPixels,17777160);assert.equal(q.pages,2);assert.equal(q.strokeBatch.bufferBytes,13312);assert(q.analyticSingleSpriteClip.enabled);assert.equal(q.persistentScreens.textureCount,1);assert(q.typedGestures.targetCount<=2);assert.equal(q.projectedTargets,undefined);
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
if(frogDiagnostic){
 const proof=rt.consumeFrogDiagnostic();assert(proof&&proof.state==="perched"&&proof.sourceOnly&&!proof.renderedFrog);assert.equal(proof.ingressBoundary,rt.snapshot().viewAuthority.ingressBoundary);assert.equal(rt.consumeFrogDiagnostic(),null);
 for(let i=0;i<8;i++)assert(scene(fresh("pointerdown",[435,594])));assert.equal(scene(fresh("pointerdown",[435,594])),false);assert.equal(rt.snapshot().queuedInput,0);assert.equal(rt.consumeFrogDiagnostic(),null);tick();
 for(const type of ["pointermove","pointerdown","pointerup","click"])assert(scene(fresh(type,[435,594])));assert.equal(rt.consumeFrogDiagnostic(),null);tick();const airborne=rt.consumeFrogDiagnostic();assert(airborne&&airborne.state==="jumping"&&airborne.frogRows[1]>0&&airborne.frogRows[2]===0&&airborne.rasterPixels>0&&airborne.combinedPixels<=20000&&airborne.rasterBorrowHeld);
 let splash=null,water=null;for(let i=0;i<90&&!water;i++){tick();const q=rt.consumeFrogDiagnostic();if(!q)continue;if(q.phase!==null&&q.phase>=.7){assert.equal(q.frogRows[1],0);assert(q.rasterPixels<=1458&&q.combinedPixels<=20000);splash=q;}if(q.state==="water"&&q.phase===null)water=q;}
 assert(splash&&water&&water.frogRows[2]===0&&water.rasterPixels===0&&water.combinedPixels===null);
}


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
const registryBeforeTerminal=registries;deferOwner=true;raw={w:390,h:844,dpr:2};rt.invalidateView();await waitFor(()=>rt.snapshot().viewAuthority.deferred);const hiddenTicket=readinessTickets.at(-1);doc.set(true);await waitFor(()=>rt.snapshot().status==="renderer-held");assert.equal(hiddenTicket.notifyReady(),false);assert.match(rt.snapshot().failure,/quiesce/);assert(terminalOwner&&uiSuspended);doc.set(false);assert.equal(hiddenTicket.notifyReady(),false);assert.equal(rt.restoreContext({type:"webglcontextrestored",isTrusted:true}),false);await new Promise(setImmediate);assert.equal(registries,registryBeforeTerminal);assert.equal(uiDisposes,0);assert.equal(draft,"unsaved");assert.equal(scene(fresh("pointerdown")),false);
if(frogInventory)assert.equal(frogBootRows,models.length*2);rt.dispose();assert.equal(uiDisposes,1);assert.equal(sourceLive,0);assert.equal(projectedLive,0);globalThis.performance=realPerformance;
console.log(JSON.stringify({sourceOnly:true,actualBrowser:false,fullWorldCommandsFakeGL:true,realDOM:false,releaseQualified:false,slots:53,immutableTextures:frogInventory?57:55,frogDiagnostic,frogBootRows,atlasPixels:17777160,strokeVboBytes:13312,registries,mounts,sourceCloses,projectedCloses,fetches,locks:locks.length,heldResumeFailure:true,oldAuthorityDeferred:true,typedOwnersRetained:true,mediaOwnersRetained:true,freshVerifiedMapIdentity:true,mismatchedRecoveryHeld:true,pendingRecoveryDrained:true,readinessEdgeTriggered:true,staleReadinessRejected:true,receiptEpochChecked:true,mailboxReceiptChecked:true,terminalOwnerRecoveryHeld:true,deferredUiServiceOnly:true,duplicateRawEventRejected:true}));
