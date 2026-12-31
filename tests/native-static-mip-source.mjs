import assert from "node:assert/strict";
import {planTexturePages,planStaticMipPages} from "../labs/world/gpu-packed-backend.js";
import {readFileSync} from "node:fs";
import {NATIVE_PLATES,NATIVE_ASSET_ALIASES} from "../labs/world/native-asset-contract.js";
const manifest=JSON.parse(readFileSync(new URL("../labs/world/art/frozen-c75/full-world-manifest.json",import.meta.url)));
const keys=["sky",...NATIVE_PLATES],rows=new Map(manifest.files.map(r=>[r.destination,r]));
assert.equal(keys.length,10);
const sizes=Object.fromEntries(keys.map(key=>[key,rows.get(NATIVE_ASSET_ALIASES[key].path).dimensions]));
const baseline=planTexturePages(sizes),candidate=planStaticMipPages(sizes);
assert.equal(baseline.pixels,9248130);assert.equal(baseline.pages.length,1);
assert.equal(candidate.sourcePixels,7918924);assert.equal(candidate.pixels,10554271);assert.equal(candidate.pages.length,10);
for(const [k,loc] of candidate.locations){assert.equal(loc.x,0);assert.equal(loc.y,0);assert.deepEqual([loc.width,loc.height],sizes[k]);assert.equal(candidate.pages[loc.page].width,loc.width);assert.equal(candidate.pages[loc.page].height,loc.height);}
for(const [data,opts] of [[{bad:[0,1]},{}],[{bad:[1,4097]},{}],[sizes,{maxPixels:10554270}],[{},{}],[{...sizes,extra:[1,1]},{}]])assert.throws(()=>planStaticMipPages(data,opts));
console.log(JSON.stringify({baseline:baseline.pixels,mip:candidate.pixels,source:candidate.sourcePixels,baselinePages:baseline.pages.length,mipPages:candidate.pages.length,scope:"immutable source dimensions/residency only; no browser, fidelity, or speed claim",negativeCases:5}));
