// Held typed staged runtime source qualification. Real packed backend
// dispatches emitted screen/gesture substream through fake GL/Canvas only.
import assert from "node:assert/strict";import fs from "node:fs";import crypto from "node:crypto";
import {createMultiRegionAssembly,MULTI_PROJECTED_CAT_CAPS} from "../labs/world/native-multi-region.js";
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

for(const reduced of [false,true])for(const [origin,anchor] of [["cat-left",left],["cat-right",right],["sofa",sofa],["ordinary",[310,320]]]){
 const doc=new Doc();globalThis.document=doc;globalThis.window={};let stored="off",writes=[];globalThis.localStorage={getItem:()=>stored,setItem:(k,v)=>{assert.equal(k,"personalRealm.loungeTvPower");stored=v;writes.push(v);}};
 const observed=new Map(),assembly=expanded(true,(id,s,c)=>observed.set(id,{...s,clock:c}));const pending=new Map(),errors=[],bindings=[],screens=[],gpuModels=[];let sampled=new Set(),serial=0,time=0,registries=0,owner=null,motionAt=null,openedAt=null,uiArgs=null,mounts=0,onLost,previous=null,seenPhases=new Set(),screenPhases=new Set(),bands=new Set(),equivalent=0,wiiFrames=0,negatives=0,draws=0,catFrames=0,mugFrames=0,storedWii=false;
 const unit=reduced?.27:1.252900232,projection=[unit,unit,0,0],rects=[[0,0,1344,756]];
 function registry(){registries++;let backend;return {async load(){return {plan:{fullWorld:false},textureSizes,json:k=>k==="pondMap"?meta:k==="blossomMotion"?motion:map,bytes,glyphManifest:k=>glyphs,upload:factory=>backend=factory({images,sizes:textureSizes,hidden:()=>doc.hidden,retainTexture:k=>{assert.equal(k,"deskMonitors");return images[k];}})};},dispose(){backend?.dispose();}};}
 const rt=createNativeWorldRuntime({...assembly,doc,reduced:()=>reduced,registryFactory:registry,backendFactory({images,sizes,hidden,retainTexture,persistentScreenSource,typedGestureProvider,onLost:lost}){
   assert(typedGestureProvider?.owns&&!typedGestureProvider.seal);bindings.push(typedGestureProvider);screens.push(persistentScreenSource);onLost=lost;
   const rejected=createOrderedGpuBackend(null,{},textureSizes,{typedGestureProvider,preflight(){assert.fail("Missing persistent screen must HOLD before allocation");}});assert(!rejected.ok);const forged=createOrderedGpuBackend(null,{},textureSizes,{persistentScreenSource,typedGestureProvider:Object.freeze({...typedGestureProvider}),preflight(){assert.fail("Unbranded typed provider must HOLD before allocation");}});assert(!forged.ok);
   const canvas=new EventTarget();canvas.width=1344;canvas.height=756;
   const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>({ok:true,renderer:"source fake GL",gl:fakeGL()}),hidden,retainTexture,persistentScreenSource,typedGestureProvider,maxCommands:assembly.maxCommands,maxPixels:20_000_000,denseImmutableAtlas:true,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,enableStencilScopes:true,batchedNativeStrokes:true,nativeTargets:{[MONITOR_TARGET]:{width:514,height:191,stencil:false,raster:true}},shapeFactory:()=>({capabilities:[],dispose(){}})});
   assert(gpu.ok,gpu.reason);assert(gpu.capabilities.includes(TYPED_GESTURE_CAP));gpuModels.push(gpu);
   return {...gpu,capabilities:assembly.capabilities,draw(cmds,p,r){
    const f=immutable(observed.get("player-room").state),rows=observed.get("player-room").slots,media=observed.get("lounge-media").state;
    const g=cmds.filter(c=>c.kind==="projected-authored-gesture"),legacy=cmds.filter(c=>c.kind==="projected-authored-target");assert.deepEqual(legacy.map(c=>c.key),["wii-crt"]);assert(persistentScreenSource.owns(legacy[0]));assert(g.length<=2&&f.riders<=1);
    const planned=typedGestureProvider.plan(g,p);assert(planned.combinedPixels<=20000&&planned.combinedBytes<=80000);assert.equal(typedGestureProvider.snapshot().lanes,g.length);
    for(const c of g){assert(typedGestureProvider.owns(c));const fake=Object.freeze({...c});assert(!typedGestureProvider.owns(fake));assert.throws(()=>typedGestureProvider.resolve(fake),/foreign\/stale/);assert.throws(()=>typedGestureProvider.plan([c,c],p),/incomplete or duplicate/);negatives+=2;assert(c.revision===f.revision);}
    if(previous&&previous.revision!==f.revision){assert(!typedGestureProvider.owns(previous));negatives++;}previous=g[0]??previous;
    if(!f.petPose?.wii&&f.petPose?.seatKind!=="beanbag"&&!f.bagLayer&&!f.menuOpen){
      const old=(f.sipPose?oldMug:oldCat).paint(f,["effect:cat","effect:coffee-table","effect:beanbag"]);
      for(const k of Object.keys(old))assert.deepEqual(rows[k].commands.map(native),old[k].commands,"Old cat/mug source pass equivalence "+k);
      equivalent++;
    }
    if(f.petPose?.wii){
      const pose=f.petPose;seenPhases.add(pose.wii.phase);screenPhases.add(media.revision.split(":")[0]);assert.equal(f.riders,1);assert(!f.sipPose&&!f.catLayer&&!f.deskPose);assert.equal(media.power,"on");storedWii=true;
      const visible=pose.wii.phase==="approach"||pose.wii.phase==="insert"||pose.seated;
      assert.equal(g.length,visible?1:0);
      if(visible){const c=g[0];assert.equal(c.gesture,"wii");assert.equal(c.part,"props");assert.equal(c.lane,0);const band=pose.seated?"beanbag":f.band;assert.equal(c.painterBand,band);bands.add(band);
       const idx=cmds.indexOf(c),body=cmds[idx-1];assert.equal(body.key,"playerCompact");const bodyRef=createSpriteRecorder(tokens);bodyRef.translate(...pose.point);bodyRef.scale(...pose.scale);bodyRef.translate(-pose.point[0],-pose.point[1]);drawHeading(bodyRef,seated,pose.point,pose.heading,f.t,!f.reduced);assert.deepEqual(body,bodyRef.finish()[0]);
       const source=createNativeVectorRecorder();source.save();source.translate(...pose.point);source.scale(...pose.scale);source.translate(-pose.point[0],-pose.point[1]);paintWiiProps(source,pose,f.t,f.reduced,createNativePath);source.restore();const actual=createNativeVectorRecorder();typedGestureProvider.paintAdmitted(actual,c);assert.deepEqual(actual.finish(),source.finish());wiiFrames++;
      }
    }
    validateScopedCommands(cmds.filter(c=>c.kind!=="avatar-depth"),{allowTargetGroups:true,allowProjectedTargets:true,allowTypedGesture:true,allowShadowGroups:true});
    const phase=[origin,reduced,f.petPose?.wii?.phase??f.petPose?.kind??(f.sipPose?"mug":"idle"),observed.get("library")?.state.journalActive===true,cmds.some(c=>c.kind==="avatar-depth")].join(":");if(!sampled.has(phase)){sampled.add(phase);compareStrokeOnTypedFrame(cmds,p,r[0],phase);}
    const subset=cmds.filter(c=>c.kind==="native-target-group"||c.kind==="projected-authored-target"||c.kind==="projected-authored-gesture");assert(gpu.draw(subset,p,r));const q=gpu.snapshot();assert.equal(q.persistentScreens.textureCount,1);assert.equal(q.persistentScreens.allocatedPixels,98174);assert(q.typedGestures.targetCount<=2);assert.equal(q.projectedTargets,undefined);assert.equal(q.strokeBatch.bufferBytes,13312);assert(q.strokeBatch.enabled);assert.equal(q.persistentScreens.guards,2*q.sharedActorTransaction.dirtyBatches);assert.equal(q.persistentScreens.lostChecks,5*q.sharedActorTransaction.dirtyBatches);assert(q.sharedActorTransaction.maxProjectedPixels<=20000&&q.sharedActorTransaction.maxProjectedBytes<=80000);
    for(const c of g)if(c.gesture==="cat")catFrames++;else if(c.gesture==="mug")mugFrames++;
    draws++;return true;}};
 },
 uiFactory(a){mounts++;uiArgs=a;const port=a.pointer.uiPort;return {blocked:()=>!!owner,state:()=>({owner,mailbox:{open:owner==="mailbox",motionAt,openedAt}}),hitMailbox:(p,u)=>!owner&&hitMailbox(p,u),activateMailbox(p,u,timestamp){if(owner||!hitMailbox(p,u))return false;assert(port.release("mailbox",a.context()));owner="mailbox";motionAt=openedAt=a.context().clock.t;a.stateChanged();return true;},needsFrame:()=>false,flush(){},notePointer(){},resize(){},afterSubmit(){},park(){},dispose(){}};},
 readView:()=>({unit,skyScale:1,projection,rects}),projectPointer:e=>({point:[e.clientX,e.clientY],unit}),request(fn){const id=++serial;pending.set(id,fn);return id;},cancel:id=>pending.delete(id),now:()=>time,wallNow:()=>1700000000000+time,debugTrace:true,debugInputQueue:true,onError:e=>errors.push(String(e))});
 function tick(n=1){for(let i=0;i<n&&pending.size;i++){assert.equal(pending.size,1);time+=1000/60+.001;const [id,fn]=pending.entries().next().value;pending.delete(id);fn(time);assert.deepEqual(errors,[]);}}
 const evt=(type,p)=>({type,clientX:p[0],clientY:p[1],isTrusted:true,isPrimary:type!=="click",button:0,pointerId:1,pointerType:"mouse",timeStamp:time});
 function click(p){for(const type of ["pointermove","pointerdown","pointerup","click"])assert(rt.handlePointer(evt(type,p)));for(let i=0;i<3&&rt.snapshot().queuedInput;i++)tick();assert.equal(rt.snapshot().queuedInput,0);}
 const media=()=>observed.get("lounge-media").state,player=()=>observed.get("player-room").state;
 const ready=rt.start();for(let i=0;i<100&&rt.snapshot().status!=="first-frame"&&rt.snapshot().status!=="failed";i++)await new Promise(r=>setImmediate(r));assert.equal(rt.snapshot().status,"first-frame",rt.snapshot().failure);tick();await ready;assert.equal(media().power,"off");
 if(origin==="ordinary"){if(!reduced){click([590.5,292.5]);assert(observed.get("library").state.journalActive);}assert(rt.handlePointer(evt("pointermove",anchor)));tick();}else{click(anchor);tick(reduced?3:85);assert(player().petPose,"Original starting seat missing "+origin);}
 const before=rt.snapshot().hitActions;assert.equal(rt.handlePointer({...evt("click",wii),isTrusted:false}),false);click(wii);assert.equal(rt.snapshot().hitActions,before+1,"Exact Wii console trusted route not admitted "+origin+" "+reduced);assert.equal(player().wiiWake,1);assert.equal(stored,"off");assert.deepEqual(writes,[]);assert.equal(media().power,"on");
 tick(reduced?4:160);assert(seenPhases.has("bowling"),"Original Wii bowling phase missing");if(!reduced)assert(seenPhases.has("approach")&&seenPhases.has("insert")&&screenPhases.has("boot"));assert(screenPhases.has("bowling"));assert(storedWii&&wiiFrames>0);
 // Warm park/recovery preserve sealed owner, revision and power; no second wake.
 const old=bindings[0],source=media().sourceTime,wake=player().wiiWake;doc.set(true);assert.equal(pending.size,0);doc.set(false);assert.equal(media().sourceTime,source);tick();assert.equal(player().wiiWake,wake);
 onLost();assert.equal(rt.snapshot().status,"context-lost");assert(rt.restoreContext({type:"webglcontextrestored",isTrusted:true}));for(let i=0;i<100&&rt.snapshot().status!=="first-frame";i++)await new Promise(r=>setImmediate(r));assert.equal(rt.snapshot().status,"first-frame",rt.snapshot().failure);assert.equal(bindings[1],old);assert.equal(screens[1],screens[0]);tick();assert.equal(mounts,1);assert.equal(registries,2);assert.deepEqual(writes,[]);
 click(mail);tick(5);assert.equal(owner,"mailbox");assert.equal(rt.handlePointer(evt("pointerdown",wii)),false);assert(uiArgs.pointer.uiPort.close("mailbox",uiArgs.context()));owner=null;uiArgs.stateChanged();tick(45);assert.equal(player().wii,null);assert.equal(media().power,"on");assert(media().revision.startsWith("fire:"));assert.equal(player().wiiWake,1);
 if(origin==="ordinary"){
   const m=projectedMugTargets(map,{textureSizes,bytes})["mug-left"];click(m);tick(reduced?3:50);assert(equivalent>0);if(!reduced)assert(mugFrames>0,"original active mug lane was not exercised");
 }
 click(tv);assert.equal(media().power,"off");assert.deepEqual(writes,["off"]);
 if(!reduced&&(origin==="cat-left"||origin==="cat-right"))assert(catFrames>0,"original active cat lanes not exercised");const metrics=gpuModels.map(g=>g.snapshot());assert(metrics.at(-1).sharedActorTransaction.combinedBatches>0||reduced);assert.equal(doc.listeners.size,2);rt.dispose();assert.equal(doc.listeners.size,0);assert(old.snapshot().closed);assert(equivalent>0);
 reports.push({origin,anchor,reduced,draws,equivalent,wiiFrames,catFrames,mugFrames,transaction:metrics.at(-1).sharedActorTransaction,typed:metrics.at(-1).typedGestures,bands:[...bands],phases:[...seenPhases],screenPhases:[...screenPhases],negatives,ownedAcrossRecovery:true,writes});
}
assert(batchWitness.samples>20&&batchWitness.groups>0&&batchWitness.batchedGroups>0&&batchWitness.newCalls<batchWitness.oldCalls,"Combined exact ordered stroke source reduces calls");
console.log(JSON.stringify({batchWitness,sourceOnly:true,softwareRaster:false,scope:53,atlasPixels:17777160,strokeBufferBytes:13312}));
globalThis.performance=realPerformance;
console.log(JSON.stringify({sourceOnly:true,typedBackendSelected:true,fakeClock:true,oneOwner:true,oneSharedClock:true,typedPhysicalLanes:2,legacyCatalogEntries:0,actualVisualQualified:false,physicalTiming:false,reports}));
