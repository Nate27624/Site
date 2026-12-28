import assert from 'node:assert/strict';
import {physicalPlateBounds as align} from '../src/engine/render/plate-grid.js';
assert.deepEqual(align([1,3,123,45],2),[1,3,123,45]);
assert.deepEqual(align([1,3,123,45],2.5),[0,2,124,46]);
assert.deepEqual(align([-1,-3,125,45],1.25),[-4,-4,128,48]);
assert.deepEqual(align([-1,3,123,45],Math.PI),[-1,3,123,45]);
for(const d of [1,1.25,1.5,1.75,2,2.5,3])for(const n of align([-13,15,43,97],d))assert(Math.abs(n*d-Math.round(n*d))<1e-8);
console.log('CSS plate bounds align to physical pixels without changing source geometry.');
