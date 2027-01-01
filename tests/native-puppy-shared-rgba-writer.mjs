// Actual combined source assembly, verified registry with mock decoded images,
// one native scheduler and one registered puppy source room. No actual GPU.
import assert from "node:assert/strict";import fs from "node:fs";import crypto from "node:crypto";
import {createNativeAssetRegistry} from "../labs/world/native-asset-registry.js";
import {createNativeWorldRuntime} from "../labs/world/native-world-runtime.js";
import {createMultiRegionAssembly,projectedMugTargets} from "../labs/world/native-multi-region.js";
import {extendNativePondAssembly} from "../labs/world/native-pond-assembly.js";
import {extendNativeOriginalAmbientAssembly} from "../labs/world/native-original-ambient.js";
import {extendHeldPuppyRoomAssembly} from "../labs/world/native-held-puppy-room.js";
import {createOrderedGpuBackend} from "../labs/world/gpu-packed-backend.js";
import {PUPPY_BOX,ownsHeldPuppyEffect} from "../labs/world/native-puppy-source.js";
import {createNativePath} from "../labs/world/native-vector-recorder.js";
import {prepareDepthOcclusion} from "../labs/world/depth-occlusion.js";
import {NATIVE_ASSET_ALIASES} from "../labs/world/native-asset-contract.js";
import {monitorHit} from "../labs/world/monitor-motion.js";
const raw=fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json"),manifest=JSON.parse(raw),rows=new Map(manifest.files.map(r=>[r.destination,r])),gr="labs/world/art/native-mailbox-glyphs/",glyphRaw=fs.readFileSync(gr+"manifest.json"),glyphs=JSON.parse(glyphRaw).glyphs;
const hash=b=>crypto.createHash("sha256").update(b).digest("hex");
function bytes(path){const r=rows.get(path),b=fs.readFileSync(r.source);assert.equal(hash(b),r.sha256);return new Uint8Array(b);}
const map=JSON.parse(new TextDecoder().decode(bytes("test/world.json")));
class Doc extends EventTarget{hidden=false;set(v){this.hidden=v;this.dispatchEvent(new Event("visibilitychange"));}}
globalThis.Path2D=class{constructor(s){return createNativePath(s);}};
const doc=new Doc();globalThis.document=doc;globalThis.window={};globalThis.localStorage={getItem:()=>"off",setItem(){}};
let activeGpu,lastSubset,lastProjection,lastRects,faultAt=0,transferIndex=0,writeLog=[];
const fakeCtx=new Proxy({}, {get:(o,k)=>k==="createLinearGradient"||k==="createRadialGradient"?()=>({addColorStop(){}}):()=>{},set:()=>true});
globalThis.OffscreenCanvas=class{constructor(w,h){this.width=w;this.height=h;}getContext(){return fakeCtx;}};
function fakeGL(){let n=10;const names=new Map(),o={NO_ERROR:0,isContextLost:()=>false,getError:()=>0,getParameter:()=>4096,getShaderParameter:()=>true,getProgramParameter:()=>true,getUniformLocation:(p,k)=>k,getAttribLocation:()=>0,createShader:()=>({}),createProgram:()=>({}),createVertexArray:()=>({}),createBuffer:()=>({}),createTexture:()=>({}),createFramebuffer:()=>({}),checkFramebufferStatus(){return names.get('FRAMEBUFFER_COMPLETE')??(names.set('FRAMEBUFFER_COMPLETE',++n),names.get('FRAMEBUFFER_COMPLETE'));},getExtension:()=>null,texSubImage2D(...a){writeLog.push({x:a[2],y:a[3],width:a.at(-1)?.width,height:a.at(-1)?.height});if(faultAt&&++transferIndex===faultAt)throw Error("injected shared upload "+faultAt);}};return new Proxy(o,{get(t,k){if(k in t)return t[k];if(typeof k==="string"&&/^[A-Z0-9_]+$/.test(k)){if(!names.has(k))names.set(k,++n);return names.get(k);}return ()=>{};}});}
let observed=null,sourceState=null,draws=[],registries=0,puppyCloses=0,retained=0,lost,uiArgs,blocked=false,errors=[],time=0,seq=0;const pending=new Map();
function factory(w,h){assert.deepEqual([w,h],[64,48]);let phase=0;const ctx={getImageData(){const data=new Uint8ClampedArray(w*h*4);for(let y=14-phase;y<=30-phase;y++)for(let x=24;x<=40;x++)if(y>=0)data[(y*w+x)*4+3]=128;return {data};}};
 for(const k of ["setTransform","clearRect","save","restore","beginPath","ellipse","fill","translate","rotate","scale","drawImage"])ctx[k]=(...a)=>{if(k==="translate"&&a[0]===32)phase=Math.round(45-a[1]);};
 return {width:w,height:h,getContext:()=>ctx};}
