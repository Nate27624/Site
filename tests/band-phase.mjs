import assert from 'node:assert/strict';
import {alignBandPhase} from '../src/engine/render/band-phase.js';
import {nextPaintTime} from '../src/engine/animation/paint-scheduler.js';
const objs=[{id:'a',offset:0,period:1000/15,next:110},{id:'b',offset:1000/60,period:1000/15,next:115},
 {id:'c',offset:2000/60,period:1000/20,next:99}];
const saved=objs.map(o=>({...o}));
const restore=alignBandPhase(objs,100);
assert(objs.every((o,i)=>o.offset===0&&o.period===saved[i].period&&o.next<=saved[i].next));
for(const o of objs)o.next=nextPaintTime(o.offset,o.period,200);
restore(200);
assert(objs.every((o,i)=>o.offset===saved[i].offset&&o.period===saved[i].period));
console.log('Band phase alignment preserved authored periods, existing due deadlines, and restored original offsets.');
