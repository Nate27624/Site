import assert from 'node:assert/strict';
import {DESK_ATLAS as a,deskFrame,deskCell} from '../labs/world/desk-atlas.js';
assert.equal(deskFrame(0),deskFrame(2*Math.PI));
assert.equal(deskFrame(-Math.PI/2),72);
for(let i=0;i<a.count;i++){
 const r=deskCell(i/a.count*2*Math.PI);assert.deepEqual(r,[i%a.columns*a.width+1,Math.floor(i/a.columns)*a.height+1,159,161]);
}
console.log('96 native chair headings and wraparound PASS');
