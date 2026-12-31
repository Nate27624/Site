// Run from root after checkout-only materialize-frozen-art.py creates stage:
// node tests/native-world-asset-registry.mjs <stage-directory>
// Mock decoder/GPU checks loader behavior; no browser, no visual/perf claim.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {createNativeAssetRegistry,parseFrozenManifest,planNativeAssets} from "../labs/world/native-asset-registry.js";
import {NATIVE_ASSET_ALIASES,PROVIDER_ASSETS,MAIL_GLYPH_KEYS} from "../labs/world/native-asset-contract.js";
const stage=resolve(process.argv[2]||"_native-stage/stage");
const manifestBytes=readFileSync("labs/world/art/frozen-c75/full-world-manifest.json");
const glyphBytes=readFileSync("labs/world/art/native-mailbox-glyphs/manifest.json");
const manifest=await parseFrozenManifest(manifestBytes);
const glyph=JSON.parse(glyphBytes.toString());
const rowByPath=new Map(manifest.files.map(x=>[x.destination,x]));
const u8=b=>new Uint8Array(b);
const byPath=p=>{
 if(p==="manifest.json")return u8(manifestBytes);
 if(p.startsWith("glyph/"))return u8(readFileSync("labs/world/art/native-mailbox-glyphs/"+p.slice(6)));
 return u8(readFileSync(resolve(stage,p)));
};
const dims=p=>rowByPath.get(p)?.dimensions??glyph.glyphs[p.slice(0,-4)]?.size;
let passes=0;
async function test(name,fn){await fn();passes++;console.log("PASS",name);}
function make({onFetch,onDecode,onUpload,startHidden=false}={}){
 let hidden=startHidden,fetches=[],decodes=[],closes=0,allocations=0,disposes=0;
 const target=new EventTarget();
 const hide=()=>{hidden=true;target.dispatchEvent(new Event("visibilitychange"));};
 const registry=createNativeAssetRegistry({stageRoot:"https://example.test/stage/",manifestURL:"https://example.test/stage/manifest.json",mailboxRoot:"https://example.test/stage/glyph/",
  hidden:()=>hidden,visibilityTarget:target,
  fetchBytes:async(url)=>{const p=new URL(url).pathname.slice("/stage/".length);fetches.push(p);let b=byPath(p);return onFetch?await onFetch(p,b,hide):b;},
  decode:async(b,p)=>{decodes.push(p);const [width,height]=dims(p);const image={width,height,close(){closes++;}};return onDecode?await onDecode(p,image,hide):image;}
 });
 const upload=({images,sizes,hidden:gate})=>{assert.equal(gate(),false);assert.deepEqual(Object.keys(images),Object.keys(sizes));allocations++;return onUpload?onUpload(hide):{ok:true,capabilities:["sprite"],dispose(){disposes++;}};};
 return {registry,hide,fetches,decodes,upload,counts:()=>({closes,allocations,disposes})};
}
const scope=(inputKeys)=>({capabilities:["sprite"],fixture:{id:"test-fixture",inputKeys}});
await test("actual all 83 c75 byte inputs, no texture decode",async()=>{
 const x=make(),r=await x.registry.auditFrozen();assert.equal(r.paths,83);assert.equal(r.verified,83);assert.equal(r.manifestHashes,1);assert.equal(x.fetches.length,84);assert.equal(x.decodes.length,0);assert.equal(x.counts().allocations,0);
});
await test("explicit scoped asset subset, actual exact texture + JSON + hit bytes",async()=>{
 const keys=["worldMap","depthBytes","sky","playerCompact","stool-0Hit"],x=make();
 const r=await x.registry.load(scope(keys));assert.equal(r.plan.fullWorld,false);assert.equal(r.snapshot().verified,5);assert.equal(r.snapshot().decoded,2);assert.equal(x.fetches.length,6);
 assert.equal(r.json("worldMap").layers.length,10);assert.ok(r.bytes("depthBytes").length>0);assert.equal(r.bytes("stool-0Hit").length,4680);
 assert.throws(()=>r.bytes("deskHit"),/Undeclared/);assert.throws(()=>r.json("sky"),/wrong type/);
 assert.deepEqual(Object.keys(r.textureSizes),["sky","playerCompact"]);
 r.upload(x.upload);assert.equal(x.counts().closes,2);r.dispose();assert.equal(x.counts().disposes,1);
});
await test("actual supplemental twelve PNGs independently pinned",async()=>{
 const x=make(),r=await x.registry.load(scope(["mailGlyphManifest",...MAIL_GLYPH_KEYS]));
 assert.equal(r.snapshot().manifestHashes,2);assert.equal(r.snapshot().verified,12);assert.equal(r.snapshot().decoded,12);assert.equal(x.fetches.length,14);
 assert.equal(Object.keys(r.glyphManifest("mailGlyphManifest")).length,12);assert.equal(Object.keys(r.textureSizes).length,12);r.dispose();assert.equal(x.counts().closes,12);
});
await test("missing full provider rejected before art fetch",async()=>{const x=make();await assert.rejects(x.registry.load({capabilities:["sprite"]}),/Missing bounded native provider/);assert.equal(x.fetches.length,1);assert.equal(x.decodes.length,0);});
await test("scope providers cannot omit actual required aliases or capacities",async()=>{
 const binding={emit(){return[]},maxCommands:1,requires:["sprite"],assetKeys:[...PROVIDER_ASSETS["sky-city"]]};
 assert.throws(()=>planNativeAssets(manifest,{capabilities:["sprite"],fixture:{id:"scope",inputKeys:["worldMap"],effects:["sky-city"]},effects:{"sky-city":binding}}),/Fixture omitted/);
 assert.throws(()=>planNativeAssets(manifest,{capabilities:["sprite"],fixture:{id:"scope",inputKeys:[...binding.assetKeys],effects:["sky-city"]},effects:{"sky-city":{...binding,requires:["mesh"]}}}),/Missing native capability/);
 assert.throws(()=>planNativeAssets(manifest,{capabilities:["sprite"],fixture:{id:"scope",inputKeys:["worldMap"],effects:["sky-city"]},effects:{"sky-city":{...binding,assetKeys:["worldMap"]}}}),/Missing declared provider asset/);
 assert.throws(()=>planNativeAssets(manifest,scope(["sky","sky"])),/Invalid fixture/);
 assert.throws(()=>planNativeAssets(manifest,scope(["fake"])),/Unknown native input/);
});
await test("all declared alias paths are pinned by appropriate original lock",async()=>{
 for(const [k,a] of Object.entries(NATIVE_ASSET_ALIASES)){
  if(a.supplemental){if(k!=="mailGlyphManifest")assert.ok(glyph.glyphs[k]);}
  else assert.ok(rowByPath.has(a.path),k);
 }
});
await test("hidden initial boot performs no fetch",async()=>{
 const x=make({startHidden:true});await assert.rejects(x.registry.load(scope(["sky"])),/blocked/);assert.equal(x.fetches.length,0);
});
await test("hide mid-read prevents hash/decode and further fetch",async()=>{
 const x=make({onFetch(p,b,hide){if(p==="assets/layered/sky.webp")hide();return b;}});
 await assert.rejects(x.registry.load(scope(["sky","playerCompact"])),/blocked/);assert.equal(x.fetches.length,2);assert.equal(x.decodes.length,0);
});
await test("hide mid-decode closes pending and previous texture, zero upload",async()=>{
 const x=make({onDecode(p,im,hide){if(p==="test/player-compact.webp")hide();return im;}});
 await assert.rejects(x.registry.load(scope(["sky","playerCompact"])),/blocked/);assert.equal(x.decodes.length,2);assert.equal(x.counts().closes,2);assert.equal(x.counts().allocations,0);
});
await test("hide after ready but before upload disposes textures",async()=>{
 const x=make(),r=await x.registry.load(scope(["sky"]));x.hide();assert.throws(()=>r.upload(x.upload),/blocked/);assert.equal(x.counts().closes,1);assert.equal(x.counts().allocations,0);
});
await test("byte corruption rejects before any decode even if second input",async()=>{
 const x=make({onFetch(p,b){if(p==="test/player-compact.webp")b[0]^=1;return b;}});
 await assert.rejects(x.registry.load(scope(["sky","playerCompact"])),/Wrong asset hash/);assert.equal(x.decodes.length,0);
});
await test("wrong actual decoded dimensions disposes image",async()=>{
 const x=make({onDecode(p,im){im.width++;return im;}});
 await assert.rejects(x.registry.load(scope(["sky"])),/Decoded asset size mismatch/);assert.equal(x.counts().closes,1);
});
await test("actual backend capability mismatch closes and disposes",async()=>{
 let disposed=0;const x=make({onUpload(){return{ok:true,capabilities:[],dispose(){disposed++;}}}}),r=await x.registry.load(scope(["sky"]));
 assert.throws(()=>r.upload(x.upload),/Actual GPU capability mismatch/);assert.equal(disposed,1);assert.equal(x.counts().closes,1);
});
console.log(JSON.stringify({passes,artPaths:83,sourceOnly:true,actualBrowser:false,performanceMeasured:false}));
