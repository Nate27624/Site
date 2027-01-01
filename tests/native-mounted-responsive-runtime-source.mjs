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
const heldPrinterDiagnostic=process.env.NATIVE_HELD_PRINTER_DIAGNOSTIC==="1",heldPrinterFault=process.env.NATIVE_HELD_PRINTER_FAULT==="1";
const packedSkySource=!!process.env.PACKED_SKY_SOURCE_PAYLOAD,packedSkyFailure=packedSkySource?Number(process.env.PACKED_SKY_UPLOAD_FAULT||0):0,packedSkyCompact=packedSkySource&&process.env.PACKED_SKY_BOOT_COMPACT==="1";
if(packedSkySource){const held=createOrderedGpuBackend({}, {}, {}, {privatePackedSkySource:{token:{}},preflight(){throw Error("foreign source cannot preflight");}});assert(!held.ok);}
const packedPayload=packedSkySource?new Uint8Array(fs.readFileSync(process.env.PACKED_SKY_SOURCE_PAYLOAD)):null;
if(packedSkySource){const a=fs.readFileSync("labs/world/native-packed-sky-actual-shader.js","utf8"),b=fs.readFileSync("labs/world/gpu-native-packed-sky-main.js","utf8");for(const k of ["VERT","FRAG"]){const pattern=new RegExp("const "+k+"=\\x60[\\s\\S]*?\\x60;"),x=a.match(pattern)?.[0],y=b.match(pattern)?.[0];assert(x&&y);assert.equal(x,y,"actual isolated shader text must remain exact");}}
if(packedSkySource)globalThis.fetch=async u=>{assert.equal(new URL(u).pathname,"/stage/test/private/packed-yuv-sky-rowdelta.zlib");return new Response(packedPayload,{headers:{"content-length":String(packedPayload.length)}});};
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
let sourceLive=0,projectedLive=0,sourceCloses=0,projectedCloses=0;const manifestRaw=fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json"),dimensions=new Map(manifest.files.filter(r=>r.dimensions).map(r=>[r.sha256,r.dimensions]));for(const r of Object.values(glyphs))dimensions.set(r.sha256,r.size);
function fakeBitmap(w,h,projected){let closed=false;if(projected)projectedLive++;else sourceLive++;return {width:w,height:h,close(){assert(!closed);closed=true;if(projected){projectedLive--;projectedCloses++;}else{sourceLive--;sourceCloses++;}},closed:()=>closed};}
globalThis.createImageBitmap=async blob=>{const h=hash(Buffer.from(await blob.arrayBuffer())),dim=dimensions.get(h);assert(dim);if(packedSkySource)assert.notEqual(h,"89d1d7d6e8ba25e8a73052bad11d002be57f082e218da30ea29bf5a7821e2458","packed RAW sky must not enter bitmap decoder");return fakeBitmap(...dim,false);};
const fakeCtx=new Proxy({}, {get:(o,k)=>k==="createLinearGradient"||k==="createRadialGradient"?()=>({addColorStop(){}}):()=>{},set:()=>true});
globalThis.OffscreenCanvas=class{constructor(w,h){this.width=w;this.height=h;}getContext(){return fakeCtx;}transferToImageBitmap(){return fakeBitmap(this.width,this.height,true);}};
const realPerformance=globalThis.performance;let fakeNow=0;globalThis.performance={now:()=>{fakeNow+=.01;return fakeNow;}};
function fakeGL(){let n=10;const names=new Map(),o={NO_ERROR:0,isContextLost:()=>false,getError:()=>0,getParameter:()=>4096,getShaderParameter:()=>true,getProgramParameter:()=>true,getUniformLocation:(p,k)=>k,getAttribLocation:()=>0,createShader:()=>({}),createProgram:()=>({}),createVertexArray:()=>({}),createBuffer:()=>({}),createTexture:()=>({}),createFramebuffer:()=>({}),createRenderbuffer:()=>({}),checkFramebufferStatus:()=>proxy.FRAMEBUFFER_COMPLETE,getExtension:()=>null};const proxy=new Proxy(o,{get(t,k){if(k in t)return t[k];if(typeof k==="string"&&/^[A-Z0-9_]+$/.test(k)){if(!names.has(k))names.set(k,++n);return names.get(k);}return ()=>{};}});return proxy;}
// State-aware fakeGL only for held packed source integration; no actual GL.
function packedFakeGL(){
 const gl=fakeGL(),enabled=new Set(),stores=new Map(),bindings=new Map(),buffers=new Map();
 let active=gl.TEXTURE0,program=null,vao=null,viewport=[0,0,1,1],mask=[true,true,true,true],rawRef=null,rawUploads=0,skyDraws=0,row=0,inject=packedSkyFailure,rawStateRestored=false;
 const enums=["UNPACK_ALIGNMENT","UNPACK_ROW_LENGTH","UNPACK_IMAGE_HEIGHT","UNPACK_SKIP_PIXELS","UNPACK_SKIP_ROWS","UNPACK_SKIP_IMAGES","UNPACK_FLIP_Y_WEBGL","UNPACK_PREMULTIPLY_ALPHA_WEBGL","UNPACK_COLORSPACE_CONVERSION_WEBGL","PACK_ALIGNMENT","PACK_ROW_LENGTH","PACK_SKIP_PIXELS","PACK_SKIP_ROWS"];
 for(const k of enums)stores.set(gl[k],k==="UNPACK_ALIGNMENT"||k==="PACK_ALIGNMENT"?4:k==="UNPACK_COLORSPACE_CONVERSION_WEBGL"?gl.BROWSER_DEFAULT_WEBGL:k==="UNPACK_FLIP_Y_WEBGL"||k==="UNPACK_PREMULTIPLY_ALPHA_WEBGL"?false:0);
 const oldGet=gl.getParameter;gl.getParameter=k=>k===gl.ACTIVE_TEXTURE?active:k===gl.TEXTURE_BINDING_2D?bindings.get(active)??null:k===gl.PIXEL_UNPACK_BUFFER_BINDING?buffers.get(gl.PIXEL_UNPACK_BUFFER)??null:k===gl.PIXEL_PACK_BUFFER_BINDING?buffers.get(gl.PIXEL_PACK_BUFFER)??null:k===gl.CURRENT_PROGRAM?program:k===gl.VERTEX_ARRAY_BINDING?vao:k===gl.VIEWPORT?[...viewport]:k===gl.COLOR_WRITEMASK?[...mask]:stores.has(k)?stores.get(k):oldGet(k);
 gl.getShaderPrecisionFormat=()=>({precision:23});gl.activeTexture=x=>{active=x};gl.bindTexture=(_t,x)=>{bindings.set(active,x)};gl.bindBuffer=(k,x)=>{buffers.set(k,x)};gl.pixelStorei=(k,x)=>{stores.set(k,x)};gl.useProgram=x=>{program=x};gl.bindVertexArray=x=>{vao=x};gl.viewport=(...v)=>{viewport=v};gl.colorMask=(...v)=>{mask=v};gl.isEnabled=k=>enabled.has(k);gl.enable=k=>enabled.add(k);gl.disable=k=>enabled.delete(k);
 gl.shaderSource=(s,text)=>{s.text=text;};gl.attachShader=(p,s)=>{if(s.text?.includes("uChromaClamp"))p.sky=true;};
 gl.drawArrays=()=>{if(program?.sky){skyDraws++;assert(!enabled.has(gl.BLEND)&&!enabled.has(gl.DITHER));assert.equal(active,gl.TEXTURE0);}};
 gl.drawArraysInstanced=()=>{assert(!program?.sky,"sky shader cannot run ordinary sprite batch");};
 gl.texImage2D=(...a)=>{if(a[3]===3695&&a[4]===3340||a[3]===1910&&a[4]===2846)assert.equal(a[2],gl.RGBA8);};
 gl.texSubImage2D=(...a)=>{
  row++;
  if(a.length===9&&a[2]===2054&&a[3]===721&&a[4]===1344&&a[5]===756){rawUploads++;rawRef=a[8];assert.equal(rawRef.length,4064256);assert.deepEqual([...rawRef.slice(0,4)],[40,153,119,255]);assert.equal(stores.get(gl.UNPACK_ALIGNMENT),1);assert.equal(stores.get(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL),false);assert.equal(stores.get(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL),gl.NONE);assert.equal(buffers.get(gl.PIXEL_UNPACK_BUFFER),null);}
  if(rawRef&&!rawStateRestored&&!(a.length===9&&a[2]===2054&&a[3]===721&&a[4]===1344&&a[5]===756)){assert(rawRef.every(x=>x===0));assert.equal(stores.get(gl.UNPACK_ALIGNMENT),4);assert.equal(stores.get(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL),true);assert.equal(stores.get(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL),gl.BROWSER_DEFAULT_WEBGL);rawStateRestored=true;}
  if(row===inject)throw Error("injected full53 boot row "+row);
 };
 gl.packedWitness=()=>({rawUploads,skyDraws,rawZero:rawRef===null||rawStateRestored||rawRef.every(x=>x===0),row});
 return gl;
}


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



