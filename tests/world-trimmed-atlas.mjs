import assert from 'node:assert/strict';
import {drawTrimmed,trimmedDestination} from '../labs/world/trimmed-atlas.js';
const e={cell:[41,71,19,11],offset:[3,8],full:[28,20]},dest=[12,17,56,40];
assert.deepEqual(trimmedDestination(e,dest),[18,33,38,22]);
const calls=[],g={drawImage:(...a)=>calls.push(a)},image={};
drawTrimmed(g,image,e,[0,0,28,20],dest);assert.deepEqual(calls.pop(),[image,41,71,19,11,18,33,38,22]);
drawTrimmed(g,image,null,[0,0,28,20],dest);assert.deepEqual(calls.pop(),[image,0,0,28,20,12,17,56,40]);
console.log('Trimmed immutable sprite preserves exact original destination affine and legacy source fallback');
