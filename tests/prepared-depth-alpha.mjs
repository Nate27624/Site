import assert from 'node:assert/strict';
import {prepareDepthResampler,samplePreparedAlpha,compositePreparedDepth} from '../src/player/depth/prepared-depth-alpha.js';
const source={alpha:Uint8Array.from([0,255,255,0]),width:2,height:2};
let p=prepareDepthResampler(source,2,2);assert.deepEqual([samplePreparedAlpha(p,0,0),samplePreparedAlpha(p,1,0),samplePreparedAlpha(p,0,1),samplePreparedAlpha(p,1,1)],[0,255,255,0]);
p=prepareDepthResampler(source,3,3);assert.equal(samplePreparedAlpha(p,1,1),128);
const b=new Uint8Array(4);compositePreparedDepth(prepareDepthResampler(source,2,2),b,2,2,0,0,.5);assert.deepEqual([...b],[0,128,128,0]);
compositePreparedDepth(prepareDepthResampler(source,2,2),b,2,2,0,0,.5);assert.deepEqual([...b],[0,192,192,0]);
console.log('Prepared depth alpha uses pixel-centered sampling and exact source-over mask accumulation.');
