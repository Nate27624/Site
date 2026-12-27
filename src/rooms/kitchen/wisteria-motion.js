import {createMovingDirtyRegions} from '../../engine/render/dirty-motion-regions.js';
const {sin,PI}=Math;
// Same drifting ellipse, opacity, and phase used by the native kitchen
// painter. Only the texture transfer footprint is made more precise.
export function wisteriaPetalPose(i,t,x,y){
 const f=(t*.083+i*.263+x*.013)%1;
 return {x:x+sin(f*8+i)*13+f*20,y:y-18+f*142,angle:t+i,alpha:.85*sin(f*PI),color:i%2?'#ffc8e9':'#c88bed'};
}
export function createWisteriaDirtyRegions(x,y){
 const left=x-51,top=y-28,w=105,h=155;
 const dirty=createMovingDirtyRegions(time=>Array.from({length:4},(_,i)=>{
  const p=wisteriaPetalPose(i,time,x,y),u=p.x-left,v=p.y-top;
  // Rotated ellipse radius is at most three pixels plus a two-pixel
  // antialiasing guard. The canvas itself clips at the fall's bottom.
  const l=Math.max(0,Math.floor(u-5)),t=Math.max(0,Math.floor(v-5)),r=Math.min(w,Math.ceil(u+5)),b=Math.min(h,Math.ceil(v+5));
  return [l,t,r-l,b-t];
 }));
 return (scale,time)=>dirty(time)?.map(rect=>rect.map(v=>v*scale))??null;
}
