// Optional responsive authority on exact combined53 authored providers.
// Mock DOM, GPU and transaction stage; actual typed/media controllers and packed backend.
import assert from "node:assert/strict";import fs from "node:fs";import crypto from "node:crypto";
import {createMultiRegionAssembly,MULTI_PROJECTED_CAT_CAPS} from "../labs/world/native-multi-region.js";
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
const expanded=(typed=false,observeFn=null)=>extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:typed,observe:observeFn}),map,{observe:observeFn}),map,{observe:observeFn});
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
const fakeCtx=new Proxy({}, {get:(o,k)=>k==="createLinearGradient"||k==="createRadialGradient"?()=>({addColorStop(){}}):()=>{},set:()=>true});
globalThis.OffscreenCanvas=class{constructor(w,h){this.width=w;this.height=h;}getContext(){return fakeCtx;}};
const realPerformance=globalThis.performance;let fakeNow=0;globalThis.performance={now:()=>{fakeNow+=.01;return fakeNow;}};
function fakeGL(){let n=10;const names=new Map(),o={NO_ERROR:0,isContextLost:()=>false,getError:()=>0,getParameter:()=>4096,getShaderParameter:()=>true,getProgramParameter:()=>true,getUniformLocation:(p,k)=>k,getAttribLocation:()=>0,createShader:()=>({}),createProgram:()=>({}),createVertexArray:()=>({}),createBuffer:()=>({}),createTexture:()=>({}),getExtension:()=>null};return new Proxy(o,{get(t,k){if(k in t)return t[k];if(typeof k==="string"&&/^[A-Z0-9_]+$/.test(k)){if(!names.has(k))names.set(k,++n);return names.get(k);}return ()=>{};}});}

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
const observed=new Map(),assembly=expanded(true,(id,s,c)=>observed.set(id,{...s,clock:c})),pending=new Map(),errors=[],events=[],models=[],mediaOwners=[],typedOwners=[],sourceRows=[];
let time=0,serial=0,registries=0,mounts=0,disposes=0,uiSuspended=false,committedBacking=null,onLost,lastMedia=null,lastTyped=null,sourceWrites=0,lastDraw=null;
const viewFor=unit=>({unit,skyScale:1,projection:[unit,unit,0,0],rects:[[0,0,1344,756]],width:1344,height:756});
let desired=viewFor(1.252900232);
function registry(){registries++;let backend,claimed=false;return {async load(){return {plan:{fullWorld:false},textureSizes,json:k=>k==="pondMap"?meta:k==="blossomMotion"?motion:map,bytes,glyphManifest:k=>glyphs,upload:factory=>backend=factory({images,sizes:textureSizes,hidden:()=>doc.hidden,retainTexture:k=>{assert.equal(k,"deskMonitors");assert(!claimed);claimed=true;return images[k];}})};},dispose(){backend?.dispose();}};}
const config={...assembly,doc,reduced:()=>false,registryFactory:registry,backendFactory({images,sizes,hidden,retainTexture,persistentScreenSource,typedGestureProvider,initialView,onLost:lost}){
 assert(persistentScreenSource?.owns);assert(typedGestureProvider?.owns&&!typedGestureProvider.seal);assert.equal(initialView.unit,desired.unit);mediaOwners.push(persistentScreenSource);typedOwners.push(typedGestureProvider);onLost=lost;
 const canvas=new EventTarget();canvas.width=1344;canvas.height=756;
 const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>({ok:true,renderer:"source fake GL",gl:fakeGL()}),hidden,retainTexture,persistentScreenSource,typedGestureProvider,maxCommands:assembly.maxCommands,maxPixels:20_000_000,denseImmutableAtlas:true,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,enableStencilScopes:true,batchedNativeStrokes:true,analyticSingleSpriteClips:true,nativeTargets:{[MONITOR_TARGET]:{width:514,height:191,stencil:false,raster:true}},shapeFactory:()=>({capabilities:[],dispose(){}})});
 assert(gpu.ok,gpu.reason);models.push(gpu);
 return {...gpu,capabilities:assembly.capabilities,draw(cmds,p,r){
  const f=observed.get("player-room").state,m=observed.get("lounge-media").state;
  const g=cmds.filter(c=>c.kind==="projected-authored-gesture"),crt=cmds.filter(c=>c.kind==="projected-authored-target");assert.deepEqual(crt.map(c=>c.key),["wii-crt"]);assert(persistentScreenSource.owns(crt[0]));assert(g.every(c=>typedGestureProvider.owns(c)&&c.revision===f.revision));assert.equal(f.revision,observed.get("lounge-media").clock.revision);
  if(lastTyped&&lastTyped.revision!==f.revision)assert(!typedGestureProvider.owns(lastTyped));if(lastMedia&&lastMedia!==crt[0])assert(!persistentScreenSource.owns(lastMedia));
  validateScopedCommands(cmds.filter(c=>c.kind!=="avatar-depth"),{allowTargetGroups:true,allowProjectedTargets:true,allowTypedGesture:true,allowShadowGroups:true});
  const sub=cmds.filter(c=>c.kind==="native-target-group"||c.kind==="projected-authored-target"||c.kind==="projected-authored-gesture");assert(gpu.draw(sub,p,r));const q=gpu.snapshot();
  assert.equal(q.uploads,55);assert.equal(q.allocatedPixels,17777160);assert.equal(q.pages,2);assert.equal(q.strokeBatch.bufferBytes,13312);assert(q.analyticSingleSpriteClip.enabled);assert.equal(q.persistentScreens.textureCount,1);assert(q.typedGestures.targetCount<=2);assert.equal(q.projectedTargets,undefined);
  lastMedia=crt[0];lastTyped=g[0]??lastTyped;lastDraw={revision:f.revision,wii:f.petPose?.wii?.phase??null,media:m.revision,gesture:g.map(c=>c.gesture)};events.push("draw");return true;
 }};
 },uiFactory(){mounts++;return {blocked:()=>false,state:()=>({owner:null,mailbox:{open:false,motionAt:null,openedAt:null}}),hitMailbox:()=>null,activateMailbox:()=>false,needsFrame:()=>false,flush(){assert(!uiSuspended);},notePointer(){},resize(){},afterSubmit(){},park(){},suspendView(){assert(!uiSuspended);uiSuspended=true;events.push("suspend");return true;},resumeView(){assert(uiSuspended);uiSuspended=false;events.push("resume");return true;},dispose(){disposes++;}};},
 readView:()=>{assert.fail("optional runtime must not use mutable readView");},projectPointer:(e,v)=>({point:[e.clientX,e.clientY],unit:v.unit}),request(fn){const id=++serial;pending.set(id,fn);return id;},cancel:id=>pending.delete(id),now:()=>time,wallNow:()=>1700000000000+time,debugTrace:true,debugInputQueue:true,onError:e=>errors.push(String(e)),
 viewAuthority:{measureDesiredView:()=>desired,viewKey:v=>String(v.unit),applyBacking(v){committedBacking=v;events.push("layout");return true;},guardFullDraw(){events.push("guard");return true;},createGeneration(ports){
  const planFor=v=>Object.freeze({view:v,viewKey:String(v.unit),mode:"projected"});
  return createStaticPlateViewTransaction({...ports,planFor,initialPlan:planFor(ports.initialView),prepare:async p=>({plan:p,writes:[{id:"mock-projected-source-row"}],dispose(){}}),validateStage:(s,p)=>s.plan===p,upload(r){sourceRows.push(r.id);sourceWrites++;return true;},guard:()=>true});
 }}};
