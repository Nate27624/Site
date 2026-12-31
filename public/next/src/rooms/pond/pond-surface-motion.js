// Exact authored moving surface geometry, independent of its painter.
const {sin,PI}=Math;
export function forEachPondGlint(t,emit){
 for(let j=0;j<76;j++){
  const x=94+j*73%423+sin(j+t)*3,y=675+j*37%101;
  emit(x,y,x+3+j%6,y-.65,.15+.135*sin(j+t*1.65));
 }
}
const ringCenters=[[227,708],[283,720],[442,691],[354,747],[172,684],[489,730]];
export function forEachPondRing(t,emit){
 for(const [x,y] of ringCenters){
  const f=(t*.18+x*.3)%1;
  emit(x,y,12+f*22,4+f*9,.43*sin(f*PI));
 }
}

// Shared actual pellet trajectory for the painter and a conservative
// flight upload footprint. Food and feeding state remain room-owned.
export function pondPelletPose(p,t,flying){
 if(flying!==(t<p.land)||t<p.start)return null;
 const q=Math.max(0,Math.min(1,(t-p.start)/(p.land-p.start))),s=1-q;
 const x=p.x+(p.sx-p.x)*s,y=p.y+(p.sy-p.y)*s-15*4*q*s+(flying?0:sin(t*4+p.x)*.6);
 return {x,y,q};
}
function union(a,b){
 if(!a)return b;if(!b)return a;
 const l=Math.min(a[0],b[0]),t=Math.min(a[1],b[1]);
 return [l,t,Math.max(a[0]+a[2],b[0]+b[2])-l,Math.max(a[1]+a[3],b[1]+b[3])-t];
}
// The flight layer is the original 560 x 340 art-space canvas. Include
// both the old and new strokes/ellipses, even across a hidden interval;
// clipping and anti-aliasing get a generous source-pixel guard.
export function pondFlightBounds(pellets,t,width=560,height=340){
 let bounds=null;
 for(const p of pellets){
  const pose=pondPelletPose(p,t,true);if(!pose)continue;
  const x=pose.x-15,y=pose.y-605,r=p.size+3;
  const l=Math.max(0,Math.floor(x-r)),top=Math.max(0,Math.floor(y-r));
  const right=Math.min(width,Math.ceil(x+r)),bottom=Math.min(height,Math.ceil(y+r));
  if(right>l&&bottom>top)bounds=union(bounds,[l,top,right-l,bottom-top]);
 }
 return bounds;
}
export function createPondFlightDirtyBounds(){
 let prior=null;
 return (pellets,t,width,height)=>{
  const next=pondFlightBounds(pellets,t,width,height),dirty=union(prior,next);
  prior=next;return dirty;
 };
}
