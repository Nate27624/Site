// Exact combined optional source assembly: shared original cat/mug/player/UI,
// one scheduler and owner, mock GPU and UI only. No browser/performance claim.
import assert from "node:assert/strict";import fs from "node:fs";import crypto from "node:crypto";
import {createMultiRegionAssembly,MULTI_CAPS,MULTI_PROJECTED_CAT_CAPS,projectedMugTargets} from "../labs/world/native-multi-region.js";
import {planDenseImmutableTexturePages} from "../labs/world/gpu-dense-immutable-atlas.js";
import {planTexturePages,compilePackedCommands} from "../labs/world/gpu-packed-backend.js";
import {createAtlasActorSystem} from "../labs/world/gpu-atlas-actors.js";
import {SIMPLE_ATLAS_IDS,SIMPLE_ATLAS_CAPS,lowerAtlasBatch} from "../labs/world/gpu-simple-atlas.js";
import {createNativeVectorRecorder,NativePath} from "../labs/world/gpu-native-vector-witness.js";
import {extendNativePondAssembly,POND_HELD_ANIMALS} from "../labs/world/native-pond-assembly.js";
import {createWorldPond} from "../labs/world/pond-simulation.js";
import {validateScopedCommands} from "../labs/world/gpu-scoped-command-pass.js";
import {createNativeWorldRuntime,validateNativeWorldAssembly} from "../labs/world/native-world-runtime.js";
import {createNativeScenePlan} from "../labs/world/native-scene-order.js";
import {NATIVE_ASSET_ALIASES} from "../labs/world/native-asset-contract.js";
import {createNativeMailboxHit,MAIL_MASKS} from "../labs/world/native-mailbox-provider.js";
import {spriteHit} from "../labs/world/sprite-hit.js";
import {createProjectedActorOwner,PROJECTED_TARGET_LIMITS} from "../labs/world/native-projected-actor-owner.js";
import {createCombinedProjectedLoungeSpecs,COMBINED_PROJECTED_LOUNGE_LIMITS} from "../labs/world/native-projected-lounge-catalog.js";
const manifest=JSON.parse(fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json")),rows=new Map(manifest.files.map(r=>[r.destination,r])),gr="labs/world/art/native-mailbox-glyphs/";
const hash=b=>crypto.createHash("sha256").update(b).digest("hex");
const glyphRaw=fs.readFileSync(gr+"manifest.json");assert.equal(hash(glyphRaw),"6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d");const glyphs=JSON.parse(glyphRaw).glyphs;assert.equal(Object.keys(glyphs).length,12);
for(const [k,r] of Object.entries(glyphs)){const b=fs.readFileSync(gr+k+".png");assert.equal(b.length,r.bytes);assert.equal(hash(b),r.sha256);}
function bytes(k){const r=rows.get(NATIVE_ASSET_ALIASES[k].path);assert.ok(r,k);const b=fs.readFileSync(r.source);assert.equal(b.length,r.bytes);assert.equal(hash(b),r.sha256);return new Uint8Array(b);}
const map=JSON.parse(new TextDecoder().decode(bytes("worldMap"))),normal=createMultiRegionAssembly(map),cat=createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true}),mug=createMultiRegionAssembly(map,{includeProjectedMug:true}),combined=()=>createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true});
assert.equal(normal.capabilities,MULTI_CAPS);assert.equal(normal.fixture.slotKeys.length,30);
assert.equal(cat.fixture.slotKeys.length,37);assert(!cat.fixture.routes.includes("mugs"));
assert.equal(mug.fixture.slotKeys.length,33);assert(!mug.fixture.routes.includes("cat"));
assert.throws(()=>createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true}),/isolated/);
assert.throws(()=>createMultiRegionAssembly(map,{includeCombinedProjectedLounge:true}),/requires explicit/);
const expanded=(observe=null)=>extendNativePondAssembly(createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,observe}),map,{observe});
const testAssembly=expanded(),validation=validateNativeWorldAssembly(testAssembly);
assert.equal(testAssembly.pointerOwner,"player-room");assert.deepEqual(Object.keys(testAssembly.owners).sort(),["decorative-ambient","exterior-orrery","kitchen","library","mailbox-ui","player-room","pond"]);assert.equal(testAssembly.fixture.slotKeys.length,48);assert.equal(testAssembly.fixture.excludedSlotKeys.length,12);assert.equal(testAssembly.maxCommands,1446);assert.ok(POND_HELD_ANIMALS.every(k=>testAssembly.fixture.excludedSlotKeys.includes(k)));
assert.deepEqual(validation.routes,["desk","mailbox","mugs","cat","lounge-seats","kitchen","pond","scope","city","orrery","journal","shelves"]);
assert.equal(testAssembly.effects.cat.maxCommands,8);assert.equal(testAssembly.effects["coffee-table"].maxCommands,5);
assert(testAssembly.effects.cat.requires.includes("projected-authored-target")&&testAssembly.effects["coffee-table"].requires.includes("projected-authored-target"));
assert.deepEqual(createNativeScenePlan(map).filter(s=>testAssembly.fixture.slotKeys.includes(s.key)).map(s=>s.key),testAssembly.fixture.slotKeys);
const textureSizes=Object.fromEntries(testAssembly.fixture.inputKeys.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture").map(k=>[k,NATIVE_ASSET_ALIASES[k].supplemental?glyphs[k].size:rows.get(NATIVE_ASSET_ALIASES[k].path).dimensions]));
const capacityWitness=planTexturePages(textureSizes,{maxDim:4096,maxPixels:30_000_000,maxPages:4});console.log(JSON.stringify({planningOnly:true,pages:capacityWitness.pages.map(p=>[p.width,p.height]),pixels:capacityWitness.pixels,sourcePixels:capacityWitness.sourcePixels}));
const atlasPlan=planTexturePages(textureSizes,{maxDim:4096,maxPixels:20_000_000,maxPages:2});
console.log(JSON.stringify({textureKeys:Object.keys(textureSizes).length,pages:atlasPlan.pages.length,pixels:atlasPlan.pixels}));assert.equal(atlasPlan.pages.length,2);assert(atlasPlan.pixels<=20_000_000);

const dense=planDenseImmutableTexturePages(textureSizes,{maxDim:4096,maxPixels:20_000_000,maxPages:2});
assert.equal(atlasPlan.pixels,19_935_955);
assert.equal(dense.pixels,17_122_030);assert.equal(dense.sourcePixels,16_306_861);assert(dense.pixels<atlasPlan.pixels*.90);
assert.deepEqual(dense.pages.map(p=>[p.width,p.height]),[[3695,3340],[1910,2503]]);
assert.equal(dense.locations.size,atlasPlan.locations.size);
const commands=[];
for(const [key,[w,h]] of Object.entries(textureSizes)){
 const l=dense.locations.get(key);assert.equal(l.width,w);assert.equal(l.height,h);
 const p=dense.pages[l.page],s=p.slots.get(key);
 assert.deepEqual([l.x,l.y,w+4,h+4],[s.x+2,s.y+2,s.width,s.height]);
 commands.push({key,source:[0,0,w,h],quad:[0,0,w,0,0,h,w,h],alpha:1});
 if(w>2&&h>2)commands.push({key,source:[1,1,w-2,h-2],quad:[0,0,w-2,0,0,h-2,w-2,h-2],alpha:.5});
}
for(const plan of [atlasPlan,dense]){
 const buffer=new Float32Array(commands.length*34),runs=compilePackedCommands(commands,plan,[1,1,0,0],buffer);
 assert.deepEqual(runs.flatMap(r=>Array.from({length:r.count},(_,i)=>r.start+i)),commands.map((_,i)=>i));
 for(let i=0;i<commands.length;i++){
  const c=commands[i],l=plan.locations.get(c.key),p=plan.pages[l.page],[x,y,w,h]=c.source,o=i*34;
  const expected=[l.x+x,l.y+y,l.x+x+w,l.y+y+h,l.x+x+.5,l.y+y+.5,l.x+x+w-.5,l.y+y+h-.5];
  for(let j=0;j<8;j++)assert(Math.abs(buffer[o+6+j]*(j%2?p.height:p.width)-expected[j])<.0003);
 }
}
const bad={...textureSizes,sky:[1343,756]};assert.throws(()=>planDenseImmutableTexturePages(bad),/dimensions/);
assert.throws(()=>planDenseImmutableTexturePages(textureSizes,{maxPages:1}),/catalog/);
assert.throws(()=>planDenseImmutableTexturePages(textureSizes,{maxPixels:17_000_000}),/budget/);
assert.throws(()=>planDenseImmutableTexturePages(textureSizes,{maxDim:3500}),/dimension/);
console.log(JSON.stringify({sourceOnly:true,old:atlasPlan.pixels,dense:dense.pixels,source:dense.sourcePixels,commands:commands.length,oldRuns:compilePackedCommands(commands,atlasPlan,[1,1,0,0],new Float32Array(commands.length*34)).length,denseRuns:compilePackedCommands(commands,dense,[1,1,0,0],new Float32Array(commands.length*34)).length}));
