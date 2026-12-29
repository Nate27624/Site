import assert from 'node:assert/strict';
import {createWorldPond} from '../labs/world/pond-simulation.js';
import {pondRoute} from '../src/rooms/pond/koi-motion.js';
import {waterVertices,pondFeedVertices,pondPointInPolygon} from '../src/rooms/pond/pond-art.js';
import {readFileSync} from 'node:fs';
const box=[61,65,441,112];
const path=process.env.WORLD_POND_MASK;
const mask=path?readFileSync(path):new Uint8Array(441*112).fill(1);
const sim=createWorldPond(mask,box);
assert(pondPointInPolygon(waterVertices,348,721));
assert(pondPointInPolygon(pondFeedVertices,348,721));
assert(!sim.canFeed(0,0));
assert(!sim.feed(0,0,0));
assert.deepEqual(sim.update(0).map(({x,y,angle})=>({x,y,angle})),[pondRoute(0,0),pondRoute(0,1)]);
let point;
for(let y=700;y<=735&&!point;y++)for(let x=300;x<=400;x++){
 if(sim.canFeed(x,y)&&pondPointInPolygon(pondFeedVertices,x,y)){point=[x,y];break;}
}
assert(point);
assert(sim.feed(...point,0));
assert.equal(sim.snapshot(0).pellets.length,5);
let last=sim.snapshot(0),linger=0,ate=0,maxStep=0;
for(let n=1;n<=1800;n++){
 const t=n/60;sim.update(t);const s=sim.snapshot(t);
 for(let i=0;i<2;i++){
  const a=last.fish[i],b=s.fish[i];
  const step=Math.hypot(b.x-a.x,(b.y-a.y)/.56);
  maxStep=Math.max(maxStep,step);
  assert(step<1.5,'fish snapped or moved too quickly');
  assert(pondPointInPolygon(waterVertices,b.x,b.y),'fish left water');
  if(a.mode==='linger'&&b.mode==='linger'){
   assert.equal(step,0);linger++;
  }
 }
 for(let i=0;i<2;i++)if(s.bites[i]>last.bites[i])ate++;
 last=s;
}
assert(ate>0&&linger>0,{ate,linger,point,last});
assert.equal(last.pellets.length,0);
const quiet=createWorldPond(mask,box);
assert(quiet.feed(...point,0,{still:true}));
assert.deepEqual(quiet.snapshot(0).bites,[3,2]);
assert.equal(quiet.snapshot(0).quiet.length,2);
const still0=quiet.update(0,{still:true});assert.deepEqual(quiet.update(1.5,{still:true}),still0);assert.equal(quiet.snapshot(1.5).quiet.length,0);
console.log('Pond simulation: real routes, bounded movement, feeding, linger, quiet result passed',{ate,linger,maxStep,point,sourceMask:!!path});
