import assert from 'node:assert/strict';
import {createDamagePlanner,pixelBounds,intersect,area} from '../src/engine/render/damage-plan.js';
const src=(id,bounds,revision=0,transformKey='identity',visible=true)=>({id,bounds,revision,transformKey,visible});
const p=createDamagePlanner({maxRegions:100,fullAreaRatio:1});
assert.deepEqual(pixelBounds([-1.2,3.1,5.2,9.01],10,10,.5),[0,2,6,10]);
assert.equal(pixelBounds([11,11,13,13],10,10),null);
assert.throws(()=>pixelBounds([0,0,NaN,1],10,10));
const first=[src('back',[0,0,20,20]),src('moving',[3,3,7,7]),src('front',[6,6,10,10])];
let q=p.plan(first,20,20);assert.equal(q.dirtyPixels,400);assert.deepEqual(q.commands[0].sources,['back','moving','front']);q.commit();
q=p.plan(first,20,20);assert.deepEqual(q.commands,[]);q.commit();
let next=[first[0],src('moving',[4,4,8,8]),first[2]];
q=p.plan(next,20,20);assert.equal(q.dirtyPixels,23);
assert(q.commands.every(c=>c.sources[0]==='back'));
assert(q.commands.some(c=>c.sources.includes('front')));
q.commit();
q=p.plan([first[0],first[2],next[1]],20,20);assert.equal(q.dirtyPixels,4);
assert.deepEqual(q.commands[0].sources,['back','front','moving']);q.commit();
q=p.plan([first[0],first[2]],20,20);assert.equal(q.dirtyPixels,16);q.commit();
q=p.plan([first[0],{...first[2],visible:false}],20,20);assert.equal(q.dirtyPixels,16);q.commit();
q=p.plan([first[0],{...first[2],visible:false}],40,20);assert.equal(q.reason,'new-target');q.commit();
assert.throws(()=>p.plan([first[0],first[0]],20,20));
let stale=p.plan([],40,20);p.plan([],40,20).commit();assert.throws(()=>stale.commit());
p.invalidate();assert.equal(p.plan([],40,20).dirtyPixels,800);
const lost=p.plan([],40,20);p.invalidate();assert.throws(()=>lost.commit());
const committed=p.plan([],40,20);committed.commit();assert.throws(()=>committed.commit());
// Independent, exact small-raster oracle with arbitrary alpha. Clipping,
// overlap, movement, drawing-order edits, reveal, removal, and version-only
// changes compare retained redraw to a fresh whole-band composition.
const W=31,H=23,planner=createDamagePlanner({maxRegions:25,fullAreaRatio:.65});
let seed=0x5265616c;
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
const int=n=>Math.floor(random()*n);
function color(s,x,y){
 const k=Number(s.id.slice(1))*29+s.revision*23+x*17+y*11;
 return [(k*9)%256,(k*31)%256,(k*73)%256,(k%7)*30+40];
}
function draw(raster,s,rect){
 if(s.visible===false)return;
 const clip=intersect(pixelBounds(s.bounds,W,H)||[0,0,0,0],rect);if(!clip)return;
 for(let y=clip[1];y<clip[3];y++)for(let x=clip[0];x<clip[2];x++){
  const at=4*(y*W+x),c=color(s,x,y),alpha=c[3]/255;
  // Premultiplied RGBA integer oracle. A draw over a cleared dirty clip
  // must replay every current intersection in exactly the full order.
  for(let i=0;i<3;i++)raster[at+i]=Math.round(c[i]*alpha+raster[at+i]*(1-alpha));
  raster[at+3]=Math.round(c[3]+raster[at+3]*(1-alpha));
 }
}
const work=new Uint8Array(W*H*4);
let objects=Array.from({length:8},(_,i)=>{const x=int(W),y=int(H);return src('s'+i,[x,y,x+1+int(13),y+1+int(9)])});
let checks=0,dirty=0;
for(let frame=0;frame<2500;frame++){
 if(frame){
  const i=int(objects.length),o=objects[i];
  switch(int(6)){
   case 0: {const x=int(W+8)-4,y=int(H+8)-4;objects[i]={...o,bounds:[x,y,x+1+int(13),y+1+int(9)]};break;}
   case 1:objects[i]={...o,revision:o.revision+1};break;
   case 2:objects[i]={...o,visible:o.visible===false};break;
   case 3:{const j=int(objects.length);[objects[i],objects[j]]=[objects[j],objects[i]];break;}
   case 4:objects[i]={...o,transformKey:String(frame)};break;
   case 5:if(objects.length>4&&random()<.5)objects.splice(i,1);else{let x=int(W),y=int(H);objects.push(src('s'+(frame+8),[x,y,x+1+int(13),y+1+int(9)]));}break;
  }
 }
 const result=planner.plan(objects,W,H);
 for(let i=0;i<result.commands.length;i++)for(let j=i+1;j<result.commands.length;j++)
  assert.equal(intersect(result.commands[i].rect,result.commands[j].rect),null,'overlapping damage clips');
 for(const {rect,sources} of result.commands){
  for(let y=rect[1];y<rect[3];y++)work.fill(0,4*(y*W+rect[0]),4*(y*W+rect[2]));
  for(const id of sources)draw(work,objects.find(s=>s.id===id),rect);
 }
 const full=new Uint8Array(work.length);
 for(const item of objects)draw(full,item,[0,0,W,H]);
 assert.deepEqual(work,full,'full redraw mismatch at '+frame);
 result.commit();checks++;dirty+=result.dirtyPixels;
}
console.log(checks+' randomized retained/full RGBA frames exactly matched; mean damaged coverage '+(100*dirty/(checks*W*H)).toFixed(2)+'%.');
