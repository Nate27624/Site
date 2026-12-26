import assert from 'node:assert/strict';
import {planStaticBands} from './band-plan.mjs';
const rec=(id,bounds,immutable=true,barrier=false)=>({id,bounds,immutable,barrier});
const test=[rec('a',[0,0,4,4]),rec('npc',[7,7,9,9],false),rec('b',[2,2,6,6]),
 rec('c',[7,7,11,11]),rec('wall',[0,0,14,14],false,true),rec('d',[0,0,4,4])];
let plan=planStaticBands(test);
assert.deepEqual(plan.commands.map(c=>c.kind==='native'?c.id:c.ids),[['a','b'],'npc',['c'],'wall',['d']]);
assert.equal(plan.surfacesAfter,5);
assert.throws(()=>planStaticBands([test[0],test[0]]));
assert.throws(()=>planStaticBands([rec('bad',[0,0,0,4])]));
const W=23,H=19;
let seed=123456;
const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const int=n=>Math.floor(rng()*n);
function draw(raster,r){
 const [x0,y0,x1,y1]=r.bounds,ix=Number(r.id.slice(1)),a=(ix%9+2)/11;
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
  const at=(y*W+x)*4;
  for(let c=0;c<3;c++)raster[at+c]=Math.round(((ix*37+x*13+y*29+c*73)%256)*a+raster[at+c]*(1-a));
  raster[at+3]=Math.round(255*a+raster[at+3]*(1-a));
 }
}
let saved=0,before=0,after=0;
for(let i=0;i<2000;i++){
 const objects=Array.from({length:25},(_,id)=>{
  const x=int(W-2),y=int(H-2);
  return rec('s'+id,[x,y,Math.min(W,x+1+int(8)),Math.min(H,y+1+int(8))],rng()>.35,rng()<.05);
 });
 const p=planStaticBands(objects),map=new Map(objects.map(r=>[r.id,r]));
 const expected=new Uint8Array(W*H*4),actual=new Uint8Array(expected.length);
 for(const r of objects)draw(expected,r);
 // The oracle verifies the flattened source order, not intermediate alpha
 // rounding of Canvas2D or the browser CSS composition of multiple canvases.
 for(const c of p.commands){
  if(c.kind==='native')draw(actual,map.get(c.id));
  else for(const id of c.ids)draw(actual,map.get(id));
 }
 assert.deepEqual(expected,actual,'static source crossed an overlapping native or static draw');
 assert.equal(p.commands.flatMap(c=>c.kind==='native'?[c.id]:c.ids).length,objects.length);
 before+=p.surfacesBefore;after+=p.surfacesAfter;saved+=p.surfacesBefore-p.surfacesAfter;
}
console.log('2,000 exact partial-order raster scenes; '+before+' independent sources → '+after+' planned surfaces ('+saved+' fewer). Synthetic geometry only.');
