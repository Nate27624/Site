import assert from 'node:assert/strict';
import {SHELF_IDS,SHELF_CELL,shelfCell} from '../labs/world/shelf-atlas.js';
const cells=SHELF_IDS.flatMap(id=>[shelfCell(id,false),shelfCell(id,true)]);
assert.equal(cells.length,4);
for(let i=0;i<4;i++){const r=cells[i];assert.equal(r[0],i*SHELF_CELL.width+1);assert.deepEqual(r.slice(1),[1,80,202]);}
assert.throws(()=>shelfCell('x',false));
console.log('Four guarded native upright/fallen shelf cells PASS');
