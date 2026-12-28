import assert from 'node:assert/strict';
import {createRetainedScene} from '../src/engine/render/scene-v2/retained-scene.js';
import {createRetainedInstances,retainedNodeFloats,sceneInstanceStride,sceneAtlasInstances} from '../src/engine/render/scene-v2/gpu-backend.js';
const graph=createRetainedScene(),make=(id,z)=>({id,element:{},visible:true,w:20,h:20,z,localZ:0,nestedZ:0,order:z,alpha:1,geometry:[z,0,z+20,0,z,20,z+20,20]}),a=make('a',0),b=make('b',1),c=make('c',2);
const packed={width:80,height:20,slots:new Map([a,b,c].map((r,i)=>[r.id,{x:i*20,y:0,width:20,height:20}]))};
for(const r of [a,b,c])graph.add(r);
const retained=createRetainedInstances(graph,packed),count=sceneInstanceStride;
assert.deepEqual(graph.takeTextures(),[a,b,c].map(record=>({record,rect:null})));
const first=retained.update();assert.equal(first.rebuild,true);assert.equal(first.changed,3);
const original=first.data.slice();assert.equal(first.instanceCount,6);assert.equal(retainedNodeFloats,68);
assert.deepEqual(first.data.subarray(0,count),sceneAtlasInstances([a],packed));
const unchanged=retained.update();assert.equal(unchanged.rebuild,false);assert.deepEqual(unchanged.ranges,[]);assert.equal(unchanged.data,first.data);
// Two notifications of the same source collapse to one texture update.
graph.textureChanged(b);graph.textureChanged(b);assert.deepEqual(graph.takeTextures(),[{record:b,rect:null}]);assert.deepEqual(retained.update().ranges,[]);
graph.textureChanged(b,[1,2,3,4]);graph.textureChanged(b,[2,3,5,2]);assert.deepEqual(graph.takeTextures(),[{record:b,rect:[1,2,6,4]}]);
graph.textureChanged(b,[1,2,3,4]);graph.textureChanged(b);assert.deepEqual(graph.takeTextures(),[{record:b,rect:null}]);
graph.textureChanged(b,[[1,1,2,2],[12,12,3,3]]);assert.deepEqual(graph.takeTextures(),[{record:b,rect:[[1,1,2,2],[12,12,3,3]]}]);
graph.textureChanged(b,[[1,1,3,3],[12,12,3,3]]);graph.textureChanged(b,[2,2,3,3]);assert.deepEqual(graph.takeTextures(),[{record:b,rect:[[12,12,3,3],[1,1,4,4]]}]);
graph.textureChanged(b,[[1,1,3,3],[12,12,3,3]]);graph.textureChanged(b);assert.deepEqual(graph.takeTextures(),[{record:b,rect:null}]);
graph.textureChanged(b,[[1,1,3,3],[19,19,3,3]]);assert.deepEqual(graph.takeTextures(),[{record:b,rect:null}]);

// Geometry dirties only its existing slot, without texture traffic.
b.geometry=b.geometry.map((v,i)=>i%2?v+2:v);graph.geometryChanged(b);
const moved=retained.update();assert.equal(moved.rebuild,false);assert.deepEqual(moved.ranges,[{start:retainedNodeFloats,end:2*retainedNodeFloats}]);
assert.deepEqual(moved.data.subarray(0,retainedNodeFloats),original.subarray(0,retainedNodeFloats));
assert.deepEqual(moved.data.subarray(2*retainedNodeFloats),original.subarray(2*retainedNodeFloats));
assert.deepEqual(graph.takeTextures(),[]);
const shadow={u:30,v:50,rx:20,ry:20,alpha:.25};
assert.equal(retained.update(new Map([[b.element,shadow]])).changed,1);
const shadows=retained.update(new Map([[c.element,shadow]]));assert.deepEqual(shadows.ranges,[{start:retainedNodeFloats,end:3*retainedNodeFloats}]);
assert.equal(retained.update(new Map([[c.element,{...shadow}]])).changed,0);
b.visible=false;graph.geometryChanged(b,{visible:true});assert.equal(retained.update().rebuild,false);assert.ok(moved.data.subarray(retainedNodeFloats,2*retainedNodeFloats).every(v=>v===0));
b.visible=true;graph.geometryChanged(b,{visible:true});assert.deepEqual(graph.takeTextures(),[{record:b,rect:null}]);assert.equal(retained.update().changed,1);
b.z=4;graph.geometryChanged(b,{order:true});const reordered=retained.update();assert.equal(reordered.rebuild,true);assert.deepEqual(graph.ordered,[a,c,b]);
graph.remove(a);assert.equal(retained.update().instanceCount,4);assert.equal(graph.size,2);
console.log('Retained graph: source notifications deduplicate; geometry/shadow patches remain local; only order and membership reallocate.');
// While the cache is active, the original CPU/GPU instances need not
// be updated. The graph deduplicates every notification until fallback.
const previous=retained.update().data.slice();
for(let i=0;i<20;i++){
 b.geometry=b.geometry.map((v,j)=>j%2?v+1:v);graph.geometryChanged(b);
 c.geometry=c.geometry.map((v,j)=>j%2?v:v+1);graph.geometryChanged(c);
}
const latestShadows=new Map([[c.element,{u:25,v:40,rx:12,ry:9,alpha:.5}]]);
const resumed=retained.update(latestShadows);
assert.equal(resumed.changed,2);assert.equal(resumed.rebuild,false);
assert.notDeepEqual(resumed.data,previous);
const fresh=createRetainedInstances(graph,packed).update(latestShadows);
assert.deepEqual(resumed.data,fresh.data,'deopt restores latest current geometry/shadow bytes, never frozen state');
