import assert from 'node:assert/strict';
import {stoolCell,stoolPressure,createStoolPressure} from '../labs/world/stool-atlas.js';
import {createLoungeCat} from '../labs/world/lounge-cat.js';
assert.deepEqual(stoolCell(0),[497,81,60,78]);
for(let p=-.2;p<1;p+=.003)for(let q=-.1;q<.7;q+=.011){
 const n=stoolPressure(p,q);assert(n>=-18&&n<=60);assert(stoolCell(n).every(Number.isFinite));
}
const pressure=createStoolPressure();
pressure.start(0,0,false);assert.deepEqual(pressure.read(0),[0,0,0]);assert(pressure.read(.49)[0]>0);
pressure.start(1,.5,false);assert(pressure.read(.55)[0]!==0);
assert(pressure.read(1.1)[1]>0);pressure.release(1.1);assert.deepEqual(pressure.read(1.7),[0,0,0]);
const c=createLoungeCat([429,365,58,30]),s={x:271,y:329,area:[252,316,290,350],dir:-1.9,kitchenStool:0};
assert(c.sitAt(s,[271,329],0,2,false,false,[250,360]));assert.deepEqual(c.update(2).point,[250,360]);
assert(c.update(2.2).point[0]>250);assert.equal(c.update(2.6).seatKind,'stool');assert.deepEqual(c.update(2.6).point,[271,329]);assert(c.stoolPressure(2.6)[0]>0);
c.move([280,331],2.7);assert(c.update(2.7).seated);
c.move([420,520],2.7);assert.equal(c.update(2.7).kind,'departing');assert.deepEqual(c.update(3.3),null);assert.deepEqual(c.stoolPressure(3.3),[0,0,0]);
assert(c.sitAt(s,[271,329],0,4,true));assert(c.update(4).seated);assert.deepEqual(c.stoolPressure(4,true),[0,0,0]);
console.log('Exact native stool pressure cells, contact motion, retarget and release PASS');
