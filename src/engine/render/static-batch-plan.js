// Input is in original back-to-front stacking order, including nonmembers.
// Moving a later static visual to the first member's position is equivalent
// only when every crossed nonmember is disjoint from that visual.
export function overlaps(a,b) {
 return !a||!b||a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
}
export function rectangularUnion(rects) {
 return {
  left:Math.min(...rects.map(r=>r.left)),top:Math.min(...rects.map(r=>r.top)),
  right:Math.max(...rects.map(r=>r.right)),bottom:Math.max(...rects.map(r=>r.bottom))
 };
}
const area=r=>(r.right-r.left)*(r.bottom-r.top);
export function planStaticBatches(layers,{expanded=false,areaRatio=1.5}={}) {
 const used=new Set(),groups=[];
 for(let i=0;i<layers.length;i++){
  const first=layers[i];
  if(!first.eligible||!first.rect||used.has(first))continue;
  const group=[first];
  for(let j=i+1;j<layers.length;j++){
   const next=layers[j];
   if(!next.eligible||!next.rect||used.has(next)){
    if(!expanded)break;
    continue;
   }
   if(layers.slice(i+1,j).some(layer=>!group.includes(layer)&&overlaps(layer.rect,next.rect))){
    if(!expanded)break;
    continue;
   }
   const rects=[...group,next].map(layer=>layer.rect);
   if(area(rectangularUnion(rects))>areaRatio*rects.reduce((n,r)=>n+area(r),0)){
    if(!expanded)break;
    continue;
   }
   group.push(next);
  }
  if(group.length>1){groups.push(group);group.forEach(l=>used.add(l));}
 }
 return groups;
}