const base=extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:true}),map),map);
const assembly=extendHeldPuppyRoomAssembly(base,map,{factory,observe:(s,e)=>{observed=s;sourceState=e;}});
assert.equal(assembly.fixture.slotKeys.length,54);assert(!base.fixture.routes.includes("puppy"));assert.equal(assembly.fixture.routes[0],"puppy");
const stage="https://fixture.invalid/stage/";
function registry(o){registries++;return createNativeAssetRegistry({...o,stageRoot:stage,manifestURL:stage+"manifest.json",mailboxRoot:stage+"test/mail-glyphs/",
 fetchBytes:async url=>{const p=new URL(url).pathname.slice("/stage/".length);if(p==="manifest.json")return new Uint8Array(raw);if(p==="test/mail-glyphs/manifest.json")return new Uint8Array(glyphRaw);if(p.startsWith("test/mail-glyphs/"))return new Uint8Array(fs.readFileSync(gr+p.split("/").at(-1)));return bytes(p);},
 decode:async(b,p)=>{const row=rows.get(p),g=glyphs[p.replace(/\.png$/,"")],size=row?.dimensions??g?.size;assert(size,p);assert.equal(hash(b),row?.sha256??g.sha256);return {width:size[0],height:size[1],close(){if(p==="test/puppy.png")puppyCloses++;}};}
 });}
const rt=createNativeWorldRuntime({...assembly,doc,registryFactory:registry,backendFactory({images,sizes,retainTexture,onLost,heldPuppySource,puppyRasterProvider,persistentScreenSource,typedGestureProvider,hidden}){
 assert(heldPuppySource);assert.equal(Object.keys(sizes).length,56);retained++;
 const held=createOrderedGpuBackend(null,images,sizes,{heldPuppySource,preflight(){assert.fail("Missing puppy provider must HOLD before preflight");}});assert(!held.ok);
 const canvas=new EventTarget();canvas.width=1344;canvas.height=756;
 const depthData=prepareDepthOcclusion(map.depthOcclusion,bytes("test/world-depth-alpha.bin"));
 const gpu=createOrderedGpuBackend(canvas,images,sizes,{heldPuppySource,puppyRasterProvider,persistentScreenSource,typedGestureProvider,hidden,retainTexture,depthData,
 preflight:()=>({ok:true,renderer:"source fake GL",gl:fakeGL()}),maxCommands:assembly.maxCommands,maxPixels:20000000,denseImmutableAtlas:true,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,enableStencilScopes:true,nativeTargets:{"desk-monitors-target":{width:514,height:191,stencil:false,raster:true}},shapeFactory:()=>({capabilities:[],dispose(){}})});
 assert(gpu.ok,gpu.reason);activeGpu=gpu;assert.equal(gpu.snapshot().uploads,56);assert.equal(gpu.snapshot().allocatedPixels,17777160);assert.equal(gpu.snapshot().pages,2);
 lost=onLost;return {...gpu,capabilities:assembly.capabilities,draw(cmds,p,r){assert(Object.isFrozen(cmds));assert.throws(()=>cmds.reverse(),TypeError);const effects=cmds.filter(c=>c.kind==="native-owned-puppy-raster");assert.equal(effects.length,1);assert.equal(effects[0],observed.slots["effect:lab-puppy"].commands[0]);assert(ownsHeldPuppyEffect(effects[0],observed.revision,observed.t,observed.reduced));
 lastSubset=cmds.filter(c=>["native-owned-puppy-raster","native-target-group","projected-authored-target","projected-authored-gesture"].includes(c.kind));lastProjection=p;lastRects=r;
 assert(gpu.draw(lastSubset,p,r));const z=gpu.snapshot();assert.equal(z.heldPuppyRGBA.depthUploads,0);assert(z.sharedActorTransaction.maxPuppyBytes<=12288&&z.sharedActorTransaction.maxProjectedBytes<=80000);draws.push(effects[0]);return true;}};
 },uiFactory(a){uiArgs=a;return {blocked:()=>blocked,state:()=>({owner:blocked?"mailbox":null,mailbox:{open:blocked,motionAt:null,openedAt:null}}),hitMailbox:()=>false,activateMailbox:()=>false,needsFrame:()=>false,flush(){},notePointer(){},resize(){},afterSubmit(){},park(){},dispose(){}};},
 readView:()=>({unit:1,skyScale:1,projection:[1,1,0,0],rects:[[0,0,1344,756]]}),projectPointer:e=>({point:[e.clientX,e.clientY],unit:1}),request(fn){const n=++seq;pending.set(n,fn);return n;},cancel:n=>pending.delete(n),now:()=>time,wallNow:()=>1700000000000+time,maxQueuedInputs:8,debugTrace:true,debugInputQueue:true,onError:e=>errors.push(String(e))});
