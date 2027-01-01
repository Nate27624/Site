// Source-only actual runtime selection, exact source commands and real packed
// backend screen/gesture dispatch with a fake GL/Canvas/API. Non-screen
// world draws are deliberately not simulated; no browser/visual/timing claim.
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
const expanded=(includePersistentScreens=false)=>extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens,observe}),map,{observe}),map,{observe});
const assembly=expanded(true),prior=expanded(false),validation=validateNativeWorldAssembly(assembly);
assert.equal(assembly.fixture.slotKeys.length,53);assert.equal(assembly.fixture.excludedSlotKeys.length,7);assert.equal(assembly.maxCommands,1504);
assert.deepEqual(assembly.fixture.slotKeys.filter(k=>k!=="effect:mountain-screen"),prior.fixture.slotKeys);assert.deepEqual(assembly.fixture.inputKeys.filter(k=>!["mountain-screenHit","media-consoleHit"].includes(k)),prior.fixture.inputKeys);
assert.equal(assembly.owners["lounge-media"]!=null,true);assert.deepEqual(validation.routes.filter(k=>k!=="media"),validateNativeWorldAssembly(prior).routes);assert.equal(validation.routes.indexOf("media"),validation.routes.indexOf("desk")+1);assert.equal(prior.persistentScreenRaster,undefined);
assert.throws(()=>createMultiRegionAssembly(map,{includePersistentScreens:true}),/Persistent screens require/);assert.throws(()=>validateNativeWorldAssembly({...prior,persistentScreenRaster:true}),/Persistent screen requires/);
const textureSizes=Object.fromEntries(assembly.fixture.inputKeys.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture").map(k=>[k,NATIVE_ASSET_ALIASES[k].supplemental?glyphs[k].size:rows.get(NATIVE_ASSET_ALIASES[k].path).dimensions]));
assert.equal(Object.keys(textureSizes).length,55);assert.equal(planDenseImmutableTexturePages(textureSizes,{includeBlossom:true,includeMonitor:true}).pixels,17777160);
const hitMailbox=createNativeMailboxHit(map,Object.fromEntries(Object.keys(MAIL_MASKS).map(k=>[k,bytes(k+"Hit")])));
class Doc extends EventTarget{hidden=false;listeners=new Set();set(v){this.hidden=v;this.dispatchEvent(new Event("visibilitychange"));}addEventListener(k,v){if(k==="visibilitychange")this.listeners.add(v);super.addEventListener(k,v);}removeEventListener(k,v){if(k==="visibilitychange")this.listeners.delete(v);super.removeEventListener(k,v);}}
const doc=new Doc();globalThis.document=doc;globalThis.window={};globalThis.Path2D=class{constructor(s){return createNativePath(s);}};
let stored="off",writes=[];globalThis.localStorage={getItem:()=>stored,setItem:(k,v)=>{assert.equal(k,"personalRealm.loungeTvPower");stored=v;writes.push(v);}};
const pending=new Map(),draws=[],errors=[],backends=[],bindings=[];let still=false,serial=0,time=0,mounts=0,registries=0,bitmapClaims=0,owner=null,motionAt=null,openedAt=null,uiArgs=null,disposed=0,failUpload=false;
const ctx=new Proxy({}, {get:(o,k)=>k==="createLinearGradient"||k==="createRadialGradient"?()=>({addColorStop(){}}):()=>{},set:()=>true});
globalThis.OffscreenCanvas=class{constructor(w,h){this.width=w;this.height=h;}getContext(){return ctx;}};
function fakeGL(){
 let serial=10,error=0,attempts=0;const names=new Map();const methods={NO_ERROR:0,isContextLost:()=>false,getError(){const e=error;error=0;return e},getParameter:()=>4096,getShaderParameter:()=>true,getProgramParameter:()=>true,getUniformLocation:(p,k)=>k,getAttribLocation:()=>0,createShader:()=>({}),createProgram:()=>({}),createVertexArray:()=>({}),createBuffer:()=>({}),createTexture:()=>({}),texSubImage2D(target,level,x,y,format,type,canvas){if(canvas instanceof OffscreenCanvas){attempts++;if(failUpload&&x===133)error=0x502;}},getExtension:()=>null};
 return new Proxy(methods,{get(o,k){if(k in o)return o[k];if(typeof k==="string"&&/^[A-Z0-9_]+$/.test(k)){if(!names.has(k))names.set(k,++serial);return names.get(k);}return ()=>{};}});
}
const images=Object.fromEntries(Object.entries(textureSizes).map(([k,[width,height]])=>[k,{width,height}]));
function makeRegistry(){registries++;let backend=null,claimed=false;const assets={plan:{fullWorld:false},textureSizes,json:k=>k==="pondMap"?meta:k==="blossomMotion"?motion:map,bytes,glyphManifest:k=>glyphs,upload:factory=>{backend=factory({images,sizes:textureSizes,hidden:()=>doc.hidden,retainTexture(key){assert.equal(key,"deskMonitors");assert(!claimed);claimed=true;bitmapClaims++;return images[key];}});return backend;}};return {async load(){return assets;},dispose(){disposed++;backend?.dispose();}};}
const projection=[.6535714285714286,.6535714285714286,10.8,132.95],rects=[[0,0,900,760]];
let onLost;
const rt=createNativeWorldRuntime({...assembly,doc,reduced:()=>still,registryFactory:makeRegistry,backendFactory({images,sizes,hidden,retainTexture,persistentScreenSource,onLost:lost}){
 assert(persistentScreenSource?.owns);bindings.push(persistentScreenSource);onLost=lost;
 const canvas=new EventTarget();canvas.width=900;canvas.height=760;
 const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>({ok:true,renderer:"source mock only",gl:fakeGL()}),hidden,retainTexture,persistentScreenSource,maxCommands:assembly.maxCommands,maxPixels:20_000_000,denseImmutableAtlas:true,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,nativeTargets:{[MONITOR_TARGET]:{width:514,height:191,stencil:false,raster:true}},projectedTargets:createCombinedProjectedLoungeSpecs(),projectedTargetLimits:COMBINED_PROJECTED_LOUNGE_LIMITS,projectedOwnerFactory:(g,s,o)=>createProjectedActorOwner(g,s,{...o,now:()=>0}),shapeFactory:()=>({capabilities:[],dispose(){}})});
 assert(gpu.ok,gpu.reason);assert(gpu.capabilities.includes("native-persistent-screen-raster"));backends.push(gpu);
 return {...gpu,capabilities:assembly.capabilities,draw(cmds,p,r){validateScopedCommands(cmds.filter(c=>c.kind!=="avatar-depth"),{allowTargetGroups:true,allowProjectedTargets:true,allowShadowGroups:true});assert.equal(cmds.filter(c=>c.kind==="native-sprite-shadow-group").length,2);
 const screens=cmds.filter(c=>c.kind==="native-target-group"||c.kind==="projected-authored-target");const crt=screens.filter(c=>c.key==="wii-crt");assert.equal(crt.length,1);assert(persistentScreenSource.owns(crt[0]));assert.equal(cmds.filter(c=>c.key==="wii-props").length,0);
 assert(gpu.draw(screens,p,r));const actual=gpu.snapshot();assert.equal(actual.persistentScreens.textureCount,1);assert.equal(actual.persistentScreens.allocatedPixels,98174);assert.equal(actual.nativeTargets,undefined);assert.equal(actual.allocatedPixels,17777160);assert(actual.projectedTargets.targetCount<=2);
 draws.push({commands:screens,state:actual.persistentScreens,gesture:actual.projectedTargets.targetCount});return true;}};
 },
 uiFactory(a){mounts++;uiArgs=a;const port=a.pointer.uiPort;return {blocked:()=>!!owner,state:()=>({owner,mailbox:{open:owner==="mailbox",motionAt,openedAt}}),hitMailbox:(p,u)=>!owner&&hitMailbox(p,u),activateMailbox(p,u,timestamp){if(owner||!hitMailbox(p,u))return false;assert(port.release("mailbox",a.context()));owner="mailbox";motionAt=openedAt=a.context().clock.t;a.stateChanged();return true;},needsFrame:()=>false,flush(){},notePointer(){},resize(){},afterSubmit(){},park(){},dispose(){}};},
 readView:()=>({unit:1,skyScale:1,projection,rects}),projectPointer:e=>({point:[e.clientX,e.clientY],unit:1}),request(fn){const id=++serial;pending.set(id,fn);return id;},cancel:id=>pending.delete(id),now:()=>time,wallNow:()=>1700000000000+time,debugTrace:true,debugInputQueue:true,onError:e=>errors.push(String(e))});
