// Source-only projection geometry, original cache ownership and atomic view
// transaction witness. No browser, no GPU timing, no default/runtime wiring.
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
import {NATIVE_ASSET_ALIASES,NATIVE_PLATES,C75_MANIFEST_SHA} from "../labs/world/native-asset-contract.js";
import {createMultiRegionAssembly} from "../labs/world/native-multi-region.js";
import {extendNativePondAssembly} from "../labs/world/native-pond-assembly.js";
import {extendNativeOriginalAmbientAssembly} from "../labs/world/native-original-ambient.js";
import {planDenseImmutableTexturePages} from "../labs/world/gpu-dense-immutable-atlas.js";
import {createNativeScenePlan} from "../labs/world/native-scene-order.js";
import {compilePackedCommands} from "../labs/world/gpu-packed-backend.js";
import {createViewportPlateCache} from "../labs/world/viewport-plate-cache.js";
import {PROJECTED_STATIC_LIMITS,plateViewKey,planProjectedStaticPlates,prepareProjectedStaticPlate,transformProjectedStaticCommands,createVerifiedPlateAcquirer,prepareStaticPlateGeneration,createStaticPlateViewTransaction} from "../labs/world/native-static-projected-plates.js";
const sha=b=>crypto.createHash("sha256").update(b).digest("hex"),raw=fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json");
assert.equal(sha(raw),C75_MANIFEST_SHA);
const manifest=JSON.parse(raw),rows=new Map(manifest.files.map(r=>[r.destination,r])),glyphs=JSON.parse(fs.readFileSync("labs/world/art/native-mailbox-glyphs/manifest.json")).glyphs;
const mapRaw=fs.readFileSync(rows.get("test/world.json").source);assert.equal(sha(mapRaw),"2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0");const map=JSON.parse(mapRaw);
const assembly=extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true}),map),map);
assert.equal(assembly.fixture.slotKeys.length,51);assert.equal(assembly.fixture.excludedSlotKeys.length,9);
const sizes=Object.fromEntries(assembly.fixture.inputKeys.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture").map(k=>[k,NATIVE_ASSET_ALIASES[k].supplemental?glyphs[k].size:rows.get(NATIVE_ASSET_ALIASES[k].path).dimensions]));
const atlas=planDenseImmutableTexturePages(sizes,{includeBlossom:true,maxPixels:20000000,maxPages:2});assert.equal(atlas.locations.size,54);assert.equal(atlas.pixels,17777160);assert.deepEqual(atlas.pages.map(p=>[p.width,p.height]),[[3695,3340],[1910,2846]]);
const atlasBefore=JSON.stringify([...atlas.locations]);const ids=new Set(NATIVE_PLATES);assert.equal(ids.size,9);assert(!ids.has("sky")&&!ids.has("playerCompact")&&!ids.has("branches"));
function view(w,h,dpr){
 const density=Math.min(dpr,Math.sqrt(2100000/Math.max(1,w*h))),width=Math.max(1,Math.floor(w*density)),height=Math.max(1,Math.floor(h*density)),unit=Math.min((w-2*Math.min(26,Math.max(8,w*.012)))/1344,h/862),left=(w-1344*unit)/2,top=(h-756*unit)/2;
 return {w,h,width,height,unit,left,top,skyScale:Math.max(w/1344,h/756)/unit,projection:[width/w*unit,height/h*unit,width/w*left,height/h*top],rects:[[0,0,width,height]]};
}
const planFor=v=>planProjectedStaticPlates(map,atlas,v),tests=[],projections=[];
const sample=[[390,844,2,794697,12],[390,844,3,1261766,12],[390,844,1,202910,12],[960,640,1,1244073,12],[844,390,2,0,0],[1920,1080,1,0,0],[3840,1978,1,0,0],[768,1024,2,0,0],[412,915,3,1236077,12]];
const inside=(r,p)=>r[0]>=p.x&&r[1]>=p.y&&r[0]+r[2]<=p.x+p.width&&r[1]+r[3]<=p.y+p.height;
const overlap=(r,p)=>r[0]<p.x+p.width&&p.x<r[0]+r[2]&&r[1]<p.y+p.height&&p.y<r[1]+r[3];
const rq=([x,y,w,h])=>[x,y,x+w,y,x,y+h,x+w,y+h];
let cases=0,copies=0,guardedFallbacks=0,otherSlots=0;
function checkPlan(plan){
 assert.equal(plan.rows.length,9);assert.equal(plan.atlasPages,2);assert.equal(plan.atlasPixels,17777160);assert.equal(plan.sourcePixels,6902860);
 assert.equal(JSON.stringify([...atlas.locations]),atlasBefore);
 for(const row of plan.rows){
  assert(ids.has(row.id));assert.deepEqual(row.loc,atlas.locations.get(row.id));
  if(plan.mode==="linear"){assert.equal(row.parts,undefined);continue;}
  for(const p of row.parts){
   assert(inside(p.upload,row.loc));for(const [id,l] of atlas.locations){if(id===row.id||l.page!==row.loc.page)continue;assert(!overlap(p.upload,l));otherSlots++;}
   for(const copy of p.copies){
    assert(copy.slotSource.every(Number.isInteger));assert(copy.dest.every(Number.isInteger));assert.equal(copy.slotSource[2],copy.dest[2]);assert.equal(copy.slotSource[3],copy.dest[3]);copies++;
   }
  }
 }
 cases++;
}
for(const [w,h,dpr,pixels,parts] of sample){
 const p=planFor(view(w,h,dpr));assert.equal(p.projectedPixels,pixels);assert.equal(p.partCount,parts);assert.equal(p.mode,pixels?"projected":"linear");checkPlan(p);
 projections.push({w,h,dpr,mode:p.mode,ratio:p.ratio,pixels:p.projectedPixels,parts:p.partCount,peakScratch:p.peakScratch});
}
for(let w of [240,320,390,412,550,640,768,960,1024,1280,1366,1920,3840])for(let h of [320,640,844,1080,1978])for(let dpr of [1,2,3]){
 const p=planFor(view(w,h,dpr));checkPlan(p);if(p.eligible&&p.mode==="linear"){assert(p.reason);guardedFallbacks++;}
}
const low=planFor(view(390,844,2)),high=planFor(view(390,844,3)),desk=planFor(view(1920,1080,1));
const fallback=planProjectedStaticPlates(map,atlas,low.view,{...PROJECTED_STATIC_LIMITS,maxProjectedPixels:100});assert.equal(fallback.mode,"linear");assert.equal(fallback.reason,"projection preparation cap");assert(fallback.rows.every(r=>r.parts===undefined));guardedFallbacks++;
assert.throws(()=>planProjectedStaticPlates(map,{...atlas,pixels:20000001},low.view),/scope/);
assert.throws(()=>plateViewKey({...low.view,projection:[0,1,0,0]}),/invalid view/);
// Actual original plate source order, identity of all unrelated entries.
const slots=createNativeScenePlan(map).filter(s=>assembly.fixture.slotKeys.includes(s.key));
const byId=new Map(low.rows.map(r=>[r.id,r]));
const commands=slots.map((s,i)=>byId.has(s.id)?{key:s.id,kind:"sprite",source:[0,0,...byId.get(s.id).sizes],quad:rq(byId.get(s.id).rect),alpha:1,parentLocal:null}:{marker:s.key});
const changed=transformProjectedStaticCommands(commands,low,assembly.maxCommands);
assert.deepEqual(changed.filter(c=>c.marker),commands.filter(c=>c.marker));for(const c of commands.filter(c=>c.marker))assert(changed.includes(c));
const compressed=[];for(const c of changed){const k=c.marker??c.key;if(compressed.at(-1)!==k)compressed.push(k);}
assert.deepEqual(compressed,commands.map(c=>c.marker??c.key));
assert.equal(transformProjectedStaticCommands(commands,desk,assembly.maxCommands),commands);
assert.throws(()=>transformProjectedStaticCommands(commands.slice(1).filter(c=>c.key!=="base-0"),low,assembly.maxCommands),/missing plate/);
assert.throws(()=>transformProjectedStaticCommands(commands,low,1),/command cap/);
const plateCommands=changed.filter(c=>ids.has(c.key)),buffer=new Float32Array(34*plateCommands.length);compilePackedCommands(plateCommands,atlas,low.view.projection,buffer);
for(let i=0;i<plateCommands.length;i++){const o=i*34;assert(buffer.slice(o,o+6).every(Number.isInteger),"exact integer backing coordinates");}
tests.push("exact original dense atlas, all 9 plate owners and real painter order/packed integer backing");
let projectedLive=0,maxProjected=0,projectedCloses=0,created=0,canvasCalls=[];
class MockOffscreen{
 constructor(w,h){this.width=w;this.height=h;created++;}
 getContext(type,opts){assert.equal(type,"2d");assert.deepEqual(opts,{alpha:true});return {setTransform:(...v)=>canvasCalls.push(["transform",...v]),drawImage:(...v)=>canvasCalls.push(["paint",...v])};}
 transferToImageBitmap(){const width=this.width,height=this.height;let closed=false;projectedLive+=width*height;maxProjected=Math.max(maxProjected,projectedLive);return {width,height,close(){assert(!closed);closed=true;projectedLive-=width*height;projectedCloses++;}};}
}
globalThis.OffscreenCanvas=MockOffscreen;
function cacheFactory(){return createViewportPlateCache({enabled:true,maxPixels:PROJECTED_STATIC_LIMITS.maxProjectedPixels});}
let liveDecoded=0,maxDecoded=0,decodes=0,closes=0,fetches=0;
const makeImage=id=>{const [width,height]=sizes[id],p=width*height;let closed=false;liveDecoded+=p;maxDecoded=Math.max(maxDecoded,liveDecoded);decodes++;return {width,height,close(){assert(!closed);closed=true;liveDecoded-=p;closes++;}};};
const byPath=new Map(NATIVE_PLATES.map(k=>[NATIVE_ASSET_ALIASES[k].path,k]));
const acquirer=await createVerifiedPlateAcquirer({manifestBytes:raw,sha,fetchBytes:async path=>{fetches++;const r=rows.get(path);assert(byPath.has(path));return fs.readFileSync(r.source);},decode:async(b,p)=>makeImage(byPath.get(p))});
await assert.rejects(()=>createVerifiedPlateAcquirer({manifestBytes:Buffer.from("wrong"),sha,fetchBytes:()=>{throw Error("must not fetch");}}),/manifest drift/);
await assert.rejects(()=>acquirer("sky"),/foreign/);
const evil=await createVerifiedPlateAcquirer({manifestBytes:raw,sha,fetchBytes:async path=>{let b=fs.readFileSync(rows.get(path).source);b[0]^=1;return b;},decode:()=>{throw Error("must not decode");}});
await assert.rejects(()=>evil("base-0"),/frozen art drift/);
const p0=await prepareStaticPlateGeneration(low,{acquire:acquirer,cacheFactory});assert.equal(liveDecoded,0);assert.equal(maxDecoded,2476280);assert.equal(projectedLive,794697);assert.equal(p0.writes.length,12);assert.equal(decodes,9);assert.equal(fetches,9);
p0.dispose();p0.dispose();assert.equal(projectedLive,0);assert.equal(projectedCloses,12);assert.equal(closes,9);
maxDecoded=0;maxProjected=0;
const p1=await prepareStaticPlateGeneration(desk,{acquire:acquirer,cacheFactory});assert.equal(liveDecoded,6902860);assert.equal(maxDecoded,6902860);assert.equal(projectedLive,0);assert.equal(p1.writes.length,9);p1.dispose();assert.equal(liveDecoded,0);
// Borrowed boot images are registry ownership, not the projection owner.
const borrowed=Object.fromEntries(NATIVE_PLATES.map(k=>[k,makeImage(k)]));const bootPrepared=await prepareStaticPlateGeneration(low,{borrow:borrowed,cacheFactory});assert.equal(liveDecoded,6902860);bootPrepared.dispose();assert.equal(liveDecoded,6902860);for(const im of Object.values(borrowed))im.close();assert.equal(liveDecoded,0);assert.equal(projectedLive,0);
const abort=new AbortController();let decodeAfterCancel=null;
const late=await createVerifiedPlateAcquirer({manifestBytes:raw,sha,fetchBytes:async p=>fs.readFileSync(rows.get(p).source),decode:()=>new Promise(r=>decodeAfterCancel=r)});
const stale=late("base-0",{signal:abort.signal});for(let i=0;i<10&&!decodeAfterCancel;i++)await Promise.resolve();assert(decodeAfterCancel);abort.abort();decodeAfterCancel(makeImage("base-0"));await assert.rejects(stale,/canceled/);assert.equal(liveDecoded,0);
tests.push("verified hashed reacquisition, owned source close, bounded projected or full linear transient inventory, canceled decode release");
// Compare optional borrowed projection export against actual unmodified
// production cache draw() invocation. A cache reset closes every bitmap.
let cache=cacheFactory(),im=makeImage("house-consolidated-1"),row=low.rows.find(r=>r.id==="house-consolidated-1"),ops=[];
const actual=cache.prepareFullFrame(im,row.rect,low.view.projection,[low.view.width,low.view.height],row.support);
cache.draw({setTransform(){},drawImage:(...v)=>ops.push(v)},im,row.rect,low.view.projection,[low.view.width,low.view.height],null,row.support);
assert.deepEqual(ops,actual.parts.flatMap(p=>p.copies.map(c=>c.full?[p.bitmap,...c.dest.slice(0,2)]:[p.bitmap,...c.source,...c.dest])));
assert.equal(prepareProjectedStaticPlate(low,row,im,cache).length,actual.parts.length);cache.reset();im.close();assert.equal(projectedLive,0);assert.equal(liveDecoded,0);
tests.push("literal original cache draw source/copy callback equality");
// Mock transaction adapter, exact order, no mixed stage, fail closed second upload.
function harness(){
 let log=[],isHidden=false,failAt=0,num=0,prepareCount=0,disposed=0,suspended=false,delays=[],hold=false;
 const tx=createStaticPlateViewTransaction({planFor,prepare:async(plan,{signal,gate})=>{
   prepareCount++;log.push("prepare:"+plan.mode);if(hold)await new Promise(r=>delays.push(r)); // purposefully allow late stale completion
   let closed=false;return {plan,writes:plan.rows.map(r=>({id:r.id})),dispose(){assert(!closed);closed=true;disposed++;log.push("dispose");}};
  },guard:()=>{assert(suspended);log.push("guard");return true;},upload:r=>{assert(suspended&&!isHidden);num++;log.push("upload:"+r.id);return num!==failAt;},
  commitLayoutAndPresent:p=>{assert(suspended&&!isHidden);log.push("commit:"+p.mode);return true;},suspend:()=>{assert(!suspended);suspended=true;log.push("suspend");},resume:()=>{assert(suspended&&!isHidden);suspended=false;log.push("resume");},failClosed:e=>{assert(suspended);log.push("failed");},hidden:()=>isHidden});
 return {tx,log,stats:()=>({num,prepareCount,disposed,suspended}),hold:v=>hold=v,waiting:()=>delays.length,flush:()=>delays.shift()?.(),hidden:v=>isHidden=v,fail:n=>failAt=n};
}
const waitUntilHeld=async h=>{for(let i=0;i<10&&!h.waiting();i++)await new Promise(setImmediate);assert.equal(h.waiting(),1);};
let h=harness();assert.equal(await h.tx.request(low.view),true);assert(h.tx.allowsInput());assert.equal(h.stats().prepareCount,1);assert.equal(h.stats().num,9);assert(h.log.indexOf("dispose")<h.log.indexOf("commit:projected"));
h.hidden(true);h.tx.park();assert(!h.tx.allowsInput());h.hidden(false);assert.equal(await h.tx.request(low.view),true);assert.equal(h.stats().prepareCount,1);assert.equal(h.stats().num,9);assert(h.tx.allowsInput());
assert.equal(await h.tx.request(high.view),true);assert.equal(h.stats().num,18);
assert.equal(await h.tx.request(desk.view),true);assert.equal(h.stats().num,27);assert.equal(await h.tx.request(view(3840,1978,1)),true);assert.equal(h.stats().num,27);assert.equal(h.stats().prepareCount,3);assert.equal(h.tx.snapshot().mode,"linear");
h.hold(true);const stale1=h.tx.request(low.view);await waitUntilHeld(h);assert(!h.tx.allowsInput());assert.equal(h.tx.snapshot().mode,"linear");const newer=h.tx.request(high.view);assert.equal(h.waiting(),1);h.flush();assert.equal(await stale1,false);assert.equal(h.stats().num,27);await waitUntilHeld(h);h.flush();assert.equal(await newer,true);assert.equal(h.stats().num,36);assert(h.tx.allowsInput());
h.hold(true);const hiddenPending=h.tx.request(low.view);await waitUntilHeld(h);h.hidden(true);h.tx.park();h.flush();assert.equal(await hiddenPending,false);assert.equal(h.stats().num,36);assert.equal(h.tx.snapshot().mode,"projected");h.hidden(false);assert.equal(await h.tx.request(high.view),true);assert(h.tx.allowsInput());assert.equal(h.stats().num,36);
h.hold(false);h.fail(38);assert.equal(await h.tx.request(low.view),false);assert.equal(h.tx.snapshot().committedKey,null);assert(h.tx.snapshot().invalid);assert(!h.tx.allowsInput());assert.equal(h.log.at(-2),"failed");assert.equal(h.log.at(-1),"dispose");assert.equal(await h.tx.request(high.view),false);
let lost=harness();assert.equal(await lost.tx.request(low.view),true);lost.hold(true);const old=lost.tx.request(desk.view);await waitUntilHeld(lost);lost.tx.contextLost();lost.flush();assert.equal(await old,false);assert.equal(lost.stats().num,9);assert.equal(lost.tx.snapshot().committedKey,null);assert(!lost.tx.allowsInput());lost.tx.dispose();
tests.push("atomic view mock: same-view 0 writes, hidden cancellation and return, latest resize only, linear→linear 0 writes, second upload fatal, context loss cleanup");
console.log(JSON.stringify({sourceOnly:true,runtimeWired:false,actualBrowser:false,releaseQualified:false,physicalPerformanceMeasured:false,tests,cases,copies,otherSlots,guardedFallbacks,projections,sourcePixels:6902860,atlasPixels:atlas.pixels,projectedMaxPixels:PROJECTED_STATIC_LIMITS.maxProjectedPixels,fullTransitionTransientBytes:6902860*4},null,2));
