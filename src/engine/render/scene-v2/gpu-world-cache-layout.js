import {packAtlas} from './atlas-pack.js';
import {gpuRecordBounds} from './gpu-static-runs.js';
const union=(a,b)=>a?[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])]:b.slice();
const intersection=(a,b)=>{const l=Math.max(a[0],b[0]),t=Math.max(a[1],b[1]),r=Math.min(a[2],b[2]),d=Math.min(a[3],b[3]);return r>l&&d>t?[l,t,r,d]:null;};
const area=b=>b?(b[2]-b[0])*(b[3]-b[1]):0;
// The authored receiver list matches player/depth/shadows.js layout bases,
// excluding rocket/pond, which never own object-shadow gradients.
export const gpuPotentialShadowReceivers=new Set(['layered-kitchen','layered-sofa','layered-rug','layered-coffee-table','layered-workstation','layered-desk-monitors','layered-desk-chair','layered-potted-plant','layered-blossom-tree','layered-stair-rail-left','layered-stair-rail-right','layered-terrace-fence']);
export function planGpuWorldCache(records,proposal,{maxEdge=4096,maxArea=8*1024*1024,minSavings=.12,shadows=null,diagnostic=null}={}){
 const {width,height,fixed,envelopes,ids}=proposal;
 if(records.length!==ids.length||records.some((r,i)=>r.id!==ids[i]))return null;
 const rows=records.map(r=>({r,bounds:gpuRecordBounds(r,width,height),fixed:fixed.has(r.id)}));
 const statics=rows.filter(x=>x.fixed),base=statics.reduce((a,r)=>r.bounds?union(a,r.bounds):a,null);
 if(!base||statics.some(r=>!r.bounds))return null;
 const correctionGroups=new Map(),corrections=new Map();
 let correctionWork=0;
 for(let i=0;i<rows.length;i++){
  const n=rows[i];
  // Dynamic geometry is bounded by a generous observed envelope.
  // A static receiver's moving shadow is a separate draw at the same
  // painter position; precompute its entire possible receiver footprint.
  const envelope=n.fixed?(gpuPotentialShadowReceivers.has(n.r.element?.id)?n.bounds:null):envelopes.get(n.r.id);
  if(!envelope)continue;
  const above=[];let bounds=null;
  for(let j=i+1;j<rows.length;j++){
   const f=rows[j];if(!f.fixed||!f.bounds)continue;
   const x=intersection(envelope,f.bounds);if(!x)continue;
   above.push(f.r);bounds=union(bounds,x);
  }
  if(!bounds)continue;
  const key=above.map(r=>r.id).join('|');
  let group=correctionGroups.get(key);
  if(group)group.bounds=union(group.bounds,bounds);
  else{group={id:'correction-'+correctionGroups.size,bounds,records:above};correctionGroups.set(key,group);}
  corrections.set(n.r.id,{group,envelope,exactCorrection:bounds});

  // Atlas storage is the future envelope. Sampling cost, however, is
  // paid only by currently rasterized fragments, not by invisible layers
  // or every pixel that might be occupied in some future animation pose.
  // The shader clips sampling to each record’s own exact correction rect.

 }
 const jobs=[{id:'base',bounds:base,records:statics.map(x=>x.r)},...correctionGroups.values()];
 for(const {r,bounds,fixed} of rows){
  const correction=corrections.get(r.id);if(!correction||!bounds)continue;
  const samples=area(intersection(bounds,correction.exactCorrection));
  if(!fixed)correctionWork+=samples;
  // Without live shadow information this remains a conservative estimate.
  if(shadows?shadows.has(r.element):fixed&&gpuPotentialShadowReceivers.has(r.element?.id))correctionWork+=samples;
 }
 const book=packAtlas(jobs.map(j=>({id:j.id,width:j.bounds[2]-j.bounds[0],height:j.bounds[3]-j.bounds[1]})),{maxWidth:maxEdge,maxHeight:maxEdge,maxArea});
 const staticPixels=statics.reduce((s,r)=>s+area(r.bounds),0),dynamicPixels=rows.filter(r=>!r.fixed).reduce((s,r)=>s+area(r.bounds),0);
 const saved=staticPixels-area(base)-correctionWork;
 if(diagnostic)Object.assign(diagnostic,{staticMembers:statics.length,jobs:jobs.length,basePixels:area(base),requestedPixels:jobs.reduce((n,j)=>n+area(j.bounds),0),packedPixels:book?.area??0,staticPixels,dynamicPixels,correctionWork,saved,reason:!book?'atlas-capacity':saved<(staticPixels+dynamicPixels)*minSavings?'sample-cost':'accepted'});
 if(!book||saved<(staticPixels+dynamicPixels)*minSavings)return null;
 return {proposal,base,book,jobs,corrections,staticPixels,dynamicPixels,correctionWork,saved,staticMembers:statics.length};
}
