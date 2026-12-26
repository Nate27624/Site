import assert from 'node:assert/strict';
import {createSceneGeometry} from '../src/engine/scene/placement-data.js';
import {inside,segmentDistance} from '../src/engine/core/scene-space.js';
import {createContactQuery} from '../src/engine/scene/contact-query.js';
for(const hasKitchen of [true,false]){
 const {surfaces,baseFootprints:footprints,railPaths}=createSceneGeometry(hasKitchen);
 const rails=railPaths.map(({id,paths})=>({id,width:6,segments:paths.flatMap(p=>p.slice(1).map((b,j)=>[p[j],b]))}));
 for(const hidden of [new Set(),new Set(['kitchen','coffee-table','stair-rail-left','garden-vines'])]){
  const physical=id=>!hidden.has(id);
  const oldSurface=(x,y)=>surfaces.find(([,p])=>inside(x,y,p))?.[0]||null;
  const oldBlocked=(x,y)=>footprints.some(([id,p])=>physical(id)&&inside(x,y,p))||rails.some(r=>physical(r.id)&&r.segments.some(([a,b])=>segmentDistance(x,y,a,b)<=r.width));
  const oldReceiver=(x,y)=>oldBlocked(x,y)?null:oldSurface(x,y);
  const oldProjection=(x,y)=>{for(let dy=0;dy<=112;dy+=3){const id=oldReceiver(x,y+dy);if(id)return {x,y:y+dy,id,dist:dy};}return null;};
  let physicalReads=0;
  const query=createContactQuery({surfaces,footprints,rails,isPhysical:id=>{physicalReads++;return physical(id);}});
  for(let y=-6;y<=762;y+=13)for(let x=-8;x<=1352;x+=17){
   assert.equal(query.surface(x,y),oldSurface(x,y));
   assert.equal(query.blocked(x,y),oldBlocked(x,y));
   assert.equal(query.receiver(x,y),oldReceiver(x,y));
   assert.deepEqual(query.projection(x,y),oldProjection(x,y));
  }
  for(const [,p] of footprints)for(const [x,y] of p){
   assert.equal(query.blocked(x,y),oldBlocked(x,y));
  }
  assert.equal(physicalReads,footprints.length+rails.length,'no per-shadow-sample visibility reads');
 }
}
console.log('Contact snapshot matches authored floor, obstacle, rail and projection behavior, including hidden layers.');
