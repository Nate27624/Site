import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {studyStaticEffectAssets as runtime} from '../src/rooms/study/study-static-effect-assets.js';
import {studyEffectRegions} from '../src/rooms/study/study-effect-bounds.js';
const d=JSON.parse(fs.readFileSync('assets/layered/study-static-effects/provenance.json'));
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
assert.deepEqual(runtime,Object.fromEntries(Object.keys(runtime).map(k=>[k,d[k]])));
assert.equal(d.staticCount,6);assert.equal(d.dynamicCount,8);assert.equal(d.bodies.length,5);
assert.deepEqual(d.sourceGeometry.map(r=>r.z),[680,690,700,710,720,730,740,750,760]);
const source=new Map(d.sourceGeometry.map(r=>[r.id,r]));
for(const b of d.bodies){const row=source.get(b.id);assert.deepEqual(b.size,[row.width,row.height]);}
for(const asset of [d.base,...d.fronts,...d.bodies]){assert.equal(hash('assets/'+asset.url),asset.sha256);assert.equal(fs.statSync('assets/'+asset.url).size,asset.bytes);}
for(const [key,value] of Object.entries(d.sourceHashes))assert.equal(hash(key),value);
for(const [id,w,h] of [['desk-keys',60,18],['desk-mug',28,45],['cabinet-globe',60,94]]){
 const rect=studyEffectRegions(id,1,w,h)[0];assert(rect[2]*rect[3]<w*h);
}
console.log('Study coherent static band, source provenance, hit art and effect envelopes are consistent.');
