// Backend-neutral retained scene state. Writers publish texture or geometry
// changes independently; the renderer does not need to rediscover/sort the
// world or inspect the DOM on every frame. The legacy DOM adapter may still
// supply records during the migration to direct room registrations.
export const sceneOrder=(a,b)=>a.z-b.z||a.localZ-b.localZ||a.nestedZ-b.nestedZ||a.order-b.order||(a.partOrder??0)-(b.partOrder??0);
export function createRetainedScene(){
 const records=new Set(),textures=new Map(),geometry=new Set();
 let orderVersion=0,orderedVersion=-1,ordered=[];
 function add(r){if(records.has(r))return;records.add(r);textures.set(r,null);geometry.add(r);orderVersion++;}
 function remove(r){if(!records.delete(r))return;textures.delete(r);geometry.delete(r);orderVersion++;}
 function textureChanged(r,dirty=null){
  if(!records.has(r))return;
  const next=normalizeDirtyRegions(dirty,r.w,r.h),previous=textures.get(r);
  textures.set(r,textures.has(r)?combineDirtyRegions(previous,next):next);
 }
 function geometryChanged(r,{order=false,visible=false}={}){if(!records.has(r))return;geometry.add(r);if(order)orderVersion++;if(visible)textures.set(r,null);}
 function drain(set){const result=[...set];set.clear();return result;}
 return {add,remove,textureChanged,geometryChanged,takeTextures:()=>{const result=[...textures].map(([record,rect])=>({record,rect}));textures.clear();return result;},takeGeometry:()=>drain(geometry),
  get ordered(){if(orderedVersion!==orderVersion){ordered=[...records].sort(sceneOrder);orderedVersion=orderVersion;}return ordered;},
  get orderVersion(){return orderVersion;},get size(){return records.size;}};
}

// Null means full source, conservatively dominating any partial write.
export function normalizeDirtyRect(rect,width,height){
 if(!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isFinite)||rect[2]<=0||rect[3]<=0||!Number.isFinite(width)||!Number.isFinite(height))return null;
 const x=Math.floor(rect[0]),y=Math.floor(rect[1]),r=Math.ceil(rect[0]+rect[2]),b=Math.ceil(rect[1]+rect[3]);
 if(x<0||y<0||r>width||b>height||r<=x||b<=y)return null;
 return [x,y,r-x,b-y];
}
export function unionDirtyRects(a,b){
 if(!a||!b)return null;const x=Math.min(a[0],b[0]),y=Math.min(a[1],b[1]);
 return [x,y,Math.max(a[0]+a[2],b[0]+b[2])-x,Math.max(a[1]+a[3],b[1]+b[3])-y];
}

// Disconnected painted regions need not pay for the transparent space
// between them. Keep legacy single-rectangle publications unchanged;
// explicitly supplied lists preserve disjoint subrectangles. Full writes
// always dominate and an unbounded list conservatively collapses.
const regionList=value=>Array.isArray(value?.[0]);
export function normalizeDirtyRegions(value,width,height){
 if(!regionList(value))return normalizeDirtyRect(value,width,height);
 if(!value.length||value.length>8)return null;
 const regions=value.map(rect=>normalizeDirtyRect(rect,width,height));
 return regions.some(rect=>!rect)?null:mergeRegions(regions);
}
function overlap(a,b){return a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];}
function mergeRegions(regions){
 const merged=[];
 for(const rectangle of regions){
  let rect=rectangle.slice(),i=0;
  while(i<merged.length){if(overlap(rect,merged[i])){rect=unionDirtyRects(rect,merged.splice(i,1)[0]);i=0;}else i++;}
  merged.push(rect);
 }
 if(merged.length>8)return merged.reduce(unionDirtyRects);
 return merged.length===1?merged[0]:merged;
}
export function combineDirtyRegions(a,b){
 if(!a||!b)return null;
 if(!regionList(a)&&!regionList(b))return unionDirtyRects(a,b);
 return mergeRegions([...(regionList(a)?a:[a]),...(regionList(b)?b:[b])]);
}
