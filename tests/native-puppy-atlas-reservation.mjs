// Pure source witness; no backend construction, no DOM, no GL.
import assert from "node:assert/strict";import fs from "node:fs";import crypto from "node:crypto";
import {createMultiRegionAssembly} from "../labs/world/native-multi-region.js";
import {extendNativePondAssembly} from "../labs/world/native-pond-assembly.js";
import {extendNativeOriginalAmbientAssembly} from "../labs/world/native-original-ambient.js";
import {NATIVE_ASSET_ALIASES} from "../labs/world/native-asset-contract.js";
import {planDenseImmutableTexturePages} from "../labs/world/gpu-dense-immutable-atlas.js";
import {prepareDepthOcclusion} from "../labs/world/depth-occlusion.js";
import {planDepthAtlas} from "../labs/world/gpu-depth-groups.js";
import {planHeldPuppyReservation} from "../labs/world/native-puppy-atlas-reservation.js";
const hash=b=>crypto.createHash("sha256").update(b).digest("hex");
const raw=fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json");assert.equal(hash(raw),"2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630");
const rows=new Map(JSON.parse(raw).files.map(r=>[r.destination,r])),gr="labs/world/art/native-mailbox-glyphs/";
const glyphRaw=fs.readFileSync(gr+"manifest.json");assert.equal(hash(glyphRaw),"6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d");const glyphs=JSON.parse(glyphRaw).glyphs;
const bytes=k=>{const r=rows.get(NATIVE_ASSET_ALIASES[k].path),b=fs.readFileSync(r.source);assert.equal(hash(b),r.sha256);return new Uint8Array(b);};
const map=JSON.parse(new TextDecoder().decode(bytes("worldMap"))),depth=prepareDepthOcclusion(map.depthOcclusion,bytes("depthBytes"));
const a=extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:true}),map),map);
assert.equal(a.fixture.slotKeys.length,53);
const sizes=Object.fromEntries(a.fixture.inputKeys.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture").map(k=>[k,NATIVE_ASSET_ALIASES[k].supplemental?glyphs[k].size:rows.get(NATIVE_ASSET_ALIASES[k].path).dimensions]));
assert.equal(Object.keys(sizes).length,55);
const {branches,deskMonitors,...sizes53}=sizes,sizes54={...sizes53,branches};
const oldModes=()=>[
 planDenseImmutableTexturePages(sizes53),
 planDenseImmutableTexturePages(sizes54,{includeBlossom:true}),
 planDenseImmutableTexturePages(sizes,{includeBlossom:true,includeMonitor:true})];
const snapshot=p=>({pixels:p.pixels,sourcePixels:p.sourcePixels,pages:p.pages.map(x=>[x.width,x.height,[...x.slots]]),locations:[...p.locations]});
const before=oldModes().map(snapshot),baseline=oldModes()[2],d=planDepthAtlas(depth);
const puppyBytes=bytes("puppy"),alphaBytes=bytes("puppyAlpha");assert.equal(hash(puppyBytes),"87ee8ed0fa3f0753d6af3704817334091fd7fb850db7cd17ff23fcd0e3e2eab6");assert.equal(hash(alphaBytes),"454bf73c5c2edc20e38481e2e9633ceedd70e7f2d7503d6f4d3bcfeea98a4f95");
const puppySize=rows.get(NATIVE_ASSET_ALIASES.puppy.path).dimensions,all={...sizes,puppy:puppySize},plan=planHeldPuppyReservation(all,depth);
assert.deepEqual(oldModes().map(snapshot),before,"53/54/55 previous plans unchanged");
assert.deepEqual(before.map(p=>p.locations.length),[53,54,55]);assert.deepEqual(before.map(p=>p.pixels),[17122030,17777160,17777160]);
assert.deepEqual(plan.pages.map(p=>[p.width,p.height]),baseline.pages.map(p=>[p.width,p.height]));assert.equal(plan.pixels,baseline.pixels);
assert.deepEqual(plan.locations.slice(0,55),[...baseline.locations].map(([key,r])=>({key,...r})));
for(const [i,p] of baseline.pages.entries())assert.deepEqual(plan.pages[i].slots.filter(r=>r.key!=="puppy"),[...p.slots].map(([key,r])=>({key,page:i,...r})));
assert.equal(plan.immutableUploads,56);assert.equal(plan.sourcePixels,baseline.sourcePixels+5200);
assert.deepEqual(plan.immutablePuppy,{page:1,x:1278,y:2503,width:84,height:69});
assert.deepEqual(plan.locations.at(-1),{key:"puppy",page:1,x:1280,y:2505,width:80,height:65});
assert.deepEqual(plan.mutableRaster,{page:1,x:1362,y:2503,width:68,height:52,inner:{page:1,x:1364,y:2505,width:64,height:48}});
assert(!plan.locations.some(l=>l.x===1364&&l.y===2505&&l.page===1));assert.equal(plan.pages.reduce((n,p)=>n+p.slots.length,0),56);
assert.deepEqual(plan.depth.staticDepth,[...d.slots].map(([key,r])=>({key,x:r.x,y:r.y,width:r.width,height:r.height})));
assert.deepEqual([plan.depth.width,plan.depth.height,plan.depth.staticPlaneCount,plan.depth.maxPlanes],[464,1246,39,40]);
assert.deepEqual(plan.depth.mutableDepth,{x:260,y:0,width:64,height:48});
assert.deepEqual(plan.byteBudget,{puppyRGBA:12288,puppyR8:3072,puppyTotal:15360,existingProjected:80000,combinedProjectedAndPuppy:95360});
assert.deepEqual(plan.texelBudget,{puppy:6144,existingProjected:20000,combinedProjectedAndPuppy:26144});
for(const bad of [sizes,{...all,puppy:[81,65]},{...all,extra:[1,1]},{...all,sky:[1,1]}])assert.throws(()=>planHeldPuppyReservation(bad,depth));
for(const opts of [{maxPages:1},{maxDim:3500},{maxPixels:17777159}])assert.throws(()=>planHeldPuppyReservation(all,depth,opts));
assert.throws(()=>planHeldPuppyReservation(all,{...depth,groups:depth.groups.slice(0,-1)}));
assert(plan.sourceOnly&&!plan.actualWriter&&!plan.releaseQualified);
console.log(JSON.stringify({sourceOnly:true,oldModes:before.map(p=>({count:p.locations.length,area:p.pixels})),immutable:plan.immutableUploads,retainedPages:plan.pages.map(p=>[p.width,p.height]),area:plan.pixels,staticDepth:plan.depth.staticPlaneCount,depthSize:[plan.depth.width,plan.depth.height],maxDepthPlanes:plan.depth.maxPlanes,rgbaSlot:plan.mutableRaster,depthSlot:plan.depth.mutableDepth,byteBudget:plan.byteBudget,releaseGatePass:false}));
