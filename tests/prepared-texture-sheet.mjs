import assert from 'node:assert/strict';
import {extraFixedBodyRegions as regions} from '../src/engine/render/extra-fixed-body-regions.js';
import {planPreparedTextureSheet,mapPreparedTextureSheet} from '../src/engine/render/scene-v2/prepared-texture-sheet.js';
import {packAtlas} from '../src/engine/render/scene-v2/atlas-pack.js';
const rows=regions.flatMap(g=>g.spec.atlas.bodies.map(({id,rect:[x,y,w,h]})=>({id:'original-'+id,definition:{id},w,h,visible:true,registered:true,revision:7})));
const plan=planPreparedTextureSheet(rows,regions);
assert.equal(plan.entries.size,7);
assert.equal(plan.width,512);assert.equal(plan.height,270);
const packed=packAtlas([{id:'other',width:20,height:30},{id:plan.id,width:plan.width,height:plan.height}]);
assert(mapPreparedTextureSheet(packed,plan));
const origin=packed.slots.get(plan.id);
for(const [id,{rect,record,revision}] of plan.entries){
 const slot=packed.slots.get(id);assert.deepEqual([slot.x-origin.x,slot.y-origin.y,slot.width,slot.height],rect);
 assert.equal(record.revision,revision);
}
assert.equal(planPreparedTextureSheet(rows.slice(1),regions),null);
assert.equal(planPreparedTextureSheet(rows.map((r,i)=>i===0?{...r,w:r.w+1}:r),regions),null);
assert.equal(planPreparedTextureSheet(rows.map((r,i)=>i===0?{...r,part:{}}:r),regions),null);
assert.equal(planPreparedTextureSheet([...rows,rows[0]],regions),null);
const conflicting=structuredClone(regions.map(g=>({spec:g.spec,fixedIds:g.fixedIds})));
conflicting[0].spec.atlas.bodies[1].rect=conflicting[0].spec.atlas.bodies[0].rect.slice();
assert.equal(planPreparedTextureSheet(rows,conflicting),null);
console.log('Seven immutable bodies share an exact packed rectangle, with safe membership and dimension rejection.');

import {gpuFixedWorldRegion as world} from '../src/engine/render/gpu-fixed-world-region.js';
const worldRecords=world.spec.atlas.bodies.map(({id,rect:[x,y,w,h]})=>({id:'world-'+id,definition:{id},w,h,visible:true,registered:true,revision:5}));
assert.equal(planPreparedTextureSheet(worldRecords,[world]).entries.size,19);
