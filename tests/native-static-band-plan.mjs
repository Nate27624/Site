import assert from 'node:assert/strict';
import {planNativeStaticBands} from '../src/engine/render/native-static-band-plan.js';
const r=(id,rect,fixed=true)=>({id,rect,fixed});
assert.equal(planNativeStaticBands([r('a',[0,0,3,3]),r('d',[9,9,12,12],false),r('b',[1,1,4,4])]).length,1);
assert.equal(planNativeStaticBands([r('a',[0,0,3,3]),r('d',[1,1,2,2],false),r('b',[0,0,3,3])]).length,0);
assert.equal(planNativeStaticBands([r('a',[0,0,1,1]),r('b',[100,100,101,101])]).length,0);
console.log('Native static bands never cross overlapping dynamic painters or distant sparse groups.');
