// Source-only private combined53 active-generation backend. Real registry and packed backend, fake GL/bitmap; no runtime or DOM wiring.
import assert from "node:assert/strict";import fs from "node:fs";import crypto from "node:crypto";
import {createNativeAssetRegistry,claimNativeVerifiedPlateBorrow} from "../labs/world/native-asset-registry.js";
import {createMultiRegionAssembly} from "../labs/world/native-multi-region.js";
import {extendNativePondAssembly} from "../labs/world/native-pond-assembly.js";
import {extendNativeOriginalAmbientAssembly} from "../labs/world/native-original-ambient.js";
import {createOrderedGpuBackend} from "../labs/world/gpu-packed-backend.js";
import {planDenseImmutableTexturePages} from "../labs/world/gpu-dense-immutable-atlas.js";
import {NATIVE_PLATES,NATIVE_ASSET_ALIASES,C75_MANIFEST_SHA} from "../labs/world/native-asset-contract.js";
import {createNativeScenePlan} from "../labs/world/native-scene-order.js";
import {measurePrivateBootView,createPrivateBootViewGuard,transformPrivateBootProjection,preparePrivateBootProjection} from "../labs/world/native-static-projected-boot.js";
import {planProjectedStaticPlates} from "../labs/world/native-static-projected-plates.js";
const sha=b=>crypto.createHash("sha256").update(b).digest("hex"),manRaw=fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json"),manifest=JSON.parse(manRaw),rows=new Map(manifest.files.map(r=>[r.destination,r]));
assert.equal(sha(manRaw),C75_MANIFEST_SHA);
const gRoot="labs/world/art/native-mailbox-glyphs/",gRaw=fs.readFileSync(gRoot+"manifest.json"),glyphs=JSON.parse(gRaw).glyphs;
const map=JSON.parse(fs.readFileSync(rows.get("test/world.json").source));
const assembly=extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true}),map),map);
assert.equal(assembly.fixture.slotKeys.length,51);
const fixture={id:assembly.fixture.id,inputKeys:assembly.fixture.inputKeys,effects:assembly.fixture.effects,hooks:assembly.fixture.hooks},bind=table=>Object.fromEntries(Object.entries(table).map(([k,b])=>[k,{...b,emit(){}}]));
// Exact 54 inputs with deliberately sprite-only GPU mock; the complete 51-slot
// provider command stream is independently checked by coherent-source below.
const request={fixture:{...fixture,id:"exact54-private-boot-source-mock",effects:[],hooks:[]},effects:{},hooks:{},capabilities:["sprite"]};
const dimBySHA=new Map(manifest.files.filter(r=>r.dimensions).map(r=>[r.sha256,r.dimensions]));for(const [k,r]of Object.entries(glyphs))dimBySHA.set(r.sha256,r.size);
const sizes=Object.fromEntries(assembly.fixture.inputKeys.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture").map(k=>[k,NATIVE_ASSET_ALIASES[k].supplemental?glyphs[k].size:rows.get(NATIVE_ASSET_ALIASES[k].path).dimensions]));
const atlas=planDenseImmutableTexturePages(sizes,{includeBlossom:true,maxPixels:20000000,maxPages:2});
const view=measurePrivateBootView({w:390,h:844,dpr:2}).view,plan=planProjectedStaticPlates(map,atlas,view);
assert.equal(plan.projectedPixels,794697);assert.equal(plan.partCount,12);
const ids=new Set(NATIVE_PLATES);
let sourceLive=0,sourceCloses=0,sourceCount=0,projectedLive=0,projectedCloses=0,projectedCount=0;
let sourceObjects=new Set(),projectedObjects=new Set();
function bitmap(width,height,projected){
 let closed=false,id={width,height,close(){assert(!closed,"duplicate close");closed=true;if(projected){projectedLive--;projectedCloses++;}else{sourceLive--;sourceCloses++;}},isClosed:()=>closed};
 if(projected){projectedLive++;projectedCount++;projectedObjects.add(id);}else{sourceLive++;sourceCount++;sourceObjects.add(id);}
 return id;
}
globalThis.createImageBitmap=async (blob,options)=>{assert.deepEqual(options,{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});const hash=sha(Buffer.from(await blob.arrayBuffer())),dim=dimBySHA.get(hash);assert(dim,"only exact frozen source bytes decode");return bitmap(...dim,false);};
globalThis.OffscreenCanvas=class{constructor(w,h){this.width=w;this.height=h;}getContext(t,o){assert.equal(t,"2d");assert.deepEqual(o,{alpha:true});return {setTransform(){},drawImage(){}};}transferToImageBitmap(){return bitmap(this.width,this.height,true);}};
function registry(opt=true){
 return createNativeAssetRegistry({stageRoot:"http://127.0.0.1/stage/",manifestURL:"frozen-art-manifest.json",mailboxRoot:"http://127.0.0.1/stage/test/mail-glyphs/",hidden:()=>false,visibilityTarget:new EventTarget(),privateProjectionBorrow:opt,fetchBytes:async url=>{
  const p=new URL(url).pathname.replace(/^\/stage\//,"");
  if(p==="frozen-art-manifest.json")return manRaw;
  if(p==="test/mail-glyphs/manifest.json")return gRaw;
  if(p.startsWith("test/mail-glyphs/"))return fs.readFileSync(gRoot+p.split("/").at(-1));
  const row=rows.get(p);assert(row,p);return fs.readFileSync(row.source);
 }});
}
assert.throws(()=>createNativeAssetRegistry({privateProjectionBorrow:true,decode:()=>{}}),/default source decode/);
assert.throws(()=>claimNativeVerifiedPlateBorrow({}, {}, {}, {}),/verified plate borrow/);
function fakeGL({throwWrite=0,errorAfter=0}={}){
 let next=0,bind=null,target=null,glError=false,throwAt=throwWrite,errorAt=errorAfter,drawError=false,guardCount=0;const alloc=[],writes=[],draws=[],deleted=[];
 const constants={MAX_TEXTURE_SIZE:1,WEBGL_lose_context:2,NO_ERROR:0,TEXTURE_2D:3,RGBA:4,UNSIGNED_BYTE:5,SCISSOR_TEST:6,TRIANGLES:7};
 const api={...constants,isContextLost:()=>false,getParameter:p=>p===1?4096:16,getError(){guardCount++;if(glError){glError=false;return 1282;}return 0;},
 createTexture:()=>({id:++next}),bindTexture(t,p){bind=p;},texImage2D(t,l,i,w,h){alloc.push({page:bind,w,h});},
 texSubImage2D(t,l,x,y,f,ty,im){assert(!im.isClosed());writes.push({page:bind,x,y,w:im.width,h:im.height,image:im});if(writes.length===throwAt)throw Error("mock write failure");if(writes.length===errorAt)glError=true;},
 createProgram:()=>({}),createShader:()=>({}),getShaderParameter:()=>true,getProgramParameter:()=>true,getAttribLocation:()=>0,getUniformLocation:()=>({}),
 createVertexArray:()=>({}),createBuffer:()=>({}),getExtension:()=>({loseContext(){}}),
 drawArraysInstanced(...a){draws.push(a);if(drawError){glError=true;drawError=false;}},deleteTexture(o){deleted.push(o);}
 };
 const gl=new Proxy(api,{get(o,k){if(k in o)return o[k];if(typeof k==="string"&&k.toUpperCase()===k)return 100+String(k).length;return ()=>{};}});
 const canvas=new EventTarget();canvas.width=view.width;canvas.height=view.height;
 return {gl,canvas,alloc,writes,draws,deleted,failWrite:n=>{throwAt=writes.length+n;},errorWrite:n=>{errorAt=writes.length+n;},failDraw:()=>{drawError=true;},guards:()=>guardCount};
}
const shapeFactory=()=>({upload(){return 0;},dispose(){}});
const build=(a,x,h,privateConfig)=>createOrderedGpuBackend(h.canvas,x.images,x.sizes,{preflight:()=>({ok:true,gl:h.gl,renderer:"mock"}),hidden:x.hidden,maxCommands:assembly.maxCommands,maxPixels:20000000,denseImmutableAtlas:true,denseImmutableBlossom:true,shapeFactory,...(privateConfig===null?{}:{privateBootProjection:privateConfig})});
const rq=([x,y,w,h])=>[x,y,x+w,y,x,y+h,x+w,y+h];
const staticCommands=[{key:"sky",source:[0,0,1344,756],quad:rq([0,0,1344,756]),alpha:1,parentLocal:null},...createNativeScenePlan(map).filter(s=>ids.has(s.id)).map(s=>{const r=plan.rows.find(r=>r.id===s.id);return {key:r.id,source:[0,0,...r.sizes],quad:rq(r.rect),alpha:1,parentLocal:null};})];

globalThis.Path2D=class{constructor(){}};
const request55={...request,fixture:{...request.fixture,id:"exact55-private-active-generation",inputKeys:[...request.fixture.inputKeys,"deskMonitors"]},capabilities:["sprite","native-monitor-raster"]};
const mobile=measurePrivateBootView({w:390,h:844,dpr:2}),desktop=measurePrivateBootView({w:1920,h:1080,dpr:1}),desktop2=measurePrivateBootView({w:1600,h:1000,dpr:1}),mobileAuthority=measurePrivateBootView({w:390,h:844,dpr:2,visual:[390,844,1.1,0,0]});
assert.equal(mobile.view.width,780);assert.notEqual(mobileAuthority.key,mobile.key);assert.deepEqual(mobileAuthority.view,mobile.view);
const reports=[];
async function setup(initial,{holdFetch=false}={}){
 const reg=registry(true),assets=await reg.load(request55),m=assets.json("worldMap"),h=fakeGL();h.canvas.width=initial.view.width;h.canvas.height=initial.view.height;let release=null,reacquires=0,monitor=null;
 const fetchBytes=async (path,{signal}={})=>{reacquires++;const row=rows.get(path);assert(row,path);const b=fs.readFileSync(row.source);if(holdFetch&&!release)await new Promise(r=>{release=r;});return b;};
 const manifestCopy=Buffer.from(manRaw);const gpu=assets.upload(x=>{monitor=x.images.deskMonitors;const g=createOrderedGpuBackend(h.canvas,x.images,x.sizes,{preflight:()=>({ok:true,gl:h.gl,renderer:"source mock"}),hidden:x.hidden,maxCommands:assembly.maxCommands,maxPixels:20000000,denseImmutableAtlas:true,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,retainTexture:x.retainTexture,nativeTargets:{"desk-monitors-target":{width:514,height:191,stencil:false,raster:true}},shapeFactory,enableStencilScopes:true,batchedNativeStrokes:true,analyticSingleSpriteClips:true,privateResponsiveProjection:{token:x.verifiedProjectionBorrow,map:m,measurement:initial,manifestBytes:manifestCopy,fetchBytes}});
  assert(g.ok,g.reason);return g;});
 manifestCopy.fill(0);const port=gpu.privateResponsiveAtlas;assert(port);assert.deepEqual(Object.keys(port).sort(),["begin","discard","drain","needsWrites","planFor","prepare","retire","snapshot"].sort());assert.equal(gpu.snapshot().uploads,55);assert.equal(gpu.snapshot().allocatedPixels,17777160);assert.equal(gpu.snapshot().pages,2);assert.equal(gpu.snapshot().strokeBatch.bufferBytes,13312);assert(gpu.snapshot().analyticSingleSpriteClip.enabled);assert.equal(assets.snapshot().retainedBitmaps,1);assert.equal(sourceLive,1);assert(!monitor.isClosed());assert.equal(projectedLive,0);
 const present=(meas,commands=staticCommands)=>{h.canvas.width=meas.view.width;h.canvas.height=meas.view.height;return gpu.draw(commands,meas.view.projection,meas.view.rects);};
 assert.equal(port.snapshot().activeKey,null);assert.equal(port.snapshot().pendingKey,initial.key);assert.equal(present(initial),true);assert.equal(port.snapshot().activeKey,initial.key);assert.equal(port.snapshot().pendingKey,null);
 return {reg,assets,h,gpu,port,monitor,present,reacquires:()=>reacquires,release:()=>release?.(),waiting:()=>!!release,cleanup(){reg.dispose();assert(monitor.isClosed());assert.equal(sourceLive,0);assert.equal(projectedLive,0);}};
}
const a=await setup(desktop),pa=a.port;assert.equal(pa.snapshot().activeMode,"linear");assert.equal(a.h.writes.length,55);assert.equal(a.h.alloc.length,2);
let linear=pa.planFor(desktop2);assert.equal(linear.mode,"linear");assert(!pa.needsWrites(linear));const guard0=a.h.guards();assert(pa.begin(linear));assert.equal(a.h.guards(),guard0);assert.equal(pa.snapshot().activeKey,desktop.key);assert.equal(pa.snapshot().pendingKey,desktop2.key);assert.equal(a.present(desktop2),true);assert.equal(a.h.guards(),guard0+1);assert.equal(a.h.writes.length,55);assert.equal(pa.snapshot().zeroWritePresents,1);assert.equal(a.reacquires(),0);
let low=pa.planFor(mobile);assert.equal(low.mode,"projected");assert(pa.needsWrites(low));assert.throws(()=>pa.begin({...low}),/foreign generation plan/);
const token=await pa.prepare(low);assert.deepEqual(Object.keys(token),[]);assert.equal(a.reacquires(),9);assert.equal(sourceLive,1);assert.equal(projectedLive,12);const before=a.h.writes.length;
assert.throws(()=>pa.begin(low,{}),/foreign or reused/);assert.equal(a.h.writes.length,before);
const guard1=a.h.guards();assert(pa.begin(low,token));assert.equal(a.h.guards(),guard1+2);assert.equal(pa.snapshot().activeKey,desktop2.key);assert.equal(pa.snapshot().pendingKey,mobile.key);assert.equal(pa.snapshot().attemptedWrites,12);assert.equal(pa.snapshot().acceptedWrites,0);assert.equal(projectedLive,0);assert.equal(sourceLive,1);assert.equal(a.h.writes.length,before+12);assert(!a.monitor.isClosed());assert.equal(a.present(mobile),true);assert.equal(a.h.guards(),guard1+3);assert.equal(pa.snapshot().activeKey,mobile.key);assert.equal(pa.snapshot().acceptedWrites,12);assert.equal(pa.snapshot().acceptedPixels,794697);
const sameGeometry=pa.planFor(mobileAuthority);assert.notEqual(sameGeometry.viewKey,low.viewKey);assert.equal(sameGeometry.generationKey,low.generationKey);assert(!pa.needsWrites(sameGeometry));assert(pa.begin(sameGeometry));assert(a.present(mobileAuthority));assert.equal(pa.snapshot().acceptedWrites,12);assert.equal(a.reacquires(),9);
const warm=pa.planFor(mobileAuthority);assert(!pa.needsWrites(warm));assert(pa.begin(warm));assert(a.present(mobileAuthority));assert.equal(pa.snapshot().zeroWritePresents,3);assert.equal(a.reacquires(),9);
let full=pa.planFor(desktop);assert(pa.needsWrites(full));assert.throws(()=>pa.begin(full,token),/foreign or reused/);let tok=await pa.prepare(full);assert.equal(sourceLive,10);assert(pa.begin(full,tok));assert.equal(sourceLive,1);assert.equal(pa.snapshot().acceptedWrites,12);assert(a.present(desktop));assert.equal(pa.snapshot().acceptedWrites,21);assert.equal(pa.snapshot().acceptedPixels,794697+6902860);assert.equal(a.reacquires(),18);assert.equal(a.h.alloc.length,2);assert.equal(a.gpu.snapshot().uploads,55);reports.push({case:"linear→linear→projected→authority-only→warm→linear",stats:pa.snapshot(),reacquires:a.reacquires()});a.cleanup();
for(const fault of ["second-write-throw","queued-upload-error","full-draw-guard","wrong-pending-view","foreign-projected-reference"]){
 const b=await setup(desktop),port=b.port,p=port.planFor(mobile),token=await port.prepare(p);
 if(fault==="second-write-throw"){b.h.failWrite(2);assert.throws(()=>port.begin(p,token),/mock write failure/);assert.equal(port.snapshot().attemptedWrites,2);assert.equal(port.snapshot().driverWrites,1);}
 else if(fault==="queued-upload-error"){b.h.errorWrite(2);assert.throws(()=>port.begin(p,token),/post-mutation/);assert.equal(port.snapshot().attemptedWrites,12);}
 else {assert(port.begin(p,token));assert.equal(port.snapshot().acceptedWrites,0);
  if(fault==="full-draw-guard"){b.h.failDraw();assert.throws(()=>b.present(mobile),/full draw GL guard/);}
  else if(fault==="wrong-pending-view")assert.throws(()=>b.present(desktop),/differs from measured/);
  else assert.throws(()=>b.present(mobile,[...staticCommands,{kind:"avatar-depth",commands:[{key:"base-0"}]}]),/projected texture reference/);
 }
 assert(port.snapshot().invalid);assert.equal(port.snapshot().activeKey,null);assert.equal(port.snapshot().pendingKey,null);assert.equal(port.snapshot().acceptedWrites,0);const n=b.h.draws.length;assert.throws(()=>b.present(desktop),/owner unavailable/);assert.equal(b.h.draws.length,n);assert.equal(sourceLive,1);assert.equal(projectedLive,0);
 reports.push({case:fault,stats:port.snapshot()});b.cleanup();
}
const c=await setup(mobile,{holdFetch:true});assert.equal(c.port.snapshot().activeMode,"projected");assert.equal(c.h.writes.length,58);let pendingPlan=c.port.planFor(desktop),work=c.port.prepare(pendingPlan);for(let i=0;i<100&&!c.waiting();i++)await new Promise(setImmediate);assert(c.waiting());c.port.retire();let drained=false;const drain=c.port.drain().then(()=>{drained=true;});await new Promise(setImmediate);assert.equal(drained,false);c.release();await assert.rejects(work,/canceled|hidden|closed|owner unavailable/);await drain;assert(drained);assert.equal(c.port.snapshot().closed,true);assert.equal(c.h.writes.length,58);assert.equal(sourceLive,1);c.cleanup();
const d=await setup(mobile);assert.equal(d.h.writes.length,58);assert.throws(()=>d.port.begin(pendingPlan),/foreign generation plan/);assert.equal(d.h.writes.length,58);d.cleanup();

// A prepared generation canceled by the owning view/visibility gate is
// closed immediately. A park during delayed source fetch drains before warm
// same-key full guard, retaining only the original monitor bitmap.
const parked=await setup(mobile,{holdFetch:true});const pv=parked.port.planFor(desktop),pendingFetch=parked.port.prepare(pv);for(let i=0;i<100&&!parked.waiting();i++)await new Promise(setImmediate);assert(parked.waiting());parked.gpu.parkTargets();assert.equal(parked.port.snapshot().activeKey,mobile.key);assert.equal(parked.port.snapshot().invalid,false);let parkDrained=false;const pd=parked.port.drain().then(()=>{parkDrained=true;});await new Promise(setImmediate);assert(!parkDrained);parked.release();await assert.rejects(pendingFetch,/canceled|hidden|closed|owner unavailable/);await pd;assert(parkDrained);assert.equal(sourceLive,1);const pw=parked.port.planFor(mobile);assert(parked.port.begin(pw));assert(parked.present(mobile));assert.equal(parked.h.writes.length,58);parked.cleanup();
const canceled=await setup(desktop),cp=canceled.port.planFor(mobile),abort=new AbortController(),ct=await canceled.port.prepare(cp,{signal:abort.signal});assert.equal(projectedLive,12);abort.abort();assert.equal(projectedLive,0);assert.equal(canceled.port.snapshot().prepared,false);assert.throws(()=>canceled.port.begin(cp,ct),/foreign or reused/);assert.equal(canceled.h.writes.length,55);assert.equal(canceled.port.snapshot().activeKey,desktop.key);canceled.cleanup();
assert.equal(sourceLive,0);assert.equal(projectedLive,0);assert.equal(sourceCount,sourceCloses);assert.equal(projectedCount,projectedCloses);
console.log(JSON.stringify({sourceOnly:true,actualBrowser:false,releaseQualified:false,fullWorld:false,monitorRetained:true,atlasPixels:17777160,pages:2,strokeVboBytes:13312,retiredDecodeDrained:true,parkedDecodeDrained:true,canceledPreparedClosed:true,defensiveManifestCopy:true,reports},null,2));
