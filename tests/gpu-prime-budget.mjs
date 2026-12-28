import assert from 'node:assert/strict';
import {primeBatchBudget} from '../src/engine/render/scene-v2/gpu-backend.js';
assert.deepEqual(primeBatchBudget(false,30,100),{maxCount:6,timeBudget:2,pixelBudget:Infinity});
assert.deepEqual(primeBatchBudget(true,3,16.7),{maxCount:24,timeBudget:2,pixelBudget:524288});
assert.equal(primeBatchBudget(true,5,29).maxCount,6);
assert.equal(primeBatchBudget(true,9,17).timeBudget,1);
assert.equal(primeBatchBudget(true,13,17).maxCount,3);
assert.equal(primeBatchBudget(true,3,55).maxCount,3);
console.log('GPU prime budget backs off after late or busy frames and caps the working set.');