import {createNativeUiRuntimePort} from "../labs/world/native-ui-runtime-port.js";
class Classes{
 constructor(){this.values=new Set();}
 add(...ks){for(const k of ks)this.values.add(k);}
 remove(...ks){for(const k of ks)this.values.delete(k);}
 contains(k){return this.values.has(k);}
 toggle(k,v=!this.contains(k)){v?this.add(k):this.remove(k);return v;}
}
class MockMutationObserver{
 constructor(fn){this.fn=fn;this.rows=[];this.node=null;}
 observe(node){this.node=node;(node.openWatchers??=new Set()).add(this);}
 takeRecords(){return this.rows.splice(0);}
 disconnect(){this.node?.openWatchers.delete(this);this.node=null;this.rows=[];}
}
class Node{
 constructor(name,parent=null){this.name=name;this.parentElement=parent;this.children=[];this.handlers=new Map();this.parts=new Map();this.attributes=new Map();this.classList=new Classes();this.dataset={};this.geometryWrites=0;const el=this;this.style=new Proxy({sets:0,setProperty(){this.sets++}},{set(target,key,value){if(["left","top","width","height"].includes(key))el.geometryWrites++;target[key]=value;return true;}});this.hidden=false;this.inert=false;this.open=false;this.isConnected=true;this.offsetWidth=100;this.offsetHeight=100;this.offsetLeft=0;this.offsetTop=0;this.hover=false;this.animations=[];this.focusCalls=0;this.value="";this.disabled=false;this.scrollLeft=0;this.scrollTop=0;this.selectionStart=0;this.selectionEnd=0;this.selectionDirection="none";this.closeEvents=[];}
 setSelectionRange(a,b,d){this.selectionStart=a;this.selectionEnd=b;this.selectionDirection=d;}
 get open(){return !!this._open;}
 set open(value){value=!!value;if(value===!!this._open)return;this._open=value;for(const w of this.openWatchers??[])w.rows.push({type:"attributes",attributeName:"open"});}
 append(...children){for(const child of children){if(child.parentElement){const ar=child.parentElement.children;const i=ar.indexOf(child);if(i!==-1)ar.splice(i,1);}child.parentElement=this;this.children.push(child)}}
 insertBefore(child,before){this.append(child);}
 insertAdjacentHTML(){}
 replaceChildren(){this.children=[];}
 get firstChild(){return this.children[0]??null;}
 get firstElementChild(){return this.firstChild;}
 remove(){if(this.parentElement){const a=this.parentElement.children;a.splice(a.indexOf(this),1);}this.isConnected=false;}
 addEventListener(t,f,o){let a=this.handlers.get(t);if(!a)this.handlers.set(t,a=[]);a.push({f,c:o===true||o?.capture===true});}
 removeEventListener(t,f,o){const a=this.handlers.get(t)??[];this.handlers.set(t,a.filter(x=>x.f!==f||x.c!==(o===true||o?.capture===true)));}
 setAttribute(k,v){this.attributes.set(k,String(v));}
 removeAttribute(k){this.attributes.delete(k);if(k.startsWith("data-"))delete this.dataset[k.slice(5).replace(/-([a-z])/g,(_,x)=>x.toUpperCase())];}
 hasAttribute(k){return this.attributes.has(k);}
 getAttribute(k){return this.attributes.get(k)??null;}
 toggleAttribute(k,v){v?this.setAttribute(k,""):this.removeAttribute(k);}
 matches(k){return k===":hover"?this.hover:k===":focus-visible"?this.focusVisible===true:false;}
 closest(k){if((["button","input","textarea","a"].includes(this.name)&&k.includes(this.name))||(this.name==="game"&&k.includes("a"))||(this.name==="game"&&k===".game")||(this.name==="trigger"&&k.includes("button"))||(this.name==="tail"&&k.includes(".tail")))return this;return this.parentElement?.closest(k)??null;}
 contains(n){for(let p=n;p;p=p.parentElement)if(p===this)return true;return false;}
 getBoundingClientRect(){return this.box??{left:0,top:0,right:100,bottom:100,width:100,height:100};}
 getAnimations(){return this.animations;}
 querySelector(k){if(!this.parts.has(k)){const p=new Node(k,this);if(k===".pointer-gaze"){const face=new Node("face",this);p.parentElement=face;}this.parts.set(k,p);}return this.parts.get(k);}
 querySelectorAll(k){return k===".game"?this.games??[]:[this.querySelector(k)];}
 cloneNode(){return new Node("avatar");}
 focus(){this.focusCalls++;for(let p=this;p;p=p.parentElement)if(p.name==="shadow"){p.activeElement=this;break;}emit(this,"focus");this.onFocus?.();}
 showModal(){assert(!this.open);this.open=true;this.opens=(this.opens??0)+1;}
 close(){assert(this.open);this.open=false;this.closes=(this.closes??0)+1;this.closeEvents.push(()=>emit(this,"close"));}
}
function emit(n,type,props={}){
 globalThis.advanceMockEvent?.();
 const path=[];for(let p=n;p;p=p.parentElement)path.push(p);
 const e={type,target:n,isTrusted:true,pointerType:"mouse",pointerId:1,button:0,buttons:0,detail:1,movementX:1,movementY:0,clientX:55,clientY:55,timeStamp:performance.now(),defaultPrevented:false,stopped:false,immediate:false,composedPath:()=>path,
 preventDefault(){this.defaultPrevented=true;},stopPropagation(){this.stopped=true;},stopImmediatePropagation(){this.immediate=this.stopped=true;},...props};
 function call(el,c){for(const {f,c:cap} of [...(el.handlers.get(type)??[])]){if(c===cap)f(e);if(e.immediate)break;}if(!c&&!e.immediate&&typeof el["on"+type]==="function")el["on"+type](e);}
 for(const p of [...path].reverse()){call(p,true);if(e.stopped)break;}
 if(!e.stopped)for(const p of path){call(p,false);if(e.stopped)break;}
 // Browser default simulation only; actual new-tab activation remains HOLD.
 if((type==="click"||type==="auxclick")&&n.name==="game"&&!e.defaultPrevented)n.links=(n.links??0)+1;
 if(type==="cancel"&&!e.defaultPrevented&&n.open)n.close();
 return e;
}

