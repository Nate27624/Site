// Optional responsive authority on exact combined53 authored providers.
// Mock DOM, GPU and transaction stage; actual typed/media controllers and packed backend.
import assert from "node:assert/strict";import fs from "node:fs";import crypto from "node:crypto";
import {createMultiRegionAssembly,MULTI_PROJECTED_CAT_CAPS} from "../labs/world/native-multi-region.js";
import {createNativeAssetRegistry} from "../labs/world/native-asset-registry.js";
import {createLibraryShapeGpuProgram} from "../labs/world/gpu-library-provider.js";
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
const expanded=(typed=false,observeFn=null)=>extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:true,includeCatDreamWitness:typed,observe:observeFn}),map,{observe:observeFn}),map,{observe:observeFn});
const hitMailbox=createNativeMailboxHit(map,Object.fromEntries(Object.keys(MAIL_MASKS).map(k=>[k,bytes(k+"Hit")])));
class Doc extends EventTarget{hidden=false;listeners=new Set();set(v){this.hidden=v;this.dispatchEvent(new Event("visibilitychange"));}addEventListener(k,v){if(k==="visibilitychange")this.listeners.add(v);super.addEventListener(k,v);}removeEventListener(k,v){if(k==="visibilitychange")this.listeners.delete(v);super.removeEventListener(k,v);}}
function immutable(x){if(x&&typeof x==="object"&&!Object.isFrozen(x)){for(const v of Object.values(x))immutable(v);Object.freeze(x);}return x;}
const native=c=>c.kind==="projected-authored-gesture"?{kind:"projected-authored-target",key:gestureLegacyName(c),state:c.state}:c;
function find(box,pred){const [x,y,w,h]=box;let best=null,e=Infinity;for(let v=y+.5;v<y+h;v++)for(let u=x+.5;u<x+w;u++){const a=(u-x-w/2)**2+(v-y-h/2)**2;if(a<e&&pred([u,v])){best=[u,v];}}assert.ok(best);return best;}
const assembly=expanded(true),base=expanded(false);assert.equal(base.fixture.slotKeys.length,53);assert.equal(assembly.fixture.slotKeys.length,54);assert.deepEqual(assembly.fixture.slotKeys.filter(k=>k!=="effect:cat-dreams"),base.fixture.slotKeys);assert.deepEqual(assembly.fixture.inputKeys,base.fixture.inputKeys);
const textureSizes=Object.fromEntries(assembly.fixture.inputKeys.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture").map(k=>[k,NATIVE_ASSET_ALIASES[k].supplemental?glyphs[k].size:rows.get(NATIVE_ASSET_ALIASES[k].path).dimensions]));assert.equal(Object.keys(textureSizes).length,55);
const doc=new Doc();globalThis.document=doc;globalThis.window={};globalThis.localStorage={getItem:()=> "off",setItem(){}};globalThis.Path2D=class{constructor(s){return createNativePath(s);}};
let sourceLive=0;const manifestRaw=fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json"),dimensions=new Map(manifest.files.filter(r=>r.dimensions).map(r=>[r.sha256,r.dimensions]));for(const r of Object.values(glyphs))dimensions.set(r.sha256,r.size);
globalThis.createImageBitmap=async blob=>{const dim=dimensions.get(hash(Buffer.from(await blob.arrayBuffer())));assert(dim);sourceLive++;let closed=false;return {width:dim[0],height:dim[1],close(){assert(!closed);closed=true;sourceLive--;}};};
const fakeCtx=new Proxy({}, {get:(o,k)=>k==="createLinearGradient"||k==="createRadialGradient"?()=>({addColorStop(){}}):()=>{},set:()=>true});
globalThis.OffscreenCanvas=class{constructor(w,h){this.width=w;this.height=h;}getContext(){return fakeCtx;}};
const pending=new Map(),errors=[];let now=0,serial=0,registries=0,drawCalls=0,onLost=null,uiChanged=null;
const runtime=createNativeWorldRuntime({...assembly,catDreamSourceComposeOnly:true,maxQueuedInputs:4,doc,reduced:()=>false,registryFactory(o){registries++;return createNativeAssetRegistry({...o,stageRoot:"http://127.0.0.1/stage/",manifestURL:"frozen-art-manifest.json",mailboxRoot:"http://127.0.0.1/stage/test/mail-glyphs/",fetchBytes:async u=>{const p=new URL(u).pathname.slice("/stage/".length);if(p==="frozen-art-manifest.json")return manifestRaw;if(p==="test/mail-glyphs/manifest.json")return glyphRaw;if(p.startsWith("test/mail-glyphs/"))return fs.readFileSync(gr+p.split("/").at(-1));assert(rows.has(p),p);return fs.readFileSync(rows.get(p).source);}});},
backendFactory({onLost:lost,retainTexture}){onLost=lost;assert(retainTexture('deskMonitors'));return {ok:true,capabilities:assembly.capabilities,draw(){drawCalls++;throw Error("HOLD source only must never draw");},dispose(){},parkTargets(){}};},
uiFactory({stateChanged}){uiChanged=stateChanged;return {blocked:()=>false,state:()=>({owner:null,mailbox:{open:false,openedAt:null,motionAt:null}}),hitMailbox:()=>false,activateMailbox:()=>false,needsFrame:()=>false,flush(){},notePointer(){},resize(){},afterSubmit(){assert.fail("source mode must never present");},park(){},dispose(){}};},
readView:()=>({unit:1,left:0,top:0,skyScale:1,w:1344,h:862,width:1344,height:862,projection:[1,1,0,0],rects:[[0,0,1344,862]]}),projectPointer:e=>({point:[e.clientX,e.clientY],unit:1}),
request(fn){const id=++serial;pending.set(id,fn);return id;},cancel:id=>pending.delete(id),now:()=>now,wallNow:()=>1700000000000+now,onError:e=>errors.push(String(e))});
async function waitFor(f){for(let i=0;i<600&&!f();i++){if(runtime.snapshot().status==="failed")break;await new Promise(r=>setTimeout(r,5));}assert(f(),JSON.stringify({state:runtime.snapshot().status,errors}));}
function tick(n=1){for(let i=0;i<n;i++){assert.equal(pending.size,1);const [id,fn]=pending.entries().next().value;pending.delete(id);now+=17;fn(now);}}
const ready=runtime.start();await waitFor(()=>runtime.snapshot().status==="first-frame");tick();await ready;const initial=runtime.consumeCatDreamCompose();assert(initial&&initial.sourceOnly&&Object.isFrozen(initial.commands));assert.equal(runtime.consumeCatDreamCompose(),null);assert.equal(drawCalls,0);assert.equal(runtime.snapshot().submitted,0);
const B=map.boxes.cat,mask=bytes("catHit"),cat=find(B,p=>spriteHit(mask,map.catSprite.size,B,p,1));
const event=(type,trusted=true)=>({type,clientX:cat[0],clientY:cat[1],button:0,pointerId:1,pointerType:"mouse",isTrusted:trusted,isPrimary:type!=="click",timeStamp:now});
// The first overflow must not resurrect a previous row even though queue clears.
tick();for(let i=0;i<4;i++)assert(runtime.handlePointer(event("pointerdown")));
assert(!runtime.handlePointer(event("pointerdown")));assert.equal(runtime.snapshot().queuedInput,0);
assert.equal(runtime.consumeCatDreamCompose(),null);tick();
assert(runtime.handlePointer(event("pointermove")));assert.equal(runtime.consumeCatDreamCompose(),null);
uiChanged();assert.equal(runtime.snapshot().queuedInput,0);assert.equal(runtime.consumeCatDreamCompose(),null);tick();
assert.equal(initial.sourceOnly,true); // retained historical evidence does not mint a new proof
assert(!runtime.handlePointer(event("pointerdown",false)));for(const type of ["pointermove","pointerdown","pointerup","click"])assert(runtime.handlePointer(event(type)));
tick(90);const pet=runtime.consumeCatDreamCompose();assert(pet?.descriptor.state.petting);assert.equal(runtime.snapshot().hitActions,1);assert.equal(drawCalls,0);
tick();doc.set(true);assert.equal(runtime.consumeCatDreamCompose(),null);doc.set(false);tick();const returned=runtime.consumeCatDreamCompose();assert(returned&&returned.visibilityGeneration>pet.visibilityGeneration&&returned.backendGeneration===pet.backendGeneration);
tick();onLost();assert.equal(runtime.consumeCatDreamCompose(),null);assert(runtime.restoreContext({type:"webglcontextrestored",isTrusted:true}));await waitFor(()=>runtime.snapshot().status==="first-frame");tick();const resumed=runtime.consumeCatDreamCompose();assert(resumed&&resumed.backendGeneration>returned.backendGeneration);assert.equal(drawCalls,0);runtime.dispose();assert.equal(sourceLive,0);
console.log(JSON.stringify({sourceOnly:true,actualRegistry:true,actualRuntimeTrustedGate:true,actualGL:false,drawCalls,registries,scope:54,physicalFPS:false}));
