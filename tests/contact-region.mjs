import assert from 'node:assert/strict';
import {createSceneGeometry} from '../src/engine/scene/placement-data.js';
import {createContactModel,contactPlacementRegion} from '../src/engine/scene/contact-query.js';
import {trailSamples} from '../src/player/effects/trails.js';

for(const hasKitchen of [true,false]){
 const {surfaces,baseFootprints:footprints,railPaths}=createSceneGeometry(hasKitchen);
 const rails=railPaths.map(({id,paths})=>({id,width:6,segments:paths.flatMap(p=>p.slice(1).map((b,j)=>[p[j],b]))}));
 const model=createContactModel({surfaces,footprints,rails});
 const total=footprints.length+rails.length;
 for(const hidden of [new Set(),new Set(['kitchen','sofa','coffee-table','stair-rail-left','garden-vines'])]){
  const physical=id=>!hidden.has(id);
  const all=model.snapshot(physical);
  let reads=0,placements=0,trailChecks=0;
  for(let y=-5;y<770;y+=23)for(let x=-7;x<1360;x+=31){
   const from={id:'floor',x:x+50*Math.sin(y),y:y+48*Math.cos(x)};
   const region=contactPlacementRegion(x,y,from);
   const scoped=model.snapshot(id=>{reads++;return physical(id);},region);placements++;
   assert.equal(scoped.surface(x,y),all.surface(x,y));
   assert.equal(scoped.blocked(x,y),all.blocked(x,y));
   assert.equal(scoped.receiver(x,y),all.receiver(x,y));
   assert.deepEqual(scoped.projection(x,y),all.projection(x,y));
   for(const q of trailSamples(from,{x,y,id:'floor'},4,1,48).points){
    assert.equal(scoped.receiver(q.x,q.y),all.receiver(q.x,q.y));trailChecks++;
   }
  }
  assert.ok(reads<placements*total*.5,({reads,placements,total}));
  console.log({hasKitchen,hidden:hidden.size,placements,trailChecks,physicalReads:reads,unscopedReads:placements*total});
  // Unexpected queries outside a region retain the full geometry semantics.
  const scoped=model.snapshot(physical,contactPlacementRegion(120,120));
  for(let y=200;y<740;y+=37)for(let x=120;x<1280;x+=43)assert.equal(scoped.blocked(x,y),all.blocked(x,y));
 }
}
assert.equal(contactPlacementRegion(undefined,undefined),null);
assert.ok(contactPlacementRegion(100,100,{id:'floor',x:400,y:400})[2]<101);
console.log('Scoped contact snapshots preserve wheel, projection, trail samples and full-query fallback.');
