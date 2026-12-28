import assert from 'node:assert/strict';
import {planGpuWorldCache} from '../src/engine/render/scene-v2/gpu-world-cache-layout.js';
const r=(id,visible=true,elementId=id)=>({id,element:{id:elementId},visible,geometry:[0,0,100,0,0,100]});
const rows=[r('a'),r('b',true,'layered-sofa'),r('dynamic'),r('c'),r('d'),r('hidden',false)];
const proposal={width:200,height:100,ids:rows.map(x=>x.id),fixed:new Map(['a','b','c','d'].map(id=>[id,{}])),envelopes:new Map([['dynamic',[80,0,110,20]],['hidden',[0,0,8,8]]])};
const plan=planGpuWorldCache(rows,proposal,{minSavings:0});
assert(plan);assert.equal(plan.staticMembers,4);assert.deepEqual(plan.jobs[0].records.map(r=>r.id),['a','b','c','d']);
assert.deepEqual(plan.corrections.get('dynamic').group.records.map(r=>r.id),['c','d']);assert.deepEqual(plan.corrections.get('dynamic').exactCorrection,[80,0,100,20]);
assert.deepEqual(plan.corrections.get('b').group.records.map(r=>r.id),['c','d']);assert.deepEqual(plan.corrections.get('b').exactCorrection,[0,0,100,100]);
assert(!plan.corrections.has('hidden'));assert.equal(planGpuWorldCache(rows.slice().reverse(),proposal,{minSavings:0}),null);
assert.equal(planGpuWorldCache(rows,proposal,{maxArea:100}),null);
console.log('Live GPU static cache layout budgets exact base, corrected dynamic envelopes and potential receiver shadows.');
// A hidden moving source still reserves its correction rectangle but does
// not perform any fragment sampling until it appears.
const hiddenFirst=[r('hidden',false),...Array.from({length:10},(_,i)=>r('fixed'+i))];
const hiddenProposal={width:100,height:100,ids:hiddenFirst.map(x=>x.id),fixed:new Map(hiddenFirst.slice(1).map(x=>[x.id,{}])),envelopes:new Map([['hidden',[0,0,100,100]]])};
const detail={};
const h=planGpuWorldCache(hiddenFirst,hiddenProposal,{diagnostic:detail,shadows:new Map()});
assert(h);assert.equal(h.correctionWork,0);assert.equal(detail.requestedPixels,20000);assert.equal(detail.reason,'accepted');
const rejection={};assert.equal(planGpuWorldCache(hiddenFirst,hiddenProposal,{maxArea:100,diagnostic:rejection}),null);assert.equal(rejection.reason,'atlas-capacity');
