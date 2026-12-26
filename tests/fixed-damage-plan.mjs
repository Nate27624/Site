import assert from 'node:assert/strict';
import {createDamagePlanner,createFixedDamagePlanner} from '../src/engine/render/damage-plan.js';
let seed=77;
const rand=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n);
let checked=0;
for(let trial=0;trial<40;trial++){
 const records=Array.from({length:9},(_,i)=>{
  const x=rand(90)-10,y=rand(70)-10;
  return {id:String(i),bounds:[x,y,x+10+rand(30),y+10+rand(25)],margin:2,revision:0,transformKey:'fixed'};
 });
 const m=new Map(records.map(r=>[r.id,r.revision]));
 const general=createDamagePlanner({maxRegions:16,fullAreaRatio:.6});
 const fixed=createFixedDamagePlanner(records,105,85,{maxRegions:16,fullAreaRatio:.6});
 for(let f=0;f<128;f++){
  for(let n=rand(4);n>0;n--){const r=records[rand(records.length)];r.revision++;m.set(r.id,r.revision);}
  if(f===64){general.invalidate();fixed.invalidate();}
  const a=general.plan(records,105,85),b=fixed.plan(m);
  assert.deepEqual(b.commands,a.commands);assert.equal(b.dirtyPixels,a.dirtyPixels);assert.equal(b.reason,a.reason);
  assert.deepEqual(b.neededSources,[...new Set(a.commands.flatMap(c=>c.sources))]);
  a.commit();b.commit();checked++;
 }
 assert(fixed.stats().cachedPlans<130);
}
console.log(checked+' fixed dirty plans exactly matched general reference.');
