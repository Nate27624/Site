import assert from 'node:assert/strict';
import {createWaterHitMask,waterHitAt} from '../src/rooms/pond/pond-art.js';
const width=560,height=320,rgba=new Uint8ClampedArray(width*height*4);
let seed=0x515eb;
for(let i=0;i<rgba.length;i++){
 seed=(Math.imul(seed,1664525)+1013904223)>>>0;rgba[i]=seed>>>24;
}
const mask=createWaterHitMask(rgba);
for(let y=0;y<height;y++)for(let x=0;x<width;x++){
 const i=(y*width+x)*4,[r,g,b,a]=rgba.subarray(i,i+4);
 const original=a>190&&b>r+15&&g>r+7;
 assert.equal(waterHitAt(mask,width,height,x+.45,y+.75),original);
}
for(const [x,y] of [[-1,0],[0,-.1],[width,0],[0,height],[Infinity,1],[NaN,1]])assert.equal(waterHitAt(mask,width,height,x,y),false);
assert.equal(waterHitAt(undefined,width,height,0,0),false);
console.log('179,200 bank hit pixels and out-of-bounds samples exactly match the old water threshold.');
