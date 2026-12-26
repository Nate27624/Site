import {inside,segmentDistance} from '../core/scene-space.js';

function bounds(points){
 let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
 for(const [x,y] of points){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
 return [l,t,r,b];
}
function inBounds(x,y,[l,t,r,b],pad=0){
 return x>=l-pad&&x<=r+pad&&y>=t-pad&&y<=b+pad;
}
function intersects([l,t,r,b],[ql,qt,qr,qb],pad=0){
 return l-pad<=qr&&r+pad>=ql&&t-pad<=qb&&b+pad>=qt;
}

// A placement can test its wheel, project a shadow up to 112 scene
// pixels downward, and sample the straight exhaust segment from the
// prior wheel (at most 180 scene pixels). Bound all three operations.
export function contactPlacementRegion(x,y,from=null){
 if(!Number.isFinite(x)||!Number.isFinite(y))return null;
 const prior=from?.id&&Number.isFinite(from.x)&&Number.isFinite(from.y)&&
  Math.abs(from.x-x)<=180&&Math.abs(from.y-y)<=180?from:null;
 // A small guard includes floating-point interpolation endpoints.
 const pad=1e-7;
 return [Math.min(x,prior?.x??x)-pad,Math.min(y,prior?.y??y)-pad,
  Math.max(x,prior?.x??x)+pad,Math.max(y+112,prior?.y??y)+pad];
}

// Capture visibility and edited contact geometry once per pointer placement.
// Projection and exhaust samples all use this same synchronous snapshot.
// No cached DOM state survives a move, resize, editor update or visibility change.
export function createContactModel({surfaces,footprints,rails}){
 const floor=surfaces.map(([id,polygon])=>({id,polygon,box:bounds(polygon)}));
 const allSolids=footprints.map(([id,polygon])=>({id,polygon,box:bounds(polygon)}));
 const allFences=rails.map(r=>({...r,box:bounds(r.segments.flat())}));
 function snapshot(isPhysical,region=null){
 const solids=allSolids.filter(({id,box})=>(!region||intersects(box,region))&&isPhysical(id));
 const fences=allFences.filter(({id,box,width})=>(!region||intersects(box,region,width))&&isPhysical(id));
 let outside=null;
 function surface(x,y){
  for(const {id,polygon,box} of floor)if(inBounds(x,y,box)&&inside(x,y,polygon))return id;
  return null;
 }
 function blocked(x,y){
  // The scoped snapshot is an optimization, not a geometry rule.
  // A caller querying beyond its placement region gets a full snapshot.
  if(region&&!inBounds(x,y,region))return (outside??=snapshot(isPhysical)).blocked(x,y);
  for(const {polygon,box} of solids)if(inBounds(x,y,box)&&inside(x,y,polygon))return true;
  for(const {box,width,segments} of fences){
   if(!inBounds(x,y,box,width))continue;
   for(const [a,b] of segments)if(segmentDistance(x,y,a,b)<=width)return true;
  }
  return false;
 }
 function receiver(x,y){
  const id=surface(x,y);
  return id&&!blocked(x,y)?id:null;
 }
 function projection(x,y){
  for(let dy=0;dy<=112;dy+=3){
   const id=receiver(x,y+dy);
   if(id)return {x,y:y+dy,id,dist:dy};
  }
  return null;
 }
 return {surface,blocked,receiver,projection};
 }
 return {snapshot};
}
export function createContactQuery({isPhysical,...geometry}){
 return createContactModel(geometry).snapshot(isPhysical);
}
