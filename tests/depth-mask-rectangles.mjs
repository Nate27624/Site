import assert from 'node:assert/strict';
import {depthMaskRectangles} from '../src/player/depth/mask-rectangles.js';
const W=96,H=112;
function oracle(fixed,rgba){
 const levels=new Uint8Array(W*H);let covered=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=y*W+x,live=rgba?rgba[i*4+3]:0;
  const a=fixed?live+fixed[i]*(1-live/255):live;
  const k=a<78?0:a<139?1:a<206?2:3;
  levels[i]=k;
  if(k&&(x-48)**2+(y-52)**2<529)covered+=k;
 }
 return {levels,covered};
}
function decode(lines){
 const levels=new Uint8Array(W*H);
 for(let k=1;k<=3;k++){
  const rect=/M(\d+) (\d+)h(\d+)v(\d+)H(\d+)Z/g;
  let token,total=0;
  while((token=rect.exec(lines[k]))){
   const [x,y,w,h,returnX]=token.slice(1).map(Number);
   assert.equal(returnX,x);assert(w>0&&h>0&&x+w<=W&&y+h<=H);
   total+=token[0].length;
   for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
    assert.equal(levels[j*W+i],0,'non-overlapping exact rectangles');
    levels[j*W+i]=k;
   }
  }
  assert.equal(total,lines[k].length);
 }
 return levels;
}
let seed=1907;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed>>>24};
for(const pattern of ['empty','solid','stripes','stagger','mixed','thresholds']){
 const fixed=new Uint8Array(W*H),rgba=new Uint8Array(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=y*W+x;
  fixed[i]=pattern==='empty'?0:pattern==='solid'?255:pattern==='stripes'?Math.floor(x/7)%4*85:pattern==='mixed'?random():pattern==='thresholds'?[77,78,138,139,205,206][x%6]:x<(y%11)*6?90:210;
  rgba[i*4+3]=pattern==='mixed'?random():0;
 }
 for(const [f,r] of [[fixed,rgba],[fixed,null],[null,rgba]]){
  const actual=depthMaskRectangles(W,H,f,r),expected=oracle(f,r);
  assert.equal(actual.covered,expected.covered);
  assert.deepEqual(decode(actual.lines),expected.levels);
 }
}
const solid=new Uint8Array(W*H).fill(255);
const lines=depthMaskRectangles(W,H,solid,null).lines;
assert.equal(lines[3],'M0 0h96v112H0Z');
console.log('Run-length SVG rectangles match every original mask pixel and overlap level.');
