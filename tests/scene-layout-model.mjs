import assert from 'node:assert/strict';
import {BEFORE_ANCHOR,createLayeredLayout,resolveLayerOrder} from '../src/engine/scene/scene-layout-model.js';
import {ROOM_VISUAL_IDS} from '../src/engine/scene/room-catalog.js';
const hosted=new Set(['windmill','thruster','water','petals']);
// Registered fixture covers every authored layer constraint; the primary
// house image IDs are supplied by the base layout rather than room ownership.
const registered=Object.fromEntries(Object.values(ROOM_VISUAL_IDS).flat().filter(id=>!hosted.has(id)).map(id=>[id,[1,2,3,4]]));
for(const hasKitchen of [true,false]){
 const {boxes,order,depthById}=createLayeredLayout({registeredBounds:registered,hasKitchen});
 assert.equal(Object.hasOwn(boxes,'kitchen'),hasKitchen);
 assert.equal(new Set(order).size,order.length);
 assert.deepEqual(order.slice(-2),['stair-rail-left','stair-rail-right']);
 for(const [anchor,children] of Object.entries(BEFORE_ANCHOR)){
  assert.deepEqual(order.slice(order.indexOf(anchor)-children.length,order.indexOf(anchor)),children,anchor);
  for(const child of children)assert(depthById.get(child)<depthById.get(anchor));
 }
 assert(order.every((id,i)=>depthById.get(id)===(i+1)*10));
 assert.deepEqual(boxes.sofa,[315,326,361,139]);
 assert.deepEqual(boxes['garden-glass'],registered['garden-glass']);
}
assert.deepEqual(resolveLayerOrder(['back','mid','front'],{front:['mid'],mid:['back']}),['back','mid','front']);
assert.throws(()=>resolveLayerOrder(['a','a'],{}),/Duplicate/);
assert.throws(()=>resolveLayerOrder(['a'],{a:['b']}),/Unknown layer/);
assert.throws(()=>resolveLayerOrder(['a','b','c'],{a:['c'],b:['c']}),/Multiple/);
assert.throws(()=>resolveLayerOrder(['a','b'],{a:['b'],b:['a']}),/Cyclic/);
console.log('Authored placement and explicit back-to-front constraints remain stable and reject ambiguous ownership.');
