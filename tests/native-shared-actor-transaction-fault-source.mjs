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
import {createSharedActorTransaction,createProvisionalActorSourceTransaction} from "../labs/world/native-shared-actor-transaction.js";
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
function fixture(mode="ok",failAt=0,power="on",provisional=false){
 let t=1.2,rev=0,clock=0,error=0,lost=false,attempts=0,creates=0,deletes=0,checks=0,lossChecks=0,draws=0,screen,gesture;
 const typed=createTypedLoungeGestureOwner({map,textureSizes,capabilities:assembly.capabilities}),seat=createLoungeCat(map.boxes.cat);assert(seat.sit([412,406],0,0,false));assert.equal(seat.update(.9).kind,"petting");
 const stage=new EventTarget();stage.dataset={};stage.classList={contains:()=>false};const controls=createLoungeMediaControls({stage,lookup:()=>null,focusTarget:()=>({setAttribute(){}})});if(power==="off")controls.setLoungeTv(false);
 const media=createNativeLoungeMediaProvider({map,masks,stage,controls,lounge:{wiiState:x=>{assert.equal(x,t);return null;}},reduce:{matches:false},screenMode:"bounded-crt"}),source=bindPersistentCRTSource(media);
 const mon=createMonitorNativeController(map,{capabilities:MONITOR_RASTER_CAPABILITIES,textureSizes:{deskMonitors:[771,287]},raster:true});
 const snapshots=[],canvases=[],gl={NO_ERROR:0,MAX_TEXTURE_SIZE:1,TEXTURE0:2,TEXTURE_2D:3,RGBA8:4,RGBA:5,UNSIGNED_BYTE:6,UNPACK_PREMULTIPLY_ALPHA_WEBGL:7,UNPACK_FLIP_Y_WEBGL:8,TRIANGLES:9,getParameter:()=>4096,createVertexArray:()=>({}),getUniformLocation:(p,k)=>k,useProgram(){},uniform1i(){},uniform2i(){},uniform2f(){},uniform4fv(){},uniform1f(){},deleteVertexArray(){},deleteProgram(){},bindVertexArray(){},createTexture(){creates++;return{};},deleteTexture(){deletes++;},activeTexture(){},bindTexture(){},texImage2D(){},texStorage2D(){},texParameteri(){},pixelStorei(){},isContextLost(){lossChecks++;return lost;},getError(){checks++;const x=error;error=0;return x;},texSubImage2D(){attempts++;snapshots.push({screen:screen.snapshot(),gesture:gesture.snapshot()});if(attempts===failAt){if(mode==="error")error=0x502;if(mode==="lost")lost=true;if(mode==="throw")throw Error("injected transfer");}},drawArrays(){draws++;if(draws===failAt){if(mode==="draw-error")error=0x502;if(mode==="draw-lost")lost=true;if(mode==="draw-throw")throw Error("injected draw");}}};
 assert.throws(()=>createTypedGestureGpuOwner(gl,Object.freeze({...typed.port}),{makeProgram:()=>({})}),/branded sealed source port/);assert.equal(creates,0);
 const makeCanvas=(w=1,h=1)=>{const c={width:w,height:h,getContext:()=>ctx};canvases.push(c);return c;},now=()=>{clock+=.01;return clock;};
 screen=createPersistentScreenBatch(gl,{width:771,height:287},source,{hidden:()=>doc.hidden,makeCanvas,makeProgram:()=>({}),now,provisionalSourceOnly:provisional});
 gesture=createTypedGestureGpuOwner(gl,typed.port,{hidden:()=>doc.hidden,makeCanvas,makeProgram:()=>({}),now,provisionalSourceOnly:provisional});
 const coordinator=provisional?createProvisionalActorSourceTransaction(screen,gesture,{hidden:()=>doc.hidden,now}):createSharedActorTransaction(screen,gesture,{hidden:()=>doc.hidden,now});
 const projection=[1,1,0,0];
 function frame(reduced=false){
  const p=structuredClone(seat.update(t)),hand=petGeometry(p,map.boxes.cat,false);assert(p.kind==="petting"&&hand.reach>0);
  const f=immutable({revision:rev++,t,reduced:false,unit:1,petPose:p,sipPose:null,deskPose:null,menuOpen:false,bagLayer:false,catLayer:true,band:"sofa",bagScale:[1,1],hand});
  const slots=typed.paint(f,["effect:cat","effect:coffee-table","effect:beanbag"]),sealed=typed.seal(immutable(structuredClone({...f,slots}))),c=sealed.slots["effect:cat"].commands.filter(x=>x.kind==="projected-authored-gesture");assert.equal(c.length,2);
  const clock=immutable({t,reduced,visible:true}),monitor=mon.update(clock).commands,crt=source.update(clock);return {monitor,crt,c};
 }
 const prepare=f=>coordinator.prepare(f.monitor,f.crt,f.c,projection);
 function close(){screen.dispose();gesture.dispose();source.dispose();typed.dispose();assert.equal(creates,deletes);assert(canvases.every(c=>c.width===1&&c.height===1));}
 return {screen,gesture,coordinator,source,typed,frame,prepare,projection,snapshots,close,advance:dt=>t+=dt,setFault:(m,n)=>{mode=m;failAt=n;},get:()=>({attempts,creates,deletes,checks,lossChecks,draws})};
}
const cases=[];
for(const [mode,at] of [["error",2],["error",3],["lost",3],["throw",3]]){
 const f=fixture(mode,at),q=f.frame();assert.throws(()=>f.prepare(q),/HOLD shared actor transaction/);const s=f.screen.snapshot(),g=f.gesture.snapshot(),a=f.coordinator.snapshot();
 assert.deepEqual([s.monitorUploads,s.crtUploads,s.monitorPaints,s.crtPaints,s.monitorRevision,s.crtSerial,s.textureCount,g.uploads,g.paints,g.committedLanes,g.targetCount,a.frames,a.dirtyBatches,a.acceptedBytes],[0,0,0,0,null,null,0,0,0,0,0,0,0,0]);
 assert(f.snapshots.every(x=>x.screen.monitorUploads===0&&x.screen.crtUploads===0&&x.screen.monitorRevision===null&&x.gesture.uploads===0&&x.gesture.committedLanes===0));
 assert.throws(()=>f.screen.sampleCRT(q.crt,900,760),/uncommitted/);assert.throws(()=>f.gesture.sample(q.c[0],900,760),/uncommitted/);
 cases.push({mode,at,attempts:f.get().attempts,guards:s.guards,lostChecks:s.lostChecks,diagnostic:a.lastFailure});f.close();
}
let f=fixture(),q=f.frame();assert(f.prepare(q));let s=f.screen.snapshot(),g=f.gesture.snapshot(),a=f.coordinator.snapshot();assert.deepEqual([s.monitorUploads,s.crtUploads,g.uploads,g.targetCount,s.guards,s.lostChecks,a.dirtyBatches,a.combinedBatches],[1,1,2,2,2,5,1,1]);
f.screen.sampleCRT(q.crt,900,760);for(const c of q.c)f.gesture.sample(c,900,760);assert.equal(f.get().draws,3);
assert(f.prepare(q));assert.equal(f.screen.snapshot().guards,2);assert.equal(f.gesture.snapshot().uploads,2);
const accepted=f.coordinator.snapshot(),s0=f.screen.snapshot(),g0=f.gesture.snapshot();f.advance(.2);q=f.frame();f.setFault("error",f.get().attempts+3);
assert.throws(()=>f.prepare(q),/HOLD shared actor transaction/);s=f.screen.snapshot();g=f.gesture.snapshot();a=f.coordinator.snapshot();assert.deepEqual([s.monitorUploads,s.crtUploads,g.uploads,a.acceptedBytes,a.dirtyBatches,s.textureCount,g.targetCount],[s0.monitorUploads,s0.crtUploads,g0.uploads,accepted.acceptedBytes,accepted.dirtyBatches,0,0]);f.close();
for(const kind of ["foreign","duplicate","cap"]){
 f=fixture();q=f.frame();if(kind==="foreign")q.c=[Object.freeze({...q.c[0]}),q.c[1]];if(kind==="duplicate")q.c=[q.c[0],q.c[0]];
 assert.throws(()=>kind==="cap"?f.coordinator.prepare(q.monitor,q.crt,q.c,[1.35,1.35,0,0]):f.prepare(q),/HOLD shared actor transaction/);
 assert.equal(f.get().attempts,0);assert.equal(f.get().checks,0);assert.equal(f.get().creates,0);f.close();
}
// With static off CRT, a monitor refresh restores CRT, and later original
// cat motion can write only gesture lanes. No per-actor query.
f=fixture("ok",0,"off");q=f.frame();assert(f.prepare(q));const before=f.screen.snapshot();f.advance(.017);q=f.frame();assert(f.prepare(q));assert(f.coordinator.snapshot().gestureOnlyBatches>=1,"gesture-only dirty frame");
f.advance(.08);q=f.frame();assert(f.prepare(q));s=f.screen.snapshot();assert.equal(s.crtPaints,before.crtPaints);assert(s.crtUploads>before.crtUploads);assert.equal(s.guards,2*f.coordinator.snapshot().dirtyBatches);assert.equal(s.lostChecks,5*f.coordinator.snapshot().dirtyBatches);
const frozen=f.coordinator.snapshot();f.screen.park();f.gesture.park();assert.equal(f.screen.snapshot().textureCount,0);assert.equal(f.gesture.snapshot().targetCount,0);f.close();
console.log(JSON.stringify({sourceOnly:true,fakeClock:true,physicalTiming:false,cases,oldRevisionFailureAtomic:true,foreignDuplicateOvercapBeforeWrites:true,unbrandedPortRejected:true,noPerActorGuard:true,frozenRestore:true,gestureOnly:true,proxy:frozen}));

