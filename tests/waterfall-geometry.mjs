import assert from 'node:assert/strict';
import {stageLength,waterfallGeometry} from '../src/rooms/pond/waterfall-geometry.js';
assert.equal(stageLength('25%',640),160);
assert.equal(stageLength('160px',640),160);
assert.equal(stageLength('auto',640),null);
assert.equal(stageLength('0px',640),0);
for(const [stageHeight,stageTop,viewportHeight] of [[672,48,768],[696,47.5,791],[480,310,1100],[672,48,768]]){
 const base={stageHeight,stageTop,viewportHeight,minDepth:320};
 const hidden=waterfallGeometry({...base,hostTop:'68.75%',hostHeight:'23.5%'});
 const visible=waterfallGeometry({...base,hostTop:.6875*stageHeight+'px',hostHeight:.235*stageHeight+'px'});
 assert.deepEqual(hidden,visible);
 assert(hidden.depth<4800);
}
const empty=waterfallGeometry({stageTop:0,stageHeight:0,viewportHeight:768,hostTop:'68%',hostHeight:'23%',minDepth:320});
assert.equal(empty.depth,320);
console.log('Waterfall depth resolves identical hidden-percent and visible-pixel geometry, with bounded unlaid fallback.');
