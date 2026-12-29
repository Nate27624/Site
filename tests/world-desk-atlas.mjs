import assert from 'node:assert/strict';
import {DESK_ATLAS as a,deskFrame,deskCell} from '../labs/world/desk-atlas.js';
assert.equal(deskFrame(0),deskFrame(2*Math.PI));
assert.equal(deskFrame(-Math.PI/2),72);
for(let i=0;i<a.count;i++){
 const r=deskCell(i/a.count*2*Math.PI);assert.deepEqual(r,[i%a.columns*a.width+1,Math.floor(i/a.columns)*a.height+1,159,161]);
}
console.log('96 native chair headings and wraparound PASS');
const {deskCompactDraw}=await import('../labs/world/desk-atlas.js');
const v=deskCompactDraw({cell:[20,30,50,60],offset:[15,10]},[0,0,159,161]);assert.deepEqual(v,{source:[20,30,50,60],dest:[15,10,50,60]});
