// Reuse old/new local pixel footprints for small moving effects. Preserve
// separated regions on a wrap instead of transferring empty space between
// the two positions. A large time jump conservatively uses the full source.
const overlaps=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
function union(a,b){const l=Math.min(a[0],b[0]),t=Math.min(a[1],b[1]);return [l,t,Math.max(a[0]+a[2],b[0]+b[2])-l,Math.max(a[1]+a[3],b[1]+b[3])-t];}
export function createMovingDirtyRegions(boundsAt,maxRegions=8){
 let prior=null;
 return (...args)=>{
  const next=boundsAt(...args),previous=prior;prior=next;
  if(!previous||previous.length!==next.length)return null;
  const regions=next.flatMap((r,i)=>overlaps(r,previous[i])?[union(r,previous[i])]:[previous[i],r]);
  return regions.length<=maxRegions?regions:null;
 };
}
