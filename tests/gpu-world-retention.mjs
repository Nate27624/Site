import assert from 'node:assert/strict';
import {createGpuWorldRetentionTracker} from '../src/engine/render/scene-v2/gpu-world-retention.js';
const source=(id,x=0,visible=true)=>({id,textureId:id,revision:0,geometryRevision:0,visible,geometry:[x,0,x+10,0,x,10]});
const a=source('a'),b=source('b'),d=source('moving'),hidden=source('hidden',0,false),records=[a,b,d,hidden];
const tracker=createGpuWorldRetentionTracker({minFrames:2,minStableMs:10,retryMs:0,minStatic:2,margin:5});
const tick=(now,orderVersion=0)=>tracker.update(records,{width:200,height:100,orderVersion,now});
tick(0);d.geometryRevision++;d.geometry=[1,0,11,0,1,10];tick(20);
const p=tracker.propose(records,20);assert.deepEqual([...p.fixed.keys()],['a','b']);assert(tracker.validate(p,records).valid);assert(tracker.activate(p,20));
d.geometryRevision++;d.geometry=[3,0,13,0,3,10];assert(tick(30).valid);
hidden.visible=true;hidden.geometryRevision++;assert.match(tick(40).reason,/envelope/);assert.match(tracker.validate(p,records).reason,/envelope/);
hidden.visible=false;hidden.geometryRevision++;tick(50);const p2=tracker.propose(records,50);assert(tracker.activate(p2,50));
a.revision++;assert.match(tick(60).reason,/static source changed/);
assert(!tracker.propose(records,60)?.fixed.has('a'));
// Shared source revision is also a dependency even if its record unchanged.
const c=source('c');c.textureId=b.textureId;const copy=[b,c,source('q')],t2=createGpuWorldRetentionTracker({minFrames:2,minStableMs:1,retryMs:0,minStatic:2});
t2.update(copy,{width:200,height:100,orderVersion:0,now:0});t2.update(copy,{width:200,height:100,orderVersion:0,now:2});assert(t2.activate(t2.propose(copy,2),2));
c.revision++;assert.match(t2.update(copy,{width:200,height:100,orderVersion:0,now:3}).reason,/static source changed/);
console.log('Static world retention deopts on exact static revision, topology, or dynamic envelope changes.');
