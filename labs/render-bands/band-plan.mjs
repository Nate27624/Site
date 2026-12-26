import {area,intersect} from './damage-plan.mjs';
const overlap=(a,b)=>a.barrier||b.barrier||!!intersect(a.bounds,b.bounds);
const envelope=(a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];

// A native draw is a fixed anchor in the canonical order. A strictly
// immutable source may cross an anchor only when its conservative visual
// bounds do not intersect it. Overlapping immutable sources also keep their
// relative order. This is a partial-order plan, not a z-index heuristic.
//
// An adapter must supply real painted bounds including all filters and
// transforms. Unknown/native blend groups are barriers. The plan does not
// establish browser CSS sampling equivalence.
export function planStaticBands(ordered,{maxUnionRatio=1.15}={}){
 const native=[],placed=[],slots=new Map(),ids=new Set();
 if(!Number.isFinite(maxUnionRatio)||maxUnionRatio<1)throw new TypeError('Invalid union ratio');
 for(const record of ordered){
  if(typeof record.id!=='string'||ids.has(record.id))throw new Error('Duplicate or invalid source ID');
  ids.add(record.id);
  if(!Array.isArray(record.bounds)||record.bounds.length!==4||!record.bounds.every(Number.isFinite)||
    record.bounds[0]>=record.bounds[2]||record.bounds[1]>=record.bounds[3])throw new Error('Invalid source bounds: '+record.id);
  if(!record.immutable||record.barrier){native.push(record);continue;}
  let slot=0;
  for(let i=0;i<native.length;i++)if(overlap(record,native[i]))slot=i+1;
  for(const a of placed)if(overlap(record,a.record))slot=Math.max(slot,a.slot);
  placed.push({record,slot});if(!slots.has(slot))slots.set(slot,[]);slots.get(slot).push(record);
 }
 const bands=[],commands=[];
 for(let slot=0;slot<=native.length;slot++){
  const members=slots.get(slot)||[],components=[];
  // Group overlapping sources first. Components can be rendered in either
  // order because they are disjoint; the original order inside each group
  // is stable. Do not create one giant mostly transparent backing.
  for(const record of members){
   const touching=components.filter(c=>c.records.some(a=>overlap(record,a)));
   const records=[...touching.flatMap(c=>c.records),record].sort((a,b)=>members.indexOf(a)-members.indexOf(b));
   const bounds=records.map(r=>r.bounds).reduce(envelope);
   for(const c of touching)components.splice(components.indexOf(c),1);
   components.push({records,bounds});
  }
  let changed=true;
  while(changed){
   changed=false;
   outer:for(let i=0;i<components.length;i++)for(let j=i+1;j<components.length;j++){
    const a=components[i],b=components[j],bounds=envelope(a.bounds,b.bounds);
    // Merging disconnected components is optional, bounded by their
    // combined existing backing area. It cannot create painter-order
    // problems because all same-slot components are disjoint in content.
    if(area(bounds)<=maxUnionRatio*(area(a.bounds)+area(b.bounds))){
     components[i]={bounds,records:[...a.records,...b.records].sort((x,y)=>members.indexOf(x)-members.indexOf(y))};
     components.splice(j,1);changed=true;break outer;
    }
   }
  }
  for(const component of components){
   const band={slot,bounds:component.bounds,ids:component.records.map(r=>r.id)};
   bands.push(band);commands.push({kind:'band',...band});
  }
  if(slot<native.length)commands.push({kind:'native',id:native[slot].id});
 }
 return {commands,bands,immutableCount:placed.length,nativeCount:native.length,
  surfacesBefore:ordered.length,surfacesAfter:native.length+bands.length,
  bandPixels:bands.reduce((n,b)=>n+area(b.bounds),0)};
}