function tick(n=1,expectFailure=false){for(let i=0;i<n&&pending.size;i++){assert.equal(pending.size,1);time+=1000/60+.001;const [id,fn]=pending.entries().next().value;pending.delete(id);fn(time);if(!expectFailure)assert.deepEqual(errors,[]);}}
const evt=(type,p)=>({type,clientX:p[0],clientY:p[1],isTrusted:true,isPrimary:type!=="click",button:0,pointerId:1,pointerType:"mouse",timeStamp:time});
function click(p){for(const type of ["pointermove","pointerdown","pointerup","click"])assert(rt.handlePointer(evt(type,p)));for(let i=0;i<3&&rt.snapshot().queuedInput;i++)tick();assert.equal(rt.snapshot().queuedInput,0);}
function find(box,pred){const [x,y,w,h]=box;let best=null,e=Infinity;for(let v=y+.5;v<y+h;v++)for(let u=x+.5;u<x+w;u++){const a=(u-x-w/2)**2+(v-y-h/2)**2;if(a<e&&pred([u,v])){e=a;best=[u,v];}}assert.ok(best);return best;}
const B=map.boxes.cat,catMask=bytes("catHit"),left=find([B[0],B[1],B[2]/2,B[3]],p=>spriteHit(catMask,map.catSprite.size,B,p,1)),mail=find(map.boxes.mailbox,p=>hitMailbox(p,1)),tv=[266.5,410.5],wii=[272.5,457.5];
assert(spriteHit(bytes("mountain-screenHit"),[55,50],map.boxes["mountain-screen"],tv,1));assert(spriteHit(bytes("lounge-wii-consoleHit"),map.mediaMasks["lounge-wii-console"].size,map.mediaMasks["lounge-wii-console"].box,wii,1));
const ready=rt.start();for(let i=0;i<100&&rt.snapshot().status!=="first-frame";i++)await new Promise(r=>setImmediate(r));assert.equal(rt.snapshot().status,"first-frame",rt.snapshot().failure);tick();await ready;assert.equal(mounts,1);assert.equal(doc.listeners.size,2);assert.equal(rt.snapshot().trace.length,53);
const media=()=>obs.get("lounge-media").state,player=()=>obs.get("player-room").state;
assert.equal(media().power,"off");assert.equal(writes.length,0);click(tv);assert.equal(media().power,"on");assert.deepEqual(writes,["on"]);assert.equal(media().actions,1);assert.equal(player().riders,1);
tick(5);const fire=media().serial;tick(3);assert(media().serial>fire);click(wii);assert.equal(media().actions,1);assert.equal(player().wii,null);assert.equal(player().wiiWake,0);
click(left);tick(80);assert.equal(player().petPose.kind,"petting");assert.equal(player().riders,1);assert.equal(draws.at(-1).gesture,2);assert.equal(media().power,"on");
const tvActions=media().actions;click([995,332]);assert.equal(media().actions,tvActions);assert.equal(rt.snapshot().independentMonitorActions,1);
click(mail);tick(4);assert.equal(owner,"mailbox");assert.equal(rt.handlePointer(evt("pointerdown",tv)),false);assert.equal(media().actions,tvActions);assert(uiArgs.pointer.uiPort.close("mailbox",uiArgs.context()));owner=null;uiArgs.stateChanged();tick(2);
const pre=media(),guards=draws.at(-1).state.guards;doc.set(true);assert.equal(pending.size,0);assert.equal(backends.at(-1).snapshot().persistentScreens.textureCount,0);assert.equal(backends.at(-1).snapshot().persistentScreens.guards,guards);doc.set(false);assert.equal(media().sourceTime,pre.sourceTime);assert(media().serial>pre.serial);tick();assert.equal(media().power,"on");assert.deepEqual(writes,["on"]);
still=true;rt.invalidateView();tick();assert.equal(draws.at(-1).state.monitorRevision,null);assert.equal(draws.at(-1).state.textureCount,1);still=false;rt.invalidateView();tick();assert.notEqual(draws.at(-1).state.monitorRevision,null);
const beforeLoss=media(),oldBinding=bindings[0];onLost();assert.equal(rt.snapshot().status,"context-lost");assert.equal(doc.listeners.size,2);
assert(rt.restoreContext({type:"webglcontextrestored",isTrusted:true}));for(let i=0;i<100&&rt.snapshot().status!=="first-frame";i++)await new Promise(r=>setImmediate(r));assert.equal(rt.snapshot().status,"first-frame",rt.snapshot().failure);assert.equal(bindings.length,2);assert.equal(bindings[1],oldBinding);assert.equal(media().sourceTime,beforeLoss.sourceTime);assert(media().serial>beforeLoss.serial);tick();assert.equal(registries,2);assert.equal(bitmapClaims,2);assert.equal(mounts,1);assert.equal(media().power,"on");assert.deepEqual(writes,["on"]);
click(tv);assert.equal(media().power,"off");assert.deepEqual(writes,["on","off"]);assert.equal(media().actions,2);click(tv);assert.equal(media().power,"on");assert.deepEqual(writes,["on","off","on"]);
failUpload=true;tick(1,true);assert.equal(rt.snapshot().status,"failed");assert.match(rt.snapshot().failure,/HOLD persistent screens GL upload/);assert.equal(pending.size,0);assert.equal(doc.listeners.size,1,"only runtime listener remains after media failure cleanup");assert.equal(backends.at(-1).snapshot().closed,true);rt.dispose();assert.equal(doc.listeners.size,0);
console.log(JSON.stringify({sourceOnly:true,selectedRuntime:true,slots:53,excluded:7,textureKeys:55,atlasAllocatedPixels:17777160,oneScreenTexture:true,originalPowerWrites:writes,originalPowerPersisted:stored,ownerBoundAcrossRecovery:bindings[0]===bindings[1],registries,bitmapClaims,mounts,draws:draws.length,gestureMax:Math.max(...draws.map(d=>d.gesture)),originalWiiRouteHeld:true,speakerKeyboardHeld:true,hiddenZeroWork:true,failedCandidateNoSilentFallback:true,physicalTiming:false,visualQualified:false}));
