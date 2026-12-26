import assert from 'node:assert/strict';
import {primingLimits,primingShouldYield} from '../src/engine/animation/priming-policy.js';
const normal=primingLimits(),fast=primingLimits({adaptive:true}),slow=primingLimits({adaptive:true,frameGap:90}),
 input=primingLimits({adaptive:true,frameGap:90,recentInput:true});
assert.deepEqual(normal,{milliseconds:6,layers:Infinity,pixels:Infinity});
assert(fast.milliseconds<slow.milliseconds&&slow.layers>fast.layers&&input.milliseconds<fast.milliseconds);
assert.equal(primingLimits({adaptive:true,density:2}).pixels,4*fast.pixels);
const test=(limits,elapsed=0,layers=1,pixels=1,nextPixels=1,activating=false)=>primingShouldYield({limits,elapsed,layers,pixels,nextPixels,activating});
assert.equal(test(normal,5.99),false);assert.equal(test(normal,6),true);
assert.equal(test(slow,100,0,0,10000000),false);
assert.equal(test(slow,100,10,400000,90000,true),false);
assert.equal(test(input,0,input.layers),true);
assert.equal(test(input,0,1,input.pixels-1,2),true);
assert.equal(test(fast,0,2,10000,20000),false);
console.log('First paint retains original default, bounded adaptive batch sizes, and direct reaction priority.');