const rt=createNativeWorldRuntime(config);
function tick(n=1){for(let i=0;i<n&&pending.size;i++){assert.equal(pending.size,1);time+=1000/60+.001;const [id,fn]=pending.entries().next().value;pending.delete(id);fn(time);assert.deepEqual(errors,[]);}}
const evt=(type,p)=>({type,clientX:p[0],clientY:p[1],isTrusted:true,isPrimary:type!=="click",button:0,pointerId:1,pointerType:"mouse",timeStamp:time});
const waitFor=async f=>{for(let i=0;i<100&&!f();i++)await new Promise(setImmediate);assert(f(),rt.snapshot().failure);};
const ready=rt.start();await waitFor(()=>rt.snapshot().status==="first-frame");tick();await ready;assert.equal(rt.snapshot().viewAuthority.mediaRecaptures,0);assert.equal(mounts,1);
for(const type of ["pointermove","pointerdown","pointerup","click"])assert(rt.handlePointer(evt(type,wii)));for(let i=0;i<120;i++)tick();
assert(lastDraw.wii);assert.equal(stored,"off");assert(lastDraw.gesture.includes("wii"));const initialOwners=[mediaOwners[0],typedOwners[0]],before=rt.snapshot();const mediaBefore=lastMedia;const typedBefore=lastTyped;
doc.set(true);assert.equal(rt.snapshot().viewAuthority.mediaInvalidated,true);assert.equal(pending.size,0);assert.equal(uiSuspended,true);assert(!initialOwners[0].owns(mediaBefore));
doc.set(false);assert(uiSuspended);await waitFor(()=>!uiSuspended);const warm=rt.snapshot();assert.equal(warm.revision,before.revision+1);assert.equal(warm.viewAuthority.mediaRecaptures,1);assert.equal(warm.submitted,before.submitted+1);assert.equal(sourceWrites,0);assert.equal(registries,1);assert.equal(mounts,1);assert.equal(models[0].snapshot().uploads,55);assert(!initialOwners[1].owns(typedBefore));assert.deepEqual(events.slice(-3),["draw","guard","resume"]);assert(lastDraw.wii);
desired=viewFor(1.1);rt.invalidateView();await waitFor(()=>!uiSuspended&&rt.snapshot().viewAuthority.committed.unit===1.1);const resize=rt.snapshot();assert.equal(resize.revision,warm.revision+1);assert.equal(resize.viewAuthority.mediaRecaptures,1);assert.equal(sourceWrites,1);assert.equal(committedBacking.unit,1.1);assert.equal(models[0].snapshot().uploads,55);assert.deepEqual(events.slice(-3),["draw","guard","resume"]);assert(lastDraw.wii);
onLost();assert.equal(rt.snapshot().status,"context-lost");assert(rt.restoreContext({type:"webglcontextrestored",isTrusted:true}));await waitFor(()=>rt.snapshot().status==="first-frame");assert(uiSuspended);tick();assert.equal(rt.snapshot().status,"ready");assert.equal(rt.snapshot().revision,resize.revision+1);assert.equal(rt.snapshot().viewAuthority.mediaRecaptures,2);assert.equal(registries,2);assert.equal(mounts,1);assert.equal(mediaOwners[1],initialOwners[0]);assert.equal(typedOwners[1],initialOwners[1]);assert.equal(models[1].snapshot().uploads,55);assert.equal(sourceWrites,1);assert.deepEqual(events.slice(-3),["draw","guard","resume"]);assert(lastDraw.wii);assert.equal(storageWrites.length,0);
rt.dispose();assert.equal(disposes,1);globalThis.performance=realPerformance;console.log(JSON.stringify({sourceOnly:true,actualBrowser:false,releaseQualified:false,slots:53,immutableTextures:55,atlasPixels:17777160,strokeVboBytes:13312,mediaWarmRecaptures:1,mediaRecoveryRecaptures:1,mockSourceWrites:sourceWrites,sourceRows}));