class Storage {
 constructor(){this.data=new Map();this.calls=[];this.reads=0;this.fail=false;this.failReadAt=Infinity;}
 get length(){if(++this.reads>=this.failReadAt)throw Error("read unavailable");return this.data.size;}
 key(i){if(++this.reads>=this.failReadAt)throw Error("read unavailable");return [...this.data.keys()][i]??null;}
 getItem(k){if(++this.reads>=this.failReadAt)throw Error("read unavailable");return this.data.get(k)??null;}
 setItem(k,v){this.calls.push(["set",k,String(v)]);if(this.fail)throw Error("storage failure");this.data.set(k,String(v));}
 removeItem(k){this.calls.push(["remove",k]);if(this.fail)throw Error("storage failure");this.data.delete(k);}
}


const doc=new Doc(),body=new Node("body",doc),html=new Node("html",doc),head=new Node("head",doc),win=new Node("window");doc.handlers=new Map();
const mh=new Node("mailHost"),mr=new Node("shadow",mh),md=new Node("dialog",mr),elements=new Map([["dialog",md]]);mh.attachShadow=()=>mr;
for(const id of ["list","status","inbox","drafts","read","compose","save","write","close","legacy-notice"]){const n=new Node(["inbox","drafts","save","write","close"].includes(id)?"button":"div",md);elements.set("#"+id,n);}
const fields=[new Node("input",elements.get("#compose")),new Node("input",elements.get("#compose")),new Node("textarea",elements.get("#compose"))];mr.querySelector=id=>elements.get(id);mr.querySelectorAll=()=>fields;mr.activeElement=null;
const stage=new Node("stage"),dh=new Node("diveHost"),dr=new Node("shadow",dh),trigger=new Node("trigger",dr),tail=new Node("tail",dr),dd=new Node("dialog",dr),pane=new Node("pane",dd),tray=new Node("tray",dd),spray=new Node("spray",dd),game=new Node("game",tray);
dd.games=[game,new Node("game",tray)];dr.parts.set(".trigger",trigger);dr.parts.set(".tail",tail);dr.parts.set("dialog",dd);dd.parts.set(".dive-panel",pane);dd.parts.set("nav",tray);dd.parts.set(".scene-spray",spray);dh.attachShadow=()=>dr;
const divs=[mh,stage,dh],storage=new Storage();storage.data.set("personalRealm.loungeTvPower","off");const nativeSetTimeout=globalThis.setTimeout,ownerPending=new Map();let ownerSerial=0;
Object.assign(doc,{body,head,documentElement:html,getElementById:()=>null,createElement:tag=>tag==="div"&&divs.length?divs.shift():new Node(tag),createElementNS:(_,tag)=>new Node(tag),createDocumentFragment:()=>new Node("fragment")});
globalThis.document=doc;globalThis.window=win;globalThis.localStorage=storage;globalThis.MutationObserver=MockMutationObserver;globalThis.ResizeObserver=undefined;globalThis.matchMedia=()=>({matches:true});globalThis.innerWidth=1920;globalThis.innerHeight=1080;globalThis.devicePixelRatio=1;
globalThis.setTimeout=(fn,ms)=>{const id=++ownerSerial;ownerPending.set(id,{fn,at:time+ms});return id;};globalThis.clearTimeout=id=>ownerPending.delete(id);globalThis.requestIdleCallback=fn=>setTimeout(fn,40);globalThis.cancelIdleCallback=clearTimeout;
let mountedPort=null,currentGl=null,liveGuardCalls=0;
const observed=new Map(),baseAssembly=expanded(true,(id,s,c)=>observed.set(id,{...s,clock:c})),assembly=heldPrinterDiagnostic?{...baseAssembly,fixture:{...baseAssembly.fixture,inputKeys:[...baseAssembly.fixture.inputKeys,"printerHit"]}}:baseAssembly,pending=new Map(),errors=[],events=[],models=[],mediaOwners=[],typedOwners=[],registryHandles=[],locks=[],backendMaps=[];
let time=0,serial=0,registries=0,mounts=0,uiDisposes=0,uiSuspended=false,onLost,lastMedia=null,lastTyped=null,lastDraw=null,uiArgs=null,deferOwner=false,failResume=false,draftVersion=0,queuedOwnerChange=false,draft="unsaved",deferFetch=false,releaseFetch=null,fetches=0,mismatchRecovery=false,terminalOwner=false,readinessTickets=[],uiCompletionFrames=0,uiCompletionCallbacks=0;
let raw=packedSkyCompact?{w:390,h:844,dpr:2}:{w:1920,h:1080,dpr:1},desired=()=>measurePrivateBootView(raw),lastAuthority=null;
const canvas=new EventTarget();canvas.width=canvas.height=1;
const viewAuthority=createPrivateResponsiveViewAuthority({measure:()=>({...raw}),applyBacking(v){canvas.width=v.width;canvas.height=v.height;events.push("backing:"+v.width+"x"+v.height);return true;}});
function registryFactory(o){
 registries++;
 const reg=createNativeAssetRegistry({...o,stageRoot:"http://127.0.0.1/stage/",manifestURL:"frozen-art-manifest.json",mailboxRoot:"http://127.0.0.1/stage/test/mail-glyphs/",privateProjectionBorrow:true,privatePackedSkyRuntime:packedSkySource,privateHeldPrinterFull53Lease:heldPrinterDiagnostic,fetchBytes:async u=>{
 const p=new URL(u).pathname.replace(/^\/stage\//,"");if(p==="frozen-art-manifest.json")return manifestRaw;if(p==="test/mail-glyphs/manifest.json")return glyphRaw;if(p.startsWith("test/mail-glyphs/"))return fs.readFileSync(gr+p.split("/").at(-1));const row=rows.get(p);assert(row,p);return fs.readFileSync(row.source);}});
 registryHandles.push(reg);if(mismatchRecovery)return {...reg,async load(req){const a=await reg.load(req),different=Object.freeze({...a.json("worldMap"),mockMismatch:true});return {...a,json:k=>k==="worldMap"?different:a.json(k)};}};return reg;
}
globalThis.performance={now:()=>time};globalThis.advanceMockEvent=()=>{time+=.001;};
const profileMode=process.env.NATIVE_MOUNTED_PROFILE==='1';let profileJournalMotion=heldPrinterDiagnostic;
const heldPrinterAssets=[],heldPrinterControl=new Node("button"),heldPrinterStore={reads:0,writes:0,value:JSON.stringify({index:1,start:1699999999000}),getItem(k){assert.equal(k,"personalrealm.workshop-print.v1");this.reads++;return this.value;},setItem(k,v){assert.equal(k,"personalrealm.workshop-print.v1");this.writes++;this.value=v;}};
heldPrinterControl.isConnected=false;let heldPrinterOps=0,heldStyle={globalAlpha:1};
const heldPrinterContext=new Proxy({}, {get(o,k){if(k==="reset")return ()=>{if(heldPrinterFault)throw Error("injected held source paint fault");heldStyle={globalAlpha:1};heldPrinterOps++;};if(k==="createLinearGradient"||k==="createRadialGradient")return ()=>({addColorStop(){heldPrinterOps++;}});if(k in heldStyle)return heldStyle[k];return ()=>{heldPrinterOps++;};},set(o,k,v){heldStyle[k]=v;heldPrinterOps++;return true;}});
const rt=createNativeWorldRuntime({...assembly,eventProfile:profileMode,doc,reduced:()=>!profileJournalMotion,registryFactory,viewAuthority,...(heldPrinterDiagnostic?{privateHeldPrinterDiagnosticPorts:{context:heldPrinterContext,control:heldPrinterControl,storage:heldPrinterStore}}:{}),
 backendFactory({images,sizes,map:exactMap,assets,hidden,retainTexture,persistentScreenSource,typedGestureProvider,initialView,verifiedProjectionBorrow,privatePackedSkyRuntime=false,onLost:lost}){
  assert.equal(canvas.width,initialView.width);assert.equal(canvas.height,initialView.height);assert(persistentScreenSource?.owns);assert(typedGestureProvider?.owns&&!typedGestureProvider.seal);mediaOwners.push(persistentScreenSource);typedOwners.push(typedGestureProvider);backendMaps.push(exactMap);onLost=lost;
  assert.equal(privatePackedSkyRuntime,packedSkySource);if(heldPrinterDiagnostic){assert.equal(assets.heldPrinterMaskMode,"full53");assert(!assets.heldPrinterMaskSnapshot().claimed);assert.throws(()=>assets.bytes("printerHit"),/No raw held printer mask borrower/);heldPrinterAssets.push(assets);}else assert.equal(assets.heldPrinterMaskLease,undefined);if(packedSkySource){assert.equal(Object.keys(images).length,54);assert.equal(assets.snapshot().decoded,54);assert.equal(assets.rawSkySnapshot().rawBytes,4064256);}
  const gl=packedSkySource?packedFakeGL():fakeGL();currentGl=gl;const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>({ok:true,renderer:"source full fake GL",gl}),hidden,retainTexture,persistentScreenSource,typedGestureProvider,onLost:lost,maxCommands:assembly.maxCommands,maxPixels:20_000_000,denseImmutableAtlas:true,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,enableStencilScopes:true,enableNativeSpriteShadows:true,depthData:prepareDepthOcclusion(exactMap.depthOcclusion,assets.bytes("depthBytes")),maxMeshVertices:2048,boundedLibraryStencilMarks:true,batchedNativeStrokes:true,analyticSingleSpriteClips:true,nativeTargets:{[MONITOR_TARGET]:{width:514,height:191,stencil:false,raster:true}},shapeFactory:createLibraryShapeGpuProgram,
  ...(packedSkySource?{privatePackedSkySource:{token:verifiedProjectionBorrow}}:{}),privateResponsiveProjection:{token:verifiedProjectionBorrow,map:exactMap,measurement:initialView.authority,manifestBytes:manifestRaw,fetchBytes:async p=>{fetches++;const row=rows.get(p);assert(row,p);if(deferFetch&&!releaseFetch){await new Promise(r=>{releaseFetch=r;});}return fs.readFileSync(row.source);}}});
  if(packedSkyFailure){assert(!gpu.ok);assert.equal(gpu.privateBootProjection.acceptedWrites,0);assert.equal(gpu.privateBootProjection.acceptedRawBytes,0);assert(gl.packedWitness().rawZero);throw Error("expected packed partial boot failure");}
  assert(gpu.ok,gpu.reason);if(packedSkySource){assert(gpu.capabilities.includes("native-private-packed-sky-source"));assert.equal(assets.rawSkySnapshot().rawBytes,0);assert.equal(gpu.snapshot().privateBootProjection.acceptedRawBytes,4064256);assert.equal(gl.packedWitness().rawUploads,1);assert(gl.packedWitness().rawZero);}assert(assembly.capabilities.every(c=>gpu.capabilities.includes(c)));models.push(gpu);
  return {...gpu,privateResponsiveLiveGuard(...a){liveGuardCalls++;return gpu.privateResponsiveLiveGuard(...a);},draw(cmds,p,r){
   assert.equal(doc.hidden,false);const f=observed.get("player-room").state,me=observed.get("lounge-media").state;
   const gs=cmds.filter(c=>c.kind==="projected-authored-gesture"),crt=cmds.filter(c=>c.kind==="projected-authored-target");assert.deepEqual(crt.map(c=>c.key),["wii-crt"]);assert(persistentScreenSource.owns(crt[0]));assert(gs.every(c=>typedGestureProvider.owns(c)&&c.revision===f.revision));assert.equal(f.revision,observed.get("lounge-media").clock.revision);
   if(lastTyped&&lastTyped.revision!==f.revision)assert(!typedGestureProvider.owns(lastTyped));if(lastMedia&&lastMedia!==crt[0])assert(!persistentScreenSource.owns(lastMedia));
   if(heldPrinterDiagnostic)assert(!cmds.some(c=>c.key==="printer"||c.key==="workshop-printer-target"||c.kind==="held-printer"));assert(gpu.draw(cmds,p,r));const q=gpu.snapshot();assert.equal(q.uploads,55);assert.equal(q.allocatedPixels,17777160);assert.equal(q.pages,2);assert.equal(q.strokeBatch.bufferBytes,13312);assert(q.analyticSingleSpriteClip.enabled);assert.equal(q.persistentScreens.textureCount,1);assert(q.typedGestures.targetCount<=2);assert.equal(q.projectedTargets,undefined);if(packedSkySource){assert.equal(cmds[0].key,"sky");assert(Object.isFrozen(cmds[0]));assert.equal(q.packedSky.draws,q.frames);assert.equal(gl.packedWitness().skyDraws,q.frames);assert.equal(gl.packedWitness().rawUploads,1);assert(gl.packedWitness().rawZero);}
   lastMedia=crt[0];lastTyped=gs[0]??lastTyped;lastDraw={revision:f.revision,wii:f.petPose?.wii?.phase??null,media:me.revision,gestures:gs.map(c=>c.gesture),activeKey:q.privateResponsiveAtlas.activeKey};events.push("guarded-draw:"+lastDraw.activeKey);return true;
  }};
 },
 uiFactory(a){
  uiArgs=a;mounts++;
  const actual=createNativeUiRuntimePort({...a,doc,privateMountedHost:true,resolveAsset:x=>x,report:e=>events.push(e.type+":"+e.kind)});
  mountedPort=actual;return {...actual,dispose(){uiDisposes++;actual.dispose();}};
 },
 readView:()=>{assert.fail("optional runtime invoked mutable legacy view");},projectPointer:(e,v)=>({point:[e.clientX,e.clientY],unit:v.unit}),request(fn){const id=++serial;pending.set(id,fn);return id;},cancel:id=>pending.delete(id),now:()=>time,wallNow:()=>1700000000000+time,debugTrace:true,debugInputQueue:true,onError:e=>errors.push(String(e))});
function tick(n=1){for(let i=0;i<n&&pending.size;i++){assert.equal(pending.size,1);time+=1000/60+.001;const [id,fn]=pending.entries().next().value;pending.delete(id);fn(time);}}
function runOwnerTimers(){for(;;){const row=[...ownerPending.entries()].find(([,v])=>v.at<=time);if(!row)break;ownerPending.delete(row[0]);row[1].fn(time);}}
function settleClose(){for(const x of [md,dd])for(const f of x.closeEvents.splice(0))f();}
const waitFor=async f=>{for(let i=0;i<600&&!f();i++){if(rt.snapshot().status==="failed"||rt.snapshot().status==="renderer-held")break;await new Promise(r=>nativeSetTimeout(r,5));}assert(f(),JSON.stringify({status:rt.snapshot().status,failure:rt.snapshot().failure,errors,host:mountedPort?.privateHostSnapshot(),events:events.slice(-8)}));};
const settled=async()=>waitFor(()=>rt.snapshot().status==="ready"&&!rt.snapshot().viewAuthority.inputLocked&&!rt.snapshot().viewAuthority.blocked);
const click=n=>{emit(n,"pointerdown");emit(n,"pointerup");return emit(n,"click");};
function type(i,value,inputType="insertText"){const e=emit(fields[i],"beforeinput",{inputType});if(!e.defaultPrevented){fields[i].value=value;emit(fields[i],"input",{inputType,isComposing:false});}return e;}
const host=()=>mountedPort.privateHostSnapshot();
const verifyFloor=()=>{assert.equal(host().phase,"open");assert.equal(rt.snapshot().viewAuthority.ingressBoundary,mountedPort.finalPublicationFloor());assert(Number.isFinite(mountedPort.finalPublicationFloor()));assert.equal(host().publications,rt.snapshot().viewAuthority.ingressEpoch);};
if(heldPrinterDiagnostic){assert(packedSkySource&&!packedSkyFailure&&!packedSkyCompact);assert.equal(rt.sampleHeldPrinterSource(),null);assert.equal(heldPrinterStore.reads,0);}else assert.equal(rt.sampleHeldPrinterSource,undefined);
const ready=rt.start();if(packedSkyFailure){await assert.rejects(ready,/expected packed partial boot failure/);assert.equal(sourceLive,0);assert.equal(projectedLive,0);assert.equal(rt.snapshot().submitted,0);console.log("PASS packed partial full53 transaction",packedSkyFailure);rt.dispose();process.exit(0);}await waitFor(()=>rt.snapshot().status==="first-frame");assert.equal(host().phase,"locked");assert.equal(rt.snapshot().viewAuthority.ingressBoundary,null);if(heldPrinterDiagnostic){assert.equal(rt.sampleHeldPrinterSource(),null);assert.equal(heldPrinterStore.reads,0);}tick();await ready;assert.equal(errors.length,0);verifyFloor();assert.equal(host().layoutCount,1);assert.equal(models[0].snapshot().privateResponsiveAtlas.activeMode,packedSkyCompact?"projected":"linear");assert.equal(sourceLive,1);assert.equal(divs.length,0);if(packedSkyCompact){assert.equal(models[0].snapshot().privateBootProjection.acceptedWrites,58);console.log("PASS packed full53 compact boot");rt.dispose();process.exit(0);}
if(heldPrinterDiagnostic){
 const sourceBefore=models.at(-1).snapshot(),bodyCount=body.children.length,timerCount=ownerPending.size;
 const first=rt.sampleHeldPrinterSource();
 if(heldPrinterFault){assert.equal(first,null);assert.equal(rt.snapshot().status,"renderer-held");assert.equal(heldPrinterAssets[0].heldPrinterMaskSnapshot().bytes,0);assert.equal(sourceLive,0);assert.equal(projectedLive,0);assert.equal(pending.size,0);assert.equal(body.children.length,bodyCount);console.log("PASS held printer optional source fault retired actual full53 registry");rt.dispose();process.exit(0);}
 assert(first&&first.sourceOnly&&first.actualRouteHeld&&!first.actualGpuWriter&&first.slot.ordinal===48&&first.slot.band==="table");
 assert.equal(first.revision,rt.snapshot().revision);assert.equal(first.revision,lastDraw.revision);assert.equal(first.submitted,rt.snapshot().submitted);assert.equal(first.hostFloor,host().finalFloor);assert.equal(first.viewKey,rt.snapshot().viewAuthority.committed.authority.key);
 assert.equal(first.source.descriptor.name,"Rocket");assert(first.plan&&first.bytes<=67620&&first.sampling==="exact-current-frame");assert.equal(rt.sampleHeldPrinterSource(),null);assert.equal(heldPrinterStore.reads,1);assert.equal(heldPrinterStore.writes,1);
 function unchanged(q){const n=models.at(-1).snapshot();assert.equal(n.frames,q.frames);assert.equal(n.uploads,q.uploads);assert.equal(n.allocatedPixels,q.allocatedPixels);assert.equal(n.pages,q.pages);assert.equal(n.persistentScreens.crtUploads,q.persistentScreens.crtUploads);assert.equal(n.typedGestures.uploads,q.typedGestures.uploads);}
 unchanged(sourceBefore);assert.equal(body.children.length,bodyCount);assert.equal(ownerPending.size,timerCount);assert.equal(heldPrinterControl.handlers.size,0);
 tick(2);const activeBefore=models.at(-1).snapshot(),second=rt.sampleHeldPrinterSource();assert(second&&second.revision>first.revision&&second.source.clock.t>first.source.clock.t&&second.paint);unchanged(activeBefore);
 raw={w:390,h:844,dpr:2};rt.invalidateView();assert.equal(rt.sampleHeldPrinterSource(),null);await settled();verifyFloor();const resizedBefore=models.at(-1).snapshot(),resized=rt.sampleHeldPrinterSource();assert(resized&&resized.viewKey!==first.viewKey&&resized.plan&&resized.bytes<=67620);unchanged(resizedBefore);
 doc.set(true);assert.equal(rt.sampleHeldPrinterSource(),null);assert.equal(pending.size,0);time+=42*60000+100;doc.set(false);await settled();verifyFloor();
 const returned=rt.sampleHeldPrinterSource();assert(returned&&returned.source.descriptor.name==="Rocket"&&returned.source.descriptor.done&&returned.maskLease.claimed);assert.equal(heldPrinterAssets.length,1);assert.equal(heldPrinterStore.reads,1);assert.equal(heldPrinterStore.writes,1);
 onLost();assert.equal(rt.sampleHeldPrinterSource(),null);assert.equal(heldPrinterAssets[0].heldPrinterMaskSnapshot().bytes,0);assert.equal(rt.snapshot().status,"context-lost");
 assert(rt.restoreContext({type:"webglcontextrestored",isTrusted:true}));await waitFor(()=>rt.snapshot().status==="first-frame");assert.equal(rt.sampleHeldPrinterSource(),null);tick();await settled();verifyFloor();
 const recoveredBefore=models.at(-1).snapshot(),recovered=rt.sampleHeldPrinterSource();assert(recovered&&recovered.frameGeneration!==returned.frameGeneration&&recovered.source.descriptor.name==="Rocket"&&recovered.source.descriptor.done);unchanged(recoveredBefore);assert.equal(heldPrinterAssets.length,2);assert.equal(heldPrinterStore.reads,1);assert.equal(heldPrinterStore.writes,1);assert.equal(mounts,1);assert.equal(heldPrinterControl.handlers.size,0);assert(heldPrinterOps>0);
 assert.equal(errors.length,0);assert.equal(rt.snapshot().heldPrinterDiagnostic.samples,5);assert.equal(rt.snapshot().hitActions,0);
 rt.dispose();assert.equal(heldPrinterAssets[1].heldPrinterMaskSnapshot().bytes,0);assert.equal(pending.size,0);assert.equal(sourceLive,0);assert.equal(projectedLive,0);
 console.log("PASS held printer exact admitted full53 source",JSON.stringify({samples:5,ops:heldPrinterOps,first:{revision:first.revision,wallMs:first.wallMs,bytes:first.bytes},second:{revision:second.revision,wallMs:second.wallMs,bytes:second.bytes},resized:{revision:resized.revision,bytes:resized.bytes},returned:{generation:returned.frameGeneration,done:returned.source.descriptor.done},recovered:{generation:recovered.frameGeneration,done:recovered.source.descriptor.done},registryLeases:2,jobReads:heldPrinterStore.reads,jobWrites:heldPrinterStore.writes,actualRouteHeld:true,actualRasterHeld:true,actualWriter:false}));
 process.exit(0);
}
const button=body.children.find(x=>x.className==="world-cat-action");assert(button);
const bootLiveCalls=liveGuardCalls;assert(bootLiveCalls>=2);tick(3);assert.equal(liveGuardCalls,bootLiveCalls,"Live guard must not run on ordinary frames");
if(process.env.NATIVE_MOUNTED_PROFILE_CASE){
 const prof=()=>rt.snapshot().eventProfile;const rows=()=>prof()?.samples??[];
 const count=()=>rows().length;
 const digest=()=>({revision:rt.snapshot().revision,submitted:rt.snapshot().submitted,hitActions:rt.snapshot().hitActions,ingress:rt.snapshot().viewAuthority.ingressAccepted,publication:host().publications,owner:host().arbiter.owner,mailOpen:md.open,dailyOpen:dd.open,storageReads:storage.reads,storageWrites:storage.calls.length,callbacks:rt.snapshot().scheduler.callbacks,requests:rt.snapshot().scheduler.requested,liveGuardCalls});
 const samples=[];
 function checkpoint(label){samples.push({label,...digest()});}
 function expect(kind,action,phases){if(!profileMode){assert.equal(prof(),undefined);return;}const row=rows().at(-1);assert.equal(row.kind,kind);assert.equal(row.action,action);assert.equal(row.outcome,"submitted");assert.equal(row.submitScope,"CPU-submit-proxy");for(const name of phases)assert(row.phases[name]?.count>0,JSON.stringify({kind,action,name,row}));assert(Number.isFinite(row.acceptedRevision));assert(row.submitRevision>=row.acceptedRevision);}
 click(button);assert(md.open);tick(3);expect("mailbox","open",["legacy-notice","mailbox-show","draft-render","show-modal","compose","gpu-submit"]);checkpoint("mail-open");
 // Independent storage work and fresh source draft actions cannot borrow an open token.
 const oldCount=count();click(elements.get("#write"));type(1,"private-test-contents");emit(win,"storage",{key:null});tick(2);assert.equal(count(),oldCount);assert(md.open);checkpoint("mail-draft");
 click(elements.get("#close"));settleClose();await Promise.resolve();tick(3);assert(!md.open);expect("mailbox","close",["close-modal","compose","gpu-submit"]);checkpoint("mail-close");
 // Raw duplicate or stale button attempts after accepted source close do not open.
 const n=count();emit(button,"click",{timeStamp:mountedPort.finalPublicationFloor()-1});emit(button,"click",{isTrusted:false});assert(!md.open);assert.equal(count(),n);
 trigger.hover=true;click(trigger);assert(dd.open);tick(3);expect("dailyDive","open",["show-modal","position-menu","guide-open","splash-launch","compose","gpu-submit"]);checkpoint("daily-open");
 click(game);runOwnerTimers();settleClose();await Promise.resolve();tick(3);assert(!dd.open);expect("dailyDive","close",["close-cleanup","close-modal","compose","gpu-submit"]);checkpoint("daily-link-close");
 function rawScene(type,x,y){time+=.001;return {type,isTrusted:true,isPrimary:true,pointerType:"mouse",pointerId:1,button:0,buttons:type==="pointerdown"?1:0,clientX:x,clientY:y,timeStamp:time,relatedTarget:null};}
 raw={w:390,h:844,dpr:2};rt.invalidateView();await settled();verifyFloor();
 const x=590.5,y=292.5;
 let e=rawScene("pointermove",x,y);assert(rt.handlePointer(e,rt.inputIngress.receive(e,"scene")));assert(!rt.handlePointer(e,rt.inputIngress.receive(e,"scene")));tick(2);
 const hits=rt.snapshot().hitActions;
 for(const type of ["pointerdown","pointerup","click"]){e=rawScene(type,x,y);assert(rt.handlePointer(e,rt.inputIngress.receive(e,"scene")));}
 tick(3);assert.equal(rt.snapshot().hitActions,hits,"Original reduced-motion library has no activation");if(profileMode){const q=rows().at(-1);assert(q.kind==="journal"&&q.outcome==="canceled");}
 profileJournalMotion=true;tick(2);
 for(const type of ["pointerdown","pointerup","click"]){e=rawScene(type,x,y);assert(rt.handlePointer(e,rt.inputIngress.receive(e,"scene")));}
 tick(3);assert.equal(rt.snapshot().hitActions,hits+1);expect("journal","toggle",["action","library-advance","library-snapshot","compose","gpu-submit"]);checkpoint("journal-toggle");profileJournalMotion=false;
 // A new accepted action canceled by actual view lock/park has no stale submit.
 click(button);assert(md.open);raw={w:1920,h:1080,dpr:1};rt.invalidateView();await settled();verifyFloor();tick(2);if(profileMode){const q=prof();assert.equal(q.pending.length,0);const dropped=q.samples.at(-1);assert.equal(dropped.kind,"mailbox");assert.equal(dropped.outcome,"canceled");assert(!JSON.stringify(q).includes("private-test-contents"));}
 checkpoint("resize-canceled");
 console.log("PROFILE_PARITY "+JSON.stringify(samples));console.log(JSON.stringify({sourceOnly:true,eventProfile:profileMode,samples:rows().map(x=>({kind:x.kind,action:x.action,outcome:x.outcome})),fullSlots:53,releaseQualified:false}));rt.dispose();assert.equal(uiDisposes,1);process.exit(0);
}
const fault=process.env.NATIVE_HOST_GUARD_FAULT;
if(fault){
 click(button);assert(md.open);tick(2);click(elements.get("#write"));storage.fail=true;type(1,"Guarded draft");type(2,"Keep me");fields[1].focus();fields[1].setSelectionRange(1,4,"backward");
 const before=rt.snapshot(),beforePub=host().publications,writes=storage.calls.length;
 if(fault==="loss"||fault==="geometry"){
  // Actual original field focus restoration is fallible work between
  // initial guard acceptance and final shared publication. Fault only
  // after the backend full frame was accepted, before seals publish.
  fields[1].onFocus=()=>{fields[1].onFocus=null;if(fault==="loss")currentGl.isContextLost=()=>true;else raw={w:391,h:844,dpr:2};};
  raw={w:390,h:844,dpr:2};rt.invalidateView();await waitFor(()=>rt.snapshot().status==="renderer-held");
  assert(host().terminal&&md.open&&md.inert);assert.equal(host().publications,beforePub);assert.equal(rt.snapshot().viewAuthority.ingressBoundary,null);assert.equal(rt.snapshot().viewAuthority.ingressAccepted,before.viewAuthority.ingressAccepted);
  assert.equal(fields[1].value,"Guarded draft");assert.equal(fields[2].value,"Keep me");assert.equal(storage.calls.length,writes);assert.equal(uiDisposes,0);assert.equal(mounts,1);assert(!rt.restoreContext({type:"webglcontextrestored",isTrusted:true}));assert.equal(sourceLive,0);assert.equal(projectedLive,0);
 }else if(fault==="after-floor"){
  // No resize signal yet: a new direct owner event sees invalid geometry,
  // initiates the existing view transaction and cannot close the draft.
  raw={w:390,h:844,dpr:2};assert(click(elements.get("#close")).defaultPrevented);await settled();verifyFloor();assert(md.open&&fields[1].value==="Guarded draft");
  const published=host().publications,ingress=rt.snapshot().viewAuthority.ingressAccepted;
  // Synchronous loss becomes visible AFTER the accepted final floor but
  // before the native context-lost event. No direct owner input admitted.
  currentGl.isContextLost=()=>true;assert(type(1,"Forbidden after loss").defaultPrevented);assert(click(elements.get("#close")).defaultPrevented);assert(md.open&&fields[1].value==="Guarded draft");assert.equal(storage.calls.length,writes);assert.equal(rt.snapshot().viewAuthority.ingressAccepted,ingress);
  onLost();assert.equal(rt.snapshot().status,"context-lost");assert(mountedPort.ownerRecoveryAllowed());assert(md.open&&md.inert);assert.equal(host().publications,published);assert.equal(rt.snapshot().viewAuthority.ingressBoundary,null);
  assert(rt.restoreContext({type:"webglcontextrestored",isTrusted:true}));await waitFor(()=>rt.snapshot().status==="first-frame");tick();await settled();verifyFloor();assert(md.open&&!md.inert&&fields[1].value==="Guarded draft");assert.equal(mounts,1);assert.equal(uiDisposes,0);assert.equal(registries,2);
 }else assert.fail("Unknown guard fault");
 console.log(JSON.stringify({sourceOnly:true,actualMountedOwners:true,fullSlots:53,fault,host:host().phase,publications:host().publications,liveGuardCalls,browserQualified:false}));rt.dispose();assert.equal(uiDisposes,1);process.exit(0);
}
const rawMove=emit(stage,"pointermove",{isPrimary:true});assert(rt.snapshot().queuedInput>0);const accepted=rt.snapshot().viewAuthority.ingressAccepted;for(const h of stage.handlers.get("pointermove"))h.f(rawMove);assert.equal(rt.snapshot().viewAuthority.ingressAccepted,accepted);assert.equal(rt.inputIngress.receive(rawMove,"scene"),null);tick(2);

// Actual original Daily link accepted before a view request. Only old
// completion is serviced; no new direct click or scene movement can enter.
trigger.hover=true;click(trigger);assert(dd.open);tick(2);click(game);assert.equal(game.links,1);raw={w:390,h:844,dpr:2};rt.invalidateView();await waitFor(()=>rt.snapshot().viewAuthority.deferred);const old=rt.snapshot();assert(click(game).defaultPrevented);assert.equal(game.links,1);assert.equal(rt.inputIngress.receive(emit(stage,"pointermove"),"scene"),null);runOwnerTimers();settleClose();await Promise.resolve();const beforeService=rt.snapshot();
if(pending.size)tick();await Promise.resolve();
assert(!dd.open);await settled();verifyFloor();assert.equal(models[0].snapshot().privateResponsiveAtlas.activeMode,"projected");
raw={w:1920,h:1080,dpr:1};rt.invalidateView();await settled();verifyFloor();assert.equal(models[0].snapshot().privateResponsiveAtlas.activeMode,"linear");

// Actual mounted memory-only mailbox and original accepted composition.
// Cancel a delayed projected replacement back to the same committed view.
click(button);assert(md.open);tick(2);click(elements.get("#write"));storage.fail=true;type(1,"Original draft");type(2,"Keep me");fields[1].focus();fields[1].setSelectionRange(1,4,"backward");emit(fields[1],"compositionstart");const writes=storage.calls.length,oldLayout=host().layoutCount,oldStatic=models[0].snapshot().privateResponsiveAtlas.acceptedWrites;
deferFetch=true;raw={w:390,h:844,dpr:2};rt.invalidateView();await waitFor(()=>rt.snapshot().viewAuthority.deferred);assert(host().phase==="deferred"&&md.open);assert(type(2,"Fresh edit").defaultPrevented);assert(click(elements.get("#close")).defaultPrevented);assert.equal(fields[2].value,"Keep me");
emit(fields[1],"compositionend");assert(!type(1,"Final IME input","insertFromComposition").defaultPrevented);await Promise.resolve();await Promise.resolve();await waitFor(()=>!!releaseFetch);assert(host().phase==="locked");const heldRevision=rt.snapshot().revision,heldSubmitted=rt.snapshot().submitted;raw={w:1920,h:1080,dpr:1};rt.invalidateView();await new Promise(setImmediate);releaseFetch();await settled();verifyFloor();assert.equal(models[0].snapshot().privateResponsiveAtlas.acceptedWrites,oldStatic);assert.equal(host().layoutCount,oldLayout+1);assert(md.open&&fields[1].value==="Final IME input"&&fields[2].value==="Keep me");assert.equal(rt.snapshot().revision,heldRevision);assert.equal(rt.snapshot().submitted,heldSubmitted+1);assert.equal(mounts,1);assert.equal(uiDisposes,0);
deferFetch=false;releaseFetch=null;raw={w:390,h:844,dpr:2};rt.invalidateView();await settled();verifyFloor();assert(md.open&&fields[1].value==="Final IME input");assert.equal(models[0].snapshot().privateResponsiveAtlas.activeMode,"projected");

// Same-view park/return preserves original mounted owner and static pages.
// No scene callback or submit while hidden, one fresh generation on return.
const beforeHidden=rt.snapshot(),staticBefore=models[0].snapshot().privateResponsiveAtlas.acceptedWrites,layoutBefore=host().layoutCount;
doc.set(true);assert.equal(pending.size,0);assert.equal(rt.snapshot().submitted,beforeHidden.submitted);assert.equal(host().phase,"locked");assert(md.open);doc.set(false);await settled();verifyFloor();assert.equal(models[0].snapshot().privateResponsiveAtlas.acceptedWrites,staticBefore);assert.equal(host().layoutCount,layoutBefore+1);assert.equal(mounts,1);assert.equal(uiDisposes,0);assert(md.open);

// Clean GPU-only loss can recover with the exact same mounted owners.
onLost();assert.equal(rt.snapshot().status,"context-lost");assert(mountedPort.ownerRecoveryAllowed());assert(md.open&&md.inert);assert(rt.restoreContext({type:"webglcontextrestored",isTrusted:true}));await waitFor(()=>rt.snapshot().status==="first-frame");tick();await settled();verifyFloor();assert.equal(registries,2);assert.equal(mounts,1);assert.equal(uiDisposes,0);assert(md.open&&!md.inert&&fields[1].value==="Final IME input");assert.equal(models[1].snapshot().allocatedPixels,17777160);

// An actual stale noncancelable owner mutation is terminal, not clean GPU
// loss. Draft remains mounted and cannot be silently saved or remounted.
const writeCount=storage.calls.length;fields[1].value="Unexpected stale text";emit(fields[1],"input",{timeStamp:mountedPort.finalPublicationFloor()-1,cancelable:false});assert.equal(rt.snapshot().status,"renderer-held");assert(host().terminal&&md.open&&md.inert);assert.equal(fields[1].value,"Unexpected stale text");assert.equal(storage.calls.length,writeCount);assert.equal(uiDisposes,0);assert(!rt.restoreContext({type:"webglcontextrestored",isTrusted:true}));assert.equal(pending.size,0);assert.equal(sourceLive,0);assert.equal(projectedLive,0);
console.log(JSON.stringify({sourceOnly:true,fullSlots:assembly.fixture.slotKeys.length,textureCount:55,atlasPixels:17777160,registries,mounts,uiDisposes,fetches,oldCompletionDeferred:true,finalHostFloor:true,actualMountedOwners:true,terminalDraftRetained:true,browserQualified:false}));rt.dispose();assert.equal(uiDisposes,1);
