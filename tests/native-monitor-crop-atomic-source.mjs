// Exact authored screen/typed cat source plus fake GPU transfer failures.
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
import {validateScopedCommands} from "../labs/world/gpu-scoped-command-pass.js";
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
import {createTypedLoungeGestureOwner} from "../labs/world/native-typed-lounge-gesture.js";
import {createPersistentScreenBatch,bindPersistentCRTSource} from "../labs/world/native-persistent-screen-batch.js";
import {createTypedGestureGpuOwner} from "../labs/world/native-typed-gesture-gpu-owner.js";
import {createSharedActorTransaction} from "../labs/world/native-shared-actor-transaction.js";
import {createNativeLoungeMediaProvider} from "../labs/world/native-lounge-media-provider.js";
import {createLoungeMediaControls} from "../src/player/interactions/lounge-media.js";
import {createLoungeCat,petGeometry} from "../labs/world/lounge-cat.js";
import {createMonitorNativeController} from "../labs/world/native-monitor-provider.js";
globalThis.Path2D=class{constructor(s){return createNativePath(s);}};const doc=new EventTarget();doc.hidden=false;globalThis.document=doc;globalThis.window={};
globalThis.localStorage={getItem:()=>"on",setItem(){}};
const assembly=extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:true}),map),map);
const textureSizes=Object.fromEntries(assembly.fixture.inputKeys.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture").map(k=>[k,NATIVE_ASSET_ALIASES[k].supplemental?glyphs[k].size:rows.get(NATIVE_ASSET_ALIASES[k].path).dimensions]));
const masks=Object.fromEntries(["mountain-screen","lounge-wii-console","media-console"].map(k=>[k,bytes(k+"Hit")]));
function immutable(x){if(x&&typeof x==="object"&&!Object.isFrozen(x)){for(const v of Object.values(x))immutable(v);Object.freeze(x);}return x;}
const ctx=new Proxy({}, {get:(o,k)=>k==="createLinearGradient"||k==="createRadialGradient"?()=>({addColorStop(){}}):()=>{},set:()=>true});
function fixture(mode="ok",failAt=0,power="on",timing="normal"){
 let t=1.2,rev=0,clock=0,error=0,lost=false,attempts=0,creates=0,deletes=0,checks=0,lossChecks=0,draws=0,screen,gesture;
 const typed=createTypedLoungeGestureOwner({map,textureSizes,capabilities:assembly.capabilities}),seat=createLoungeCat(map.boxes.cat);assert(seat.sit([412,406],0,0,false));assert.equal(seat.update(.9).kind,"petting");
 const stage=new EventTarget();stage.dataset={};stage.classList={contains:()=>false};const controls=createLoungeMediaControls({stage,lookup:()=>null,focusTarget:()=>({setAttribute(){}})});if(power==="off")controls.setLoungeTv(false);
 const media=createNativeLoungeMediaProvider({map,masks,stage,controls,lounge:{wiiState:x=>{assert.equal(x,t);return null;}},reduce:{matches:false},screenMode:"bounded-crt"}),source=bindPersistentCRTSource(media);
 const mon=createMonitorNativeController(map,{capabilities:MONITOR_RASTER_CAPABILITIES,textureSizes:{deskMonitors:[771,287]},raster:true});
 const snapshots=[],canvases=[],stores=new Map(),transfers=[],gl={NO_ERROR:0,MAX_TEXTURE_SIZE:1,TEXTURE0:2,TEXTURE_2D:3,RGBA8:4,RGBA:5,UNSIGNED_BYTE:6,UNPACK_PREMULTIPLY_ALPHA_WEBGL:7,UNPACK_FLIP_Y_WEBGL:8,TRIANGLES:9,UNPACK_ROW_LENGTH:20,UNPACK_SKIP_PIXELS:21,UNPACK_SKIP_ROWS:22,getParameter:k=>k===1?4096:(stores.get(k)??0),createVertexArray:()=>({}),getUniformLocation:(p,k)=>k,useProgram(){},uniform1i(){},uniform2i(){},uniform2f(){},uniform4fv(){},uniform1f(){},deleteVertexArray(){},deleteProgram(){},bindVertexArray(){},createTexture(){creates++;return{};},deleteTexture(){deletes++;},activeTexture(){},bindTexture(){},texImage2D(){},texStorage2D(){},texParameteri(){},pixelStorei(k,v){stores.set(k,v);},isContextLost(){lossChecks++;return lost;},getError(){checks++;const x=error;error=0;return x;},texSubImage2D(...args){attempts++;transfers.push({args:args.slice(0,-1),stores:[stores.get(20)??0,stores.get(21)??0,stores.get(22)??0]});snapshots.push({screen:screen.snapshot(),gesture:gesture.snapshot()});if(attempts===failAt){if(mode==="error")error=0x502;if(mode==="lost")lost=true;if(mode==="throw")throw Error("injected transfer");}},drawArrays(){draws++;}};
 assert.throws(()=>createTypedGestureGpuOwner(gl,Object.freeze({...typed.port}),{makeProgram:()=>({})}),/branded sealed source port/);assert.equal(creates,0);
 const makeCanvas=(w=1,h=1)=>{const c={width:w,height:h,getContext:()=>ctx};canvases.push(c);return c;},now=()=>{clock+=.01;return clock;};
 let gestureClock=0,paintFault=false;
 const gestureCtx=new Proxy({}, {get:(o,k)=>k==="reset"&&paintFault?()=>{throw Error("injected actual local source paint exception");}:ctx[k],set:()=>true});
 const gestureCanvas=(w=1,h=1)=>{const c={width:w,height:h,getContext:()=>gestureCtx};canvases.push(c);return c;};
 const gestureNow=()=>{if(timing==="invalid")return NaN;gestureClock+=timing==="slow"?3:.01;return gestureClock;};
 screen=createPersistentScreenBatch(gl,{width:771,height:287},source,{hidden:()=>doc.hidden,makeCanvas,makeProgram:()=>({}),now,cropOnly:true});
 gesture=createTypedGestureGpuOwner(gl,typed.port,{hidden:()=>doc.hidden,makeCanvas:gestureCanvas,makeProgram:()=>({}),now:gestureNow});
 const coordinator=createSharedActorTransaction(screen,gesture,{hidden:()=>doc.hidden,now});
 const projection=[1,1,0,0];
 function frame(){
  const p=structuredClone(seat.update(t)),hand=petGeometry(p,map.boxes.cat,false);assert(p.kind==="petting"&&hand.reach>0);
  const f=immutable({revision:rev++,t,reduced:false,unit:1,petPose:p,sipPose:null,deskPose:null,menuOpen:false,bagLayer:false,catLayer:true,band:"sofa",bagScale:[1,1],hand});
  const slots=typed.paint(f,["effect:cat","effect:coffee-table","effect:beanbag"]),sealed=typed.seal(immutable(structuredClone({...f,slots}))),c=sealed.slots["effect:cat"].commands.filter(x=>x.kind==="projected-authored-gesture");assert.equal(c.length,2);
  const clock=immutable({t,reduced:false,visible:true}),monitor=mon.update(clock).commands,crt=source.update(clock);return {monitor,crt,c};
 }
 const prepare=f=>coordinator.prepare(f.monitor,f.crt,f.c,projection);
 function close(){screen.dispose();gesture.dispose();source.dispose();typed.dispose();assert.equal(creates,deletes);assert(canvases.every(c=>c.width===1&&c.height===1));}
 return {screen,gesture,coordinator,source,typed,frame,prepare,projection,snapshots,close,advance:dt=>t+=dt,setFault:(m,n)=>{mode=m;failAt=n;},setPaintFault:()=>{paintFault=true;},get:()=>({attempts,creates,deletes,checks,lossChecks,draws,transfers,stores:[stores.get(20)??0,stores.get(21)??0,stores.get(22)??0]})};
}
// A real original monitor controller + typed lounge owner with injected GL errors
// at distinct crop writes. No accepted partial screen or typed metadata.
const cases=[];
for(const [mode,at] of [["error",2],["lost",3],["throw",2]]){
 const f=fixture(mode,at,"off"),q=f.frame();assert.throws(()=>f.prepare(q),/HOLD shared actor transaction/);
 const s=f.screen.snapshot(),g=f.gesture.snapshot(),a=f.coordinator.snapshot();
 assert.deepEqual([s.monitorUploads,s.monitorTransferCalls,s.monitorBytes,s.crtUploads,s.textureCount,s.monitorRevision,s.crtSerial,g.uploads,g.committedLanes,g.targetCount,a.frames,a.acceptedBytes],[0,0,0,0,0,null,null,0,0,0,0,0]);
 assert.deepEqual(f.get().stores,[0,0,0]);assert(f.snapshots.every(x=>x.screen.monitorUploads===0&&x.gesture.uploads===0));
 assert.throws(()=>f.screen.sampleMonitor(q.monitor[0],f.projection,900,760),/uncommitted/);assert.throws(()=>f.gesture.sample(q.c[0],900,760),/uncommitted/);
 cases.push({mode,at,attempts:f.get().attempts});f.close();
}
let f=fixture("ok",0,"off"),q=f.frame();assert(f.prepare(q));let s0=f.screen.snapshot(),g0=f.gesture.snapshot(),stats=f.coordinator.snapshot();
assert.deepEqual([s0.monitorUploads,s0.monitorTransferCalls,s0.monitorBytes,s0.crtUploads,s0.textureCount,g0.uploads],[1,3,87916,1,1,2]);
assert.equal(s0.cropOnly,true);assert.deepEqual(f.get().stores,[0,0,0]);
assert.deepEqual(f.get().transfers.slice(0,3).map(x=>x.args.slice(2,6)),[[50,46,79,91],[205,82,86,85],[373,67,85,88]]);
assert(f.prepare(q));assert.equal(f.screen.snapshot().monitorTransferCalls,3);
f.advance(.2);q=f.frame();assert(f.prepare(q));let s1=f.screen.snapshot();assert.deepEqual([s1.monitorUploads-s0.monitorUploads,s1.monitorTransferCalls-s0.monitorTransferCalls,s1.monitorBytes-s0.monitorBytes,s1.crtUploads-s0.crtUploads],[1,3,87916,0]);assert.deepEqual(f.get().stores,[0,0,0]);
const before=f.coordinator.snapshot();f.advance(.2);q=f.frame();f.setFault("error",f.get().attempts+2);assert.throws(()=>f.prepare(q),/HOLD shared actor transaction/);
let s2=f.screen.snapshot(),a=f.coordinator.snapshot();assert.deepEqual([s2.monitorUploads,s2.monitorTransferCalls,s2.monitorBytes,s2.crtUploads,s2.textureCount,a.acceptedBytes],[s1.monitorUploads,s1.monitorTransferCalls,s1.monitorBytes,s1.crtUploads,0,before.acceptedBytes]);assert.deepEqual(f.get().stores,[0,0,0]);
f.close();
f=fixture("ok",0,"off");q=f.frame();assert(f.prepare(q));const parked=f.screen.snapshot();doc.hidden=true;assert.equal(f.prepare(q),false);const hidden=f.screen.snapshot();assert.deepEqual([hidden.textureCount,hidden.monitorSourcePixels,hidden.crtSourcePixels],[0,0,0]);assert.equal(hidden.attempts,parked.attempts);doc.hidden=false;f.advance(.2);q=f.frame();assert(f.prepare(q));assert.deepEqual([f.screen.snapshot().monitorTransferCalls-parked.monitorTransferCalls,f.screen.snapshot().crtUploads-parked.crtUploads],[3,1]);f.close();
console.log(JSON.stringify({cropFaultCases:cases,defaultProductUnchanged:true,sourceOnly:true,atomicPartialWrites:true,hiddenPark:true,crtStaticNoRewrite:true,monitorBytesPerRevision:87916}));