import assert from 'node:assert/strict';
import {filterTravel,stepFacing} from '../src/player/motion/facing.js';
assert.equal(filterTravel(0,0,0,0),null);
const right=filterTravel(0,0,10,0);
assert.equal(right.target,0);assert(right.x>0&&right.y===0);
assert.equal(filterTravel(0,0,.1,0).target,null);
const down=filterTravel(right.x,right.y,0,10);
assert(down.target>1&&down.target<=Math.PI/2);
assert.deepEqual(stepFacing(Math.PI-.1,-Math.PI+.1,16,false),{heading:-Math.PI+.1,done:true});
let heading=Math.PI-.1,done=false,frames=0;
while(!done&&frames++<50){
 const next=stepFacing(heading,-Math.PI+.1,16,true);
 assert(next.done||next.heading>heading,'wrap takes the shorter direction');
 heading=next.heading;done=next.done;
}
assert(done);assert.equal(heading,-Math.PI+.1);
assert.deepEqual(stepFacing(0,1,500,true),stepFacing(0,1,50,true));
console.log('Player facing preserves filtered movement, shortest angular turn and reduced-motion snap.');
