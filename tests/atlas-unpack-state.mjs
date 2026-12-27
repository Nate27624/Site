import assert from 'node:assert/strict';
import {createAtlasUnpackState} from '../src/engine/render/scene-v2/gpu-backend.js';
const calls=[];
const gl={UNPACK_ROW_LENGTH:1,UNPACK_SKIP_PIXELS:2,UNPACK_SKIP_ROWS:3,pixelStorei(p,v){calls.push([p,v]);}};
const unpack=createAtlasUnpackState(gl);
unpack.set(0,0,0);unpack.set(0,0,0);unpack.set(40,4,8);unpack.set(40,5,8);unpack.set(50,5,3);unpack.set(0,0,0);unpack.set(0,0,0);
assert.deepEqual(calls,[[1,0],[2,0],[3,0],[1,40],[2,4],[3,8],[2,5],[1,50],[3,3],[1,0],[2,0],[3,0]]);
assert.equal(unpack.calls(),calls.length);
console.log('Unpack-state cache avoids redundant GL state commands and restores batch defaults.');