const tick=(delta=1000/60+.001)=>{assert.equal(pending.size,1);time+=delta;const [id,fn]=pending.entries().next().value;pending.delete(id);fn(time);assert.notEqual(rt.snapshot().status,"failed",errors.join("\n"));};
async function wait(f){for(let i=0;i<250;i++){if(f())return;await new Promise(r=>setTimeout(r,1));}assert(f(),JSON.stringify(rt.snapshot()));}
const start=rt.start();await wait(()=>rt.snapshot().status==="first-frame"||rt.snapshot().status==="failed");assert.equal(rt.snapshot().status,"first-frame",errors.join("\n")+JSON.stringify(rt.snapshot()));tick(0);await start;
assert.equal(observed.revision,0);assert.equal(registries,1);assert.equal(rt.snapshot().assetRegistry.retainedBitmaps,2);assert.equal(puppyCloses,0);
const center=[PUPPY_BOX[0]+32,PUPPY_BOX[1]+22],miss=[PUPPY_BOX[0]+1,PUPPY_BOX[1]+1];let monitor;
for(let y=0;y<756&&!monitor;y+=2)for(let x=0;x<1344;x+=2)if(monitorHit(x,y)){monitor=[x,y];break;}
assert(monitor);
const evt=(type,point=center,over={})=>rt.handlePointer({type,clientX:point[0],clientY:point[1],isTrusted:true,isPrimary:true,pointerId:1,pointerType:"mouse",button:0,buttons:0,relatedTarget:null,timeStamp:time,...over});
const complete=(a=center,b=a,extra={})=>{assert(evt("pointerdown",a,extra));assert(evt("pointerup",b,extra));assert(evt("click",b,{...extra,isPrimary:false}));tick();};
let actions=rt.snapshot().hitActions;
assert.equal(evt("pointerdown",center,{isTrusted:false}),false);complete();assert.equal(rt.snapshot().hitActions,++actions);assert.equal(sourceState.source.serial,1);
assert(evt("click",center,{isPrimary:false}));tick();assert.equal(rt.snapshot().hitActions,actions);
complete(center,miss);assert.equal(rt.snapshot().hitActions,actions);
const m=rt.snapshot().independentMonitorActions;
assert(evt("pointerdown",center));assert(evt("pointermove",monitor));assert(evt("pointerup",monitor));assert(evt("click",monitor,{isPrimary:false}));tick();
assert.equal(rt.snapshot().hitActions,actions,"puppy primary consumes even after drag");assert.equal(rt.snapshot().independentMonitorActions,m+1,"independent actual monitor commit survives primary consume");
assert(evt("pointerdown",center));assert(evt("pointerup",center,{pointerId:2}));assert(evt("click",center,{pointerId:2}));tick();assert.equal(rt.snapshot().hitActions,actions);
assert(evt("pointercancel"));tick();assert(evt("click"));tick();assert.equal(rt.snapshot().hitActions,actions);
assert(evt("pointerdown",center,{pointerType:"touch"}));assert(evt("pointerup",center,{pointerType:"touch"}));assert(evt("pointerleave",center,{pointerType:"touch",button:-1}));assert(evt("pointermove",center,{pointerType:"touch",pointerId:2,isPrimary:false})===false);assert(evt("click",center,{pointerType:"touch",isPrimary:false}));tick();assert.equal(rt.snapshot().hitActions,++actions);
assert(evt("pointerdown"));tick();blocked=true;uiArgs.stateChanged();blocked=false;assert(evt("pointerup"));assert(evt("click"));tick();assert.equal(rt.snapshot().hitActions,actions);
assert(evt("pointerdown"));tick();for(let i=0;i<8;i++)assert(evt("pointermove"));assert(!evt("pointermove"));tick();assert(evt("pointerup"));assert(evt("click"));tick();assert.equal(rt.snapshot().hitActions,actions);
assert(evt("pointerdown"));tick();const before=draws.at(-1),r0=observed.revision;doc.set(true);assert.equal(pending.size,0);doc.set(false);tick(0);assert.equal(draws.at(-1),before);assert.equal(observed.revision,r0);assert.equal(registries,1);
assert(evt("pointerup"));assert(evt("click"));tick();assert.equal(rt.snapshot().hitActions,actions);
const recovered=draws.at(-1),r1=observed.revision;lost();assert.equal(puppyCloses,1);assert(rt.restoreContext({type:"webglcontextrestored",isTrusted:true}));await wait(()=>rt.snapshot().status==="first-frame"||rt.snapshot().status==="failed");tick(0);assert.equal(draws.at(-1),recovered);assert.equal(observed.revision,r1);assert.equal(registries,2);
assert(evt("click"));tick();assert.equal(rt.snapshot().hitActions,actions);
// Force one combined dirty batch with genuine current typed gesture,
// persistent screens and puppy. Inject each later transfer and assert zero
// committed metadata or frame advance until a fresh successful batch.
const glyphSizes=Object.fromEntries(assembly.fixture.inputKeys.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture").map(k=>[k,NATIVE_ASSET_ALIASES[k].supplemental?glyphs[k].size:rows.get(NATIVE_ASSET_ALIASES[k].path).dimensions]));
const mug=projectedMugTargets(map,{textureSizes:glyphSizes,bytes:k=>bytes(NATIVE_ASSET_ALIASES[k].path)})["mug-left"];complete(mug);
for(let i=0;i<40&&!lastSubset.some(c=>c.kind==="projected-authored-gesture");i++)tick();
assert(lastSubset.some(c=>c.kind==="projected-authored-gesture"),"actual mug gesture required for fourth shared transfer");
let faults=0;
for(const n of [2,3,4]){
 activeGpu.parkTargets();const b=activeGpu.snapshot(),cmds=lastSubset.slice();
 faultAt=n;transferIndex=0;assert.throws(()=>activeGpu.draw(cmds,lastProjection,lastRects),/injected shared upload/);faultAt=0;
 const a=activeGpu.snapshot();assert.equal(a.frames,b.frames);assert.equal(a.sharedActorTransaction.acceptedBytes,b.sharedActorTransaction.acceptedBytes);assert.equal(a.heldPuppyRGBA.uploads,b.heldPuppyRGBA.uploads);
 assert(!a.heldPuppyRGBA.current);assert.equal(a.persistentScreens.monitorRevision,null);assert.equal(a.typedGestures.committedLanes,0);
 assert(activeGpu.draw(cmds,lastProjection,lastRects));faults++;
}
assert(writeLog.some(a=>a.x===1364&&a.y===2505&&a.width===64&&a.height===48));
rt.dispose();assert.equal(puppyCloses,2);assert.equal(pending.size,0);assert.equal(errors.length,0);
console.log(JSON.stringify({sourceOnly:true,actualCombinedSourceRoom:true,draws:draws.length,primaryActions:actions,independentMonitorActions:m+1,retained,registries,puppyCloses,faults,labRuntimeHeld:true,actualBackendPreflightHeldWithoutPort:true,fakeGlWriter:true,actualUpload:false,releaseGatePass:false}));
