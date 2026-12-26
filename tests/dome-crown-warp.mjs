import assert from 'node:assert/strict';
import {warpDomeCrown} from '../src/rooms/observatory/dome-crown-warp.js';
// Original full-row algorithm, kept as an independent regression oracle.
function reference(source){
 const inset=606,w=310,domeAxis=754,output=new Uint8ClampedArray(620*104*4);
 const ribEdges=[
  [606,1.98],[632,2.02],[652,1.90],[666,1.82],[686,1.51],
  [726,1.02],[742,.32],[756,-.13],[799,-.91],[839,-1.32],
  [856,-1.86],[878,-1.96],[894,-1.78],[916,-1.74]
 ];
 const riseHeight=38,density=2,spanW=w*density,spanH=104;
 const rx0=ribEdges.map(([x])=>x);
 // Build one continuous surface, not individually filtered strips. The
 // first rows below the cut register on top of the same source pixels
 // and fade behind the old dome, leaving no subpixel gap on resize.
 for(let iy=0;iy<spanH;iy++){
  const y=(iy+.5)/density-42;
  if(y< -riseHeight||y>=6)continue;
  const u=Math.max(0,-y/riseHeight),span=Math.sqrt(1-u),bend=riseHeight*u*(1-u)**2;
  const anchors=y>=0?rx0:ribEdges.map(([x,slope])=>
    domeAxis+(x-domeAxis)*span+(slope-(domeAxis-x)/(2*riseHeight))*bend
  );
  // Keep the warp tangent at the join. The independent highlights
  // fade above, so the first texel here carries the natural brass.
  const sy=Math.max(0,iy-84);
  const opacity=y<0?1:(1-y/6)**1.6;
  let seg=0;
  for(let ix=0;ix<spanW;ix++){
   const x=inset+(ix+.5)/density;
   while(seg+1<anchors.length&&x>=anchors[seg+1])seg++;
   if(seg+1>=anchors.length||x<anchors[seg])continue;
   const u=(x-anchors[seg])/(anchors[seg+1]-anchors[seg]);
   const sx=(rx0[seg]+(rx0[seg+1]-rx0[seg])*u-inset)*2-.5;
   const l=Math.max(0,Math.min(spanW-1,Math.floor(sx))),r=Math.min(l+1,spanW-1);
   const f=Math.max(0,Math.min(1,sx-l)),i=(sy*spanW+l)*4,j=(sy*spanW+r)*4,o=(iy*spanW+ix)*4;
   const a=source[i+3]*(1-f),b=source[j+3]*f,total=a+b;
   if(total<=0)continue;
   for(let k=0;k<3;k++)output[o+k]=(source[i+k]*a+source[j+k]*b)/total;
   output[o+3]=total*opacity;
  }
 }

 return output;
}
for(let seed of [1,27,20261226]){
 const source=new Uint8ClampedArray(620*24*4);
 for(let i=0;i<source.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;source[i]=seed>>>24;if(i%17===3)source[i]=0;}
 assert.deepEqual(warpDomeCrown(source),reference(source));
}
assert.throws(()=>warpDomeCrown(new Uint8Array(2)),/incorrect dimensions/);
console.log('Optimized crown warp produces the original RGBA bytes for independent edge/alpha sampling fixtures.');
