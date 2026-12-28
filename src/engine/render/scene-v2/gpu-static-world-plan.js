import {gpuRecordBounds} from './gpu-static-runs.js';
const area=([l,t,r,b])=>(r-l)*(b-t);
const union=(a,b)=>a?[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])]:b.slice();
function intersection(a,b){
 const l=Math.max(a[0],b[0]),t=Math.max(a[1],b[1]),r=Math.min(a[2],b[2]),d=Math.min(a[3],b[3]);
 return r>l&&d>t?[l,t,r,d]:null;
}
export function snapshotGpuRecords(records,width,height,shadows,known){
 const list=[];
 for(const [order,r] of records.entries()){
  const bounds=gpuRecordBounds(r,width,height);
  if(!bounds)continue;
  const shadow=shadows.get(r.element)??null,c=r.coverage??[0,0,1,1];
  const shadowBounds=shadow?gpuRecordBounds({...r,coverage:[Math.max(c[0],(shadow.u-shadow.rx)/100),Math.max(c[1],(shadow.v-shadow.ry)/100),Math.min(c[2],(shadow.u+shadow.rx)/100),Math.min(c[3],(shadow.v+shadow.ry)/100)]},width,height):null;
  list.push({id:r.id,label:r.definition?.id??r.element?.dataset?.kitchenPart??r.id,order,bounds,known:known(r),compound:!!r.part,revision:r.revision,geometry:r.geometry.slice(),opacity:r.alpha,coverage:r.coverage??null,effects:r.effects??null,parentLocal:r.parentLocal??null,shadowBounds});
 }
 return {width,height,records:list};
}
function stableKey(r){return JSON.stringify([r.id,r.order,r.revision,r.geometry,r.opacity,r.coverage,r.effects,r.parentLocal]);}
export function analyzeGpuStaticWorld(snapshots){
 if(!snapshots.length)return null;
 const first=snapshots[0],records=first.records;
 if(snapshots.some(s=>s.width!==first.width||s.height!==first.height))throw Error('Mixed raster sample');
 let stable=new Set(records.map(r=>stableKey(r)));
 for(const s of snapshots.slice(1)){const keys=new Set(s.records.map(stableKey));stable=new Set([...stable].filter(k=>keys.has(k)));}
 const last=snapshots.at(-1).records;
 const observed=new Set(last.filter(r=>stable.has(stableKey(r))).map(r=>r.id));
 function scenario(useObserved){
  // Shadow is a separate draw immediately over its receiver. Keeping it
  // dynamic never invalidates an otherwise static body in this estimate.
  const nodes=[];
  for(const r of last){
   nodes.push({...r,fixed:observed.has(r.id)&&(r.known||useObserved)});
   if(r.shadowBounds){
    // Receiver-local ellipse bounding box, separate from the body.
    nodes.push({id:r.id+'#shadow',label:r.label+' shadow',order:r.order,bounds:r.shadowBounds,fixed:false});
   }
  }
  const staticNodes=nodes.filter(r=>r.fixed),dynamic=nodes.filter(r=>!r.fixed);
  const staticPixels=staticNodes.reduce((s,n)=>s+area(n.bounds),0),dynamicPixels=dynamic.reduce((s,n)=>s+area(n.bounds),0);
  const base=staticNodes.reduce((b,n)=>union(b,n.bounds),null),basePixels=base?area(base):0;
  const corrections=[];
  let correctionSamples=0;
  for(let i=0;i<nodes.length;i++){
   const n=nodes[i];if(n.fixed)continue;
   const above=[];let bounds=null;
   for(let j=i+1;j<nodes.length;j++){
    const r=nodes[j];if(!r.fixed)continue;
    const x=intersection(n.bounds,r.bounds);if(!x)continue;
    above.push(r.id);bounds=union(bounds,x);
   }
   if(bounds){const px=area(bounds);corrections.push({id:n.id,label:n.label,bounds,pixels:px,above});correctionSamples+=px;}
  }
  // Identical foreground dependencies can share their correction texture.
  const byKey=new Map();
  for(const c of corrections){const k=c.above.join('|');const p=byKey.get(k);byKey.set(k,union(p??null,c.bounds));}
  const sharedCorrectionPixels=[...byKey.values()].reduce((s,b)=>s+area(b),0);
  return {staticCount:staticNodes.length,dynamicCount:dynamic.length,staticPixels,dynamicPixels,basePixels,correctionSamples,sharedCorrectionPixels,correctedCount:corrections.length,correctedGroups:byKey.size,originalSamples:staticPixels+dynamicPixels,estimatedSamples:basePixels+dynamicPixels+correctionSamples,estimatedSavings:staticPixels-basePixels-correctionSamples,largestStatic:staticNodes.map(n=>({id:n.id,label:n.label,pixels:area(n.bounds)})).sort((a,b)=>b.pixels-a.pixels).slice(0,20),largestCorrections:corrections.sort((a,b)=>b.pixels-a.pixels).slice(0,20)};
 }
 return {samples:snapshots.length,visible:last.length,observedStable:observed.size,known:scenario(false),observed:scenario(true),stableIds:[...observed]};
}
