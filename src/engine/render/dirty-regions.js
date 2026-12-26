export function intersectRect(a,b){
 const x=Math.max(a.x,b.x),y=Math.max(a.y,b.y),r=Math.min(a.x+a.w,b.x+b.w),bottom=Math.min(a.y+a.h,b.y+b.h);
 return r>x&&bottom>y?{x,y,w:r-x,h:bottom-y}:null;
}
export function unionRect(a,b){
 if(!a)return {...b};
 const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y);
 return {x,y,w:Math.max(a.x+a.w,b.x+b.w)-x,h:Math.max(a.y+a.h,b.y+b.h)-y};
}
const area=r=>r.w*r.h;
// Preserve the union but avoid expanding two distant moving sprites into a
// large transparent rectangle. Bound the number of separate clips.
export function addDirtyRegion(previous,next,{maxRegions=6,areaRatio=1.15}={}){
 const regions=previous?previous.slice():[];let merged={...next};
 // Repeat after each merge: a larger rectangle can meet an earlier region.
 for(let i=0;i<regions.length;){
  const other=regions[i],box=unionRect(other,merged);
  if(intersectRect(other,merged)||area(box)<=areaRatio*(area(other)+area(merged))){
   merged=box;regions.splice(i,1);i=0;
  }else i++;
 }
 regions.push(merged);
 if(regions.length>maxRegions)return [regions.reduce(unionRect,null)];
 return regions;
}
