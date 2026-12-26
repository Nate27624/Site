import assert from 'node:assert/strict';
import {frameStatistics} from '../src/app/device-measurement.js';
const s=frameStatistics(Array(120).fill(1000/60),2000);
assert.equal(s.fps,60);assert.equal(s.under20,1);assert.equal(s.missed60,0);assert(s.sampleOk);
assert.equal(frameStatistics([16,33,16],65).sampleOk,false);
assert.equal(frameStatistics([16,33,16],65).missed60,1);
assert.equal(frameStatistics([],0).sampleOk,false);
console.log('Device report frame statistics preserve measured elapsed time, frame count and sample quality.');