// Actual screen and branded typed owners, simulated GL only. This source
// fixture has no canonical compiler/committed viewport generation authority.
const geom=immutable({projection:[1,1,0,0],width:1344,height:862});
const drawAll=(q,p)=>{q.monitor.forEach(c=>p.monitor(c));p.crt(q.crt);q.c.forEach(c=>p.gesture(c));return true;};
const exec=(f,q,fn=p=>drawAll(q,p),view=geom)=>f.coordinator.execute(q.monitor,q.crt,Object.freeze(q.c),view,fn);
const zeroAccepted=f=>{const s=f.screen.snapshot(),g=f.gesture.snapshot(),a=f.coordinator.snapshot();assert.deepEqual([s.monitorUploads,s.crtUploads,s.monitorRevision,s.crtSerial,s.textureCount,g.uploads,g.draws,g.committedLanes,g.targetCount,a.frames,a.acceptedBytes,a.draws],[0,0,null,null,0,0,0,0,0,0,0,0]);assert(a.terminal);};
for(const [mode,at] of [["error",2],["lost",3],["throw",3],["draw-error",5],["draw-lost",4],["draw-throw",3]]){
 f=fixture(mode,at,"on",true);q=f.frame();assert.throws(()=>exec(f,q),/HOLD provisional/);zeroAccepted(f);assert.throws(()=>exec(f,q),/terminal/);f.close();
}
for(const kind of ["foreignMonitor","foreignCRT","foreignGesture","duplicate","missing","restore","reentrant","stale","park","hidden","caught"]){
 f=fixture("ok",0,"on",true);q=f.frame();
 assert.throws(()=>exec(f,q,p=>{
  if(kind==="foreignMonitor")p.monitor(Object.freeze({...q.monitor[0]}));
  if(kind==="foreignCRT")p.crt(Object.freeze({...q.crt}));
  if(kind==="foreignGesture")p.gesture(Object.freeze({...q.c[0]}));
  if(kind==="duplicate"){p.monitor(q.monitor[0]);p.monitor(q.monitor[0]);}
  if(kind==="missing"){p.crt(q.crt);return true;}
  if(kind==="reentrant"){try{exec(f,q);}catch{}}
  if(kind==="caught"){try{p.crt(Object.freeze({...q.crt}));}catch{}}
  if(kind==="park"){f.coordinator.park();return true;}
  if(kind==="hidden"){doc.hidden=true;return true;}
  drawAll(q,p);
  if(kind==="stale"){f.advance(.2);f.frame();}
  return kind!=="restore";
 }),/HOLD provisional/);doc.hidden=false;zeroAccepted(f);f.close();
}
f=fixture("ok",0,"off",true);q=f.frame();let expired;
assert(exec(f,q,p=>{expired=p;assert.equal(f.screen.snapshot().monitorRevision,null);assert.equal(f.gesture.snapshot().committedLanes,0);assert.equal(f.gesture.snapshot().draws,0);return drawAll(q,p);}));
assert.throws(()=>expired.crt(q.crt),/expired/);
assert.deepEqual([f.screen.snapshot().guards,f.gesture.snapshot().draws,f.coordinator.snapshot().draws],[2,2,6]);
assert(exec(f,q));assert.deepEqual([f.screen.snapshot().guards,f.gesture.snapshot().uploads,f.coordinator.snapshot().cleanFrames],[2,2,1]);
f.advance(.017);q=f.frame();assert(exec(f,q));assert.equal(f.screen.snapshot().guards,4);
f.advance(.08);q=f.frame(true);assert.equal(q.monitor.length,0);assert(exec(f,q));assert.equal(f.screen.snapshot().monitorRevision,null);
const old=f.coordinator.snapshot();f.advance(.1);q=f.frame();f.setFault("draw-error",f.get().draws+2);assert.throws(()=>exec(f,q),/final guard/);assert.equal(f.coordinator.snapshot().frames,old.frames);assert.equal(f.coordinator.snapshot().draws,old.draws);assert.equal(f.coordinator.snapshot().acceptedBytes,old.acceptedBytes);assert.equal(f.screen.snapshot().textureCount,0);assert.equal(f.gesture.snapshot().targetCount,0);f.close();
console.log(JSON.stringify({provisionalSourceOnly:true,staticGenerationBound:false,actualOwners:true,dirtyFinalGuard:true,cleanLossOnly:true,expiredRejected:true,terminalFailure:true,noGLBrowserQualification:true}));
