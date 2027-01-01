// Source-only verified borrow, exact in-slot writes, fail-closed boot guard.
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
 let next=0,bind=null,target=null,glError=false;const alloc=[],writes=[],draws=[],deleted=[];
 const constants={MAX_TEXTURE_SIZE:1,WEBGL_lose_context:2,NO_ERROR:0,TEXTURE_2D:3,RGBA:4,UNSIGNED_BYTE:5,SCISSOR_TEST:6,TRIANGLES:7};
 const api={...constants,isContextLost:()=>false,getParameter:p=>p===1?4096:16,getError(){if(glError){glError=false;return 1282;}return 0;},
 createTexture:()=>({id:++next}),bindTexture(t,p){bind=p;},texImage2D(t,l,i,w,h){alloc.push({page:bind,w,h});},
 texSubImage2D(t,l,x,y,f,ty,im){assert(!im.isClosed());writes.push({page:bind,x,y,w:im.width,h:im.height,image:im});if(writes.length===throwWrite)throw Error("mock write failure");if(writes.length===errorAfter)glError=true;},
 createProgram:()=>({}),createShader:()=>({}),getShaderParameter:()=>true,getProgramParameter:()=>true,getAttribLocation:()=>0,getUniformLocation:()=>({}),
 createVertexArray:()=>({}),createBuffer:()=>({}),getExtension:()=>({loseContext(){}}),
 drawArraysInstanced(...a){draws.push(a);},deleteTexture(o){deleted.push(o);}
 };
 const gl=new Proxy(api,{get(o,k){if(k in o)return o[k];if(typeof k==="string"&&k.toUpperCase()===k)return 100+String(k).length;return ()=>{};}});
 const canvas=new EventTarget();canvas.width=view.width;canvas.height=view.height;
 return {gl,canvas,alloc,writes,draws,deleted};
}
const shapeFactory=()=>({upload(){return 0;},dispose(){}});
const build=(a,x,h,privateConfig)=>createOrderedGpuBackend(h.canvas,x.images,x.sizes,{preflight:()=>({ok:true,gl:h.gl,renderer:"mock"}),hidden:x.hidden,maxCommands:assembly.maxCommands,maxPixels:20000000,denseImmutableAtlas:true,denseImmutableBlossom:true,shapeFactory,...(privateConfig===null?{}:{privateBootProjection:privateConfig})});
const rq=([x,y,w,h])=>[x,y,x+w,y,x,y+h,x+w,y+h];
const staticCommands=[{key:"sky",source:[0,0,1344,756],quad:rq([0,0,1344,756]),alpha:1,parentLocal:null},...createNativeScenePlan(map).filter(s=>ids.has(s.id)).map(s=>{const r=plan.rows.find(r=>r.id===s.id);return {key:r.id,source:[0,0,...r.sizes],quad:rq(r.rect),alpha:1,parentLocal:null};})];
const tests=[],results=[];
async function run(mode,opts={}){
 const reg=registry(mode==="projected"),assets=await reg.load(request),exactMap=assets.json("worldMap"),h=fakeGL(opts);let tok,ims,ss,backend,error;
 try{backend=assets.upload(x=>{
  tok=x.verifiedProjectionBorrow;ims=x.images;ss=x.sizes;if(mode==="linear")assert.equal(tok,undefined);else assert(tok);
  assert.equal(sourceLive,54);const pc=mode==="projected"?{token:tok,map:opts.foreignMap?structuredClone(exactMap):exactMap,view}:null;
  const g=build(assets,x,h,pc);backend=g;
  if(g.ok){assert.equal(projectedLive,0);assert.equal(sourceLive,54); // registry still owns every borrowed original
   if(mode==="projected"){const s=g.snapshot().privateBootProjection;assert(s.complete&&s.disposed&&!s.firstComposeAccepted);assert.equal(s.acceptedWrites,57);assert.equal(s.attemptedWrites,57);assert.equal(s.acceptedPixels,10367859);}
  }
  return g;
 });}catch(e){error=String(e);}
 assert.equal(sourceLive,0);assert.equal(projectedLive,0);if(tok)assert.throws(()=>claimNativeVerifiedPlateBorrow(tok,ims,ss,exactMap),/verified plate borrow/);
 if(opts.throwWrite||opts.errorAfter||opts.foreignMap){
  assert(error);assert.equal(backend.ok,false);assert.equal(h.draws.length,0);
  if(opts.foreignMap){assert.equal(h.alloc.length,0);assert.equal(h.writes.length,0);}
  else{const p=backend.privateBootProjection;assert.equal(p.attemptedWrites,opts.throwWrite||57);assert.equal(p.acceptedWrites,0);assert.equal(p.logicalSources,0);assert(!p.complete&&p.disposed);}
 }else{
  assert(!error,error);assert(backend.ok,backend.reason);assert.equal(h.alloc.length,2);assert.deepEqual(h.alloc.map(p=>[p.w,p.h]),[[3695,3340],[1910,2846]]);
  assert.equal(h.writes.length,mode==="projected"?57:54);assert.equal(backend.snapshot().uploads,54);
  const preserved=[...h.writes.filter(w=>sourceObjects.has(w.image))];assert.equal(preserved.length,mode==="projected"?45:54);
  if(mode==="projected"){
   assert.equal(h.writes.filter(w=>projectedObjects.has(w.image)).length,12);
   const writesBefore=h.writes.length,drawsBefore=h.draws.length;
   for(const bad of [{kind:"avatar-depth",commands:[{key:"base-0"}]},{kind:"native-stencil-scope",commands:[{kind:"sprite",key:"pond-1"}]},{kind:"native-target-group",state:{textureKey:"sofa-0"}},{kind:"textured-mesh",key:"house-3"}]){
    assert.throws(()=>backend.draw([...staticCommands,bad],view.projection,view.rects),/projected texture reference/);
   }
   assert.equal(h.draws.length,drawsBefore);assert.throws(()=>backend.draw(staticCommands,[1,1,0,0],view.rects),/backing/);
   assert(!backend.snapshot().privateBootProjection.firstComposeAccepted);
   assert.equal(backend.draw(staticCommands,view.projection,view.rects),true);
   assert(backend.snapshot().privateBootProjection.firstComposeAccepted);backend.parkTargets();assert.equal(backend.draw(staticCommands,view.projection,view.rects),true);assert.equal(h.writes.length,writesBefore);
  }else{assert.equal(backend.snapshot().uploadedPixels,16476022);assert(!backend.snapshot().privateBootProjection);}
 }
 results.push({mode,opts,alloc:h.alloc.length,physicalWrites:h.writes.length,draws:h.draws.length,error:error??null,projection:backend?.ok?backend.snapshot().privateBootProjection??null:backend?.privateBootProjection??null});reg.dispose();assert.equal(sourceLive,0);assert.equal(projectedLive,0);
}
await run("linear");await run("projected");await run("projected",{throwWrite:2});await run("projected",{errorAfter:2});await run("projected",{foreignMap:true});
assert.equal(sourceCloses,sourceCount);assert.equal(projectedCloses,projectedCount);
tests.push("actual verified registry default decoder borrow revoked, GL mock exact original atlas + 45 untouched/12 projected writes, pre-mutation foreign-map rejection, failed second write and queued GL error accepted=0, no leaked bitmaps");
let m={w:390,h:844,dpr:2},stops=0,viewGuard=createPrivateBootViewGuard({measure:()=>measurePrivateBootView(m),stop(){stops++;}});
assert.deepEqual(viewGuard.read(),view);assert(viewGuard.allowInput());assert.equal(stops,0);m={...m,dpr:3};assert(!viewGuard.allowInput());assert.equal(stops,1);assert.throws(()=>viewGuard.read(),/stale/);assert.equal(stops,1);
let n={w:390,h:844,dpr:2},resizeStops=0,v2=createPrivateBootViewGuard({measure:()=>measurePrivateBootView(n),stop(){resizeStops++;}});n={...n,w:391};assert(!v2.check());n={...n,w:390};assert(!v2.allowInput());assert.equal(resizeStops,1);
let v3m={w:390,h:844,dpr:2,visual:[390,844,1,0,0]},v3=createPrivateBootViewGuard({measure:()=>measurePrivateBootView(v3m),stop(){}});v3m={...v3m,visual:[390,844,1.1,0,0]};assert(!v3.allowInput());
tests.push("pinned raw DPR, CSS and visual viewport; once drift detected, view/input fails permanently; same-view no reupload, no responsive wiring");

