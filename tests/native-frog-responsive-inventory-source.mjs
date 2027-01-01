// Source-only private combined53 active-generation backend. Real registry and packed backend, fake GL/bitmap; no runtime or DOM wiring.
import assert from "node:assert/strict";import fs from "node:fs";import crypto from "node:crypto";
import {createNativeAssetRegistry,claimNativeVerifiedPlateBorrow} from "../labs/world/native-asset-registry.js";
import {createMultiRegionAssembly} from "../labs/world/native-multi-region.js";
import {extendNativePondAssembly} from "../labs/world/native-pond-assembly.js";
import {extendNativeOriginalAmbientAssembly} from "../labs/world/native-original-ambient.js";
import {createPrivateResponsiveAtlasOwner} from "../labs/world/native-private-responsive-atlas.js";
import {planFrogSourceAtlas,FROG_STATIC_SLOTS,assertFrogSourceAtlas} from "../labs/world/native-frog-source-atlas.js";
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

const request57={...request,fixture:{...request.fixture,id:"exact57-private-source-inventory",inputKeys:[...request.fixture.inputKeys,"deskMonitors","frogRock","frogPerched"]},capabilities:["sprite","native-monitor-raster"]};
const mobile=measurePrivateBootView({w:390,h:844,dpr:2}),desktop=measurePrivateBootView({w:1920,h:1080,dpr:1}),desktop2=measurePrivateBootView({w:1600,h:1000,dpr:1});
const rq=([x,y,w,h])=>[x,y,x+w,y,x,y+h,x+w,y+h];
const staticCommands=[{key:"sky",source:[0,0,1344,756],quad:rq([0,0,1344,756]),alpha:1,parentLocal:null},...createNativeScenePlan(map).filter(s=>ids.has(s.id)).map(s=>{const r=plan.rows.find(r=>r.id===s.id);return {key:r.id,source:[0,0,...r.sizes],quad:rq(r.rect),alpha:1,parentLocal:null};})];
const frog=Object.freeze({kind:"sprite",key:"frogRock",source:Object.freeze([0,0,40,36]),quad:Object.freeze(rq(map.boxes.frog)),alpha:1});
async function setup(initial,{holdFetch=false}={}){
 const reg=registry(true),assets=await reg.load(request57),m=assets.json("worldMap");let release=null,reacquires=[],owner,monitor,bootRows=[],resizeRows=[],heldBorrow=null,guardCount=0,atlas57,bootStats;
 const fetchBytes=async (path,{signal}={})=>{reacquires.push(path);const row=rows.get(path);assert(row,path);const b=fs.readFileSync(row.source);if(holdFetch&&!release)await new Promise(r=>{release=r;});return b;};
 const guard=()=>{guardCount++;return true;};
 const backend=assets.upload(x=>{
  heldBorrow=x.verifiedProjectionBorrow;monitor=x.retainTexture("deskMonitors");assert.equal(Object.keys(x.sizes).length,57);
  atlas57=planFrogSourceAtlas(x.sizes);assertFrogSourceAtlas(atlas57);const oldSizes={...x.sizes};delete oldSizes.frogRock;delete oldSizes.frogPerched;const old=planDenseImmutableTexturePages(oldSizes,{includeBlossom:true,includeMonitor:true});
  for(const [k,v] of old.locations)assert.deepEqual(atlas57.locations.get(k),v);
  for(const q of [initial,mobile,desktop2]){const a=planProjectedStaticPlates(m,atlas57,q.view,undefined,{includeFrogSource:true}),b=planProjectedStaticPlates(m,old,q.view);assert.deepEqual(a,b);}
  assert.throws(()=>planProjectedStaticPlates(m,atlas57,initial.view),/exact original dense atlas scope/);
  const tampered=planFrogSourceAtlas(x.sizes);tampered.locations.set("frogRock",{...tampered.locations.get("frogRock"),x:1803});assert.throws(()=>assertFrogSourceAtlas(tampered),/foreign source location/);
  const boot=preparePrivateBootProjection({map:m,atlas:atlas57,view:initial.view,images:x.images,sizes:x.sizes,borrowToken:heldBorrow,hidden:x.hidden,includeMonitor:true,allowLinear:true,includeFrogSource:true});
  assert(boot.commit(row=>{assert(!row.image.isClosed());if(row.id==="frogRock"||row.id==="frogPerched")assert.equal(row.image,x.images[row.id]);bootRows.push({id:row.id,page:row.page,rect:[...row.rect],image:row.image});return true;},guard));
  bootStats=boot.snapshot();assert.equal(bootStats.logicalSources,57);assert.equal(bootStats.logicalOriginals,initial===mobile?48:57);
  owner=createPrivateResponsiveAtlasOwner({map:m,atlas:atlas57,initialMeasurement:initial,initialPlan:boot.plan,manifestBytes:manRaw,fetchBytes,hidden:x.hidden,write(row){assert(!row.image.isClosed());resizeRows.push({id:row.id,page:row.page,rect:[...row.rect],image:row.image});return true;},guard,maxCommands:assembly.maxCommands,includeFrogSource:true});
  const draw=owner.beginDraw([...staticCommands,frog],initial.view.projection,initial.view.rects,{width:initial.view.width,height:initial.view.height});assert.equal(draw.commands.at(-1),frog);owner.finishDraw(draw.token);boot.acceptedCompose();
  return {ok:true,capabilities:request57.capabilities,dispose(){owner.retire();}};
 });
 assert(backend.ok);assert.equal(sourceLive,1);assert.equal(projectedLive,0);assert.equal(assets.snapshot().retainedBitmaps,1);
 assert.throws(()=>claimNativeVerifiedPlateBorrow(heldBorrow,{}, {}, {}),/Invalid or stale/);
 const frogRows=bootRows.filter(r=>r.id==="frogRock"||r.id==="frogPerched");assert.equal(frogRows.length,2);for(const [id,x,y,w,h] of FROG_STATIC_SLOTS){const row=frogRows.find(r=>r.id===id);assert.equal(row.page,1);assert.deepEqual(row.rect,[x+2,y+2,w-4,h-4]);assert(row.image.isClosed());}
 assert.equal(bootRows.length,initial===mobile?60:57);assert.equal(bootStats.acceptedPixels,initial===mobile?16700179-6902860+794697:16700179);
 const port=owner.publicPort;assert.equal(port.snapshot().activeKey,initial.key);
 function present(meas){const draw=owner.beginDraw([...staticCommands,frog],meas.view.projection,meas.view.rects,{width:meas.view.width,height:meas.view.height});assert.equal(draw.commands.at(-1),frog);owner.finishDraw(draw.token);}
 return {reg,owner,port,present,release:()=>release?.(),waiting:()=>!!release,reacquires,resizeRows,bootRows,bootStats,cleanup(){reg.dispose();assert(monitor.isClosed());assert.equal(sourceLive,0);assert.equal(projectedLive,0);}};
}
const a=await setup(desktop);
const q=a.port.planFor(mobile),token=await a.port.prepare(q);assert.equal(a.reacquires.length,9);assert.deepEqual(new Set(a.reacquires),new Set(NATIVE_PLATES.map(k=>NATIVE_ASSET_ALIASES[k].path)));
assert(a.port.begin(q,token));assert.equal(a.resizeRows.length,12);assert(a.resizeRows.every(r=>ids.has(r.id)));assert.equal(a.port.snapshot().acceptedWrites,0);a.present(mobile);assert.equal(a.port.snapshot().acceptedWrites,12);
const back=a.port.planFor(desktop2),t=await a.port.prepare(back);assert(a.port.begin(back,t));a.present(desktop2);assert.equal(a.reacquires.length,18);assert.equal(a.resizeRows.length,21);assert(a.resizeRows.every(r=>ids.has(r.id)&&r.image.isClosed()));a.cleanup();
// Fresh verified registry on source recovery, projected boot. Delayed
// source reacquire is canceled and drains; no static frog row is repeated.
const b=await setup(mobile,{holdFetch:true}),q2=b.port.planFor(desktop),work=b.port.prepare(q2);for(let i=0;i<100&&!b.waiting();i++)await new Promise(setImmediate);assert(b.waiting());b.owner.park();let drained=false;const draining=b.port.drain().then(()=>{drained=true;});await new Promise(setImmediate);assert(!drained);b.release();await assert.rejects(work,/canceled|hidden|closed|owner unavailable/);await draining;assert(drained);assert.equal(b.resizeRows.length,0);assert.equal(sourceLive,1);
const warm=b.port.planFor(mobile);assert(b.port.begin(warm));b.present(mobile);assert.equal(b.resizeRows.length,0);b.cleanup();
const c=await setup(desktop),q3=c.port.planFor(mobile),ac=new AbortController(),tok=await c.port.prepare(q3,{signal:ac.signal});assert.equal(projectedLive,12);ac.abort();assert.equal(projectedLive,0);assert.throws(()=>c.port.begin(q3,tok),/foreign or reused/);assert.equal(c.resizeRows.length,0);c.cleanup();
assert.equal(sourceLive,0);assert.equal(projectedLive,0);assert.equal(sourceCount,sourceCloses);assert.equal(projectedCount,projectedCloses);
console.log(JSON.stringify({sourceOnly:true,actualRegistry:true,actualGL:false,actualBrowser:false,logicalSources:57,allocatedPixels:17777160,sourcePixels:16700179,sourceIncrement:2880,staticFrogRows:2,defaultNineReacquisition:true,sourceCount,sourceCloses,projectedCount,projectedCloses,physicalFPS:false}));
