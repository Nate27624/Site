import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {workshopStaticEffectAssets as runtime} from '../src/rooms/workshop/workshop-static-effect-assets.js';
const d=JSON.parse(fs.readFileSync('assets/layered/workshop-static-effects/provenance.json'));
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
assert.deepEqual(runtime,Object.fromEntries(Object.keys(runtime).map(k=>[k,d[k]])));
assert.equal(d.staticCount,15);assert.equal(d.dynamicCount,10);assert.equal(d.bodies.length,8);
const source=new Map(d.sourceGeometry.map(r=>[r.id,r]));
for(const b of d.bodies){const row=source.get(b.id);assert.deepEqual(b.size,[row.width,row.height]);}
for(const f of d.fronts){assert.equal(f.size[0],3*f.box[2]);assert.equal(f.size[1],3*f.box[3]);}
for(const asset of [d.base,...d.fronts,...d.bodies]){assert.equal(hash('assets/'+asset.url),asset.sha256);assert.equal(fs.statSync('assets/'+asset.url).size,asset.bytes);}
for(const [key,value] of Object.entries(d.sourceHashes))assert.equal(hash(key),value);
console.log('Immutable workshop base, foreground masks, hit bodies and exact authoring provenance are consistent.');