// Combined53 retained monitor and verified borrowed projection share the
// synchronous factory. The nine projected plate images remain cache-owned;
// the 55th monitor bitmap is retained by the registry, never by the projection.
const request55={...request,fixture:{...request.fixture,id:"exact55-private-boot-retained-monitor",inputKeys:[...request.fixture.inputKeys,"deskMonitors"]},capabilities:["sprite","native-monitor-raster"]};
const reg55=registry(true),assets55=await reg55.load(request55),map55=assets55.json("worldMap");
let retained55=null,borrow55=null,images55=null,sizes55=null,closeBefore=sourceCloses;
const gpu55=assets55.upload(x=>{
 assert.equal(sourceLive,55);assert.equal(typeof x.retainTexture,"function");borrow55=x.verifiedProjectionBorrow;images55=x.images;sizes55=x.sizes;
 const atlas55=planDenseImmutableTexturePages(x.sizes,{includeBlossom:true,includeMonitor:true,maxPixels:20000000,maxPages:2});
 assert.equal(atlas55.pixels,17777160);assert.equal(atlas55.sourcePixels,16697299);
 const owner=preparePrivateBootProjection({map:map55,atlas:atlas55,view,images:x.images,sizes:x.sizes,borrowToken:borrow55,hidden:x.hidden,includeMonitor:true});
 let touched=[];assert(owner.commit(r=>{touched.push(r);return true;},()=>true));assert.equal(touched.length,58);assert.equal(owner.snapshot().logicalSources,55);
 assert.equal(owner.snapshot().acceptedPixels,10589136);assert.equal(owner.snapshot().logicalOriginals,46);assert.equal(owner.snapshot().logicalProjected,9);
 retained55=x.retainTexture("deskMonitors");assert.equal(retained55,x.images.deskMonitors);assert.equal(touched.filter(r=>r.id==="deskMonitors").length,1);assert.equal(touched.find(r=>r.id==="deskMonitors").image,retained55);
 assert.equal(projectedLive,0);assert(!retained55.isClosed());return {ok:true,capabilities:["sprite","native-monitor-raster"],dispose(){assert(!retained55.isClosed(),"backend disposal precedes retained bitmap close");}};
});
assert.equal(sourceLive,1);assert.equal(sourceCloses-closeBefore,54);assert(!retained55.isClosed());assert.equal(assets55.snapshot().retainedBitmaps,1);assert.throws(()=>claimNativeVerifiedPlateBorrow(borrow55,images55,sizes55,map55),/verified plate borrow/);reg55.dispose();assert.equal(sourceLive,0);assert(retained55.isClosed());assert.equal(sourceCloses-closeBefore,55);
tests.push("combined55 exact monitor bitmap retained independently of revoked projection borrow; same two pages, untouched monitor slot/source, 58 physical writes and no projected bitmap retained");

console.log(JSON.stringify({tests,sourceOnly:true,actualBrowser:false,fullWorld:false,releaseQualified:false,sourceCount,sourceCloses,projectedCount,projectedCloses,results},null,2));
