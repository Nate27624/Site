import assert from 'node:assert/strict';
import {workshopEffectRegions} from '../src/rooms/workshop/workshop-effect-bounds.js';
const tools=workshopEffectRegions('lab-tools',1,135,66);
assert.equal(tools.length,2);assert(tools[0][0]+tools[0][2]<tools[1][0]);
assert.equal(workshopEffectRegions('server-rack',1,98,126).length,12);
for(const [id,w,h] of [['lab-shelf',62,68],['lab-displays',93,86],['lab-scope',31,46],['lab-bench',162,81],['lab-tools',135,66],['lab-core',81,105]]){
 for(const density of [1,2])for(const [x,y,rw,rh] of workshopEffectRegions(id,density,w*density,h*density)){
  assert(x>=0&&y>=0&&rw>0&&rh>0&&x+rw<=w*density&&y+rh<=h*density);
 }
}
assert.deepEqual(workshopEffectRegions('lab-gear',1,67,91),[[0,0,67,91]]);
assert.throws(()=>workshopEffectRegions('lab-shelf',0,62,68));
console.log('Workshop effect regions are authored, bounded and disjoint where possible.');
