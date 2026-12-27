import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {workshopPlaneAssets} from '../src/rooms/workshop/workshop-plane-assets.js';
const manifest=JSON.parse(fs.readFileSync('assets/layered/workshop-static/provenance.json','utf8'));
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
assert.deepEqual(workshopPlaneAssets,{sourceGeometry:manifest.sourceGeometry,plates:manifest.plates});
assert.equal(manifest.bakeScale,3);
assert.equal(manifest.sourceGeometry.length,17);
const ids=manifest.sourceGeometry.map(r=>r.id);
const all=manifest.plates.flatMap(p=>p.ids);
assert.equal(new Set(all).size,7);
assert(all.every(id=>ids.includes(id)));
assert(manifest.sourceGeometry.every((r,i)=>i===0||r.z>manifest.sourceGeometry[i-1].z));
for(const p of manifest.plates){
 assert(p.ids.every((id,i)=>ids.indexOf(id)===ids.indexOf(p.ids[0])+i));
 assert.equal(hash('assets/'+p.url),p.sha256);
 assert.equal(fs.statSync('assets/'+p.url).size,p.bytes);
}
for(const [name,h] of Object.entries(manifest.sourceHashes))assert.equal(hash(name),h);
console.log('Offline plate asset, provenance, runtime geometry and painter order are consistent.');
