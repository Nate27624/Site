import {paintRadialHalo,createHaloMotion} from '../../engine/render/radial-light.js';
export const paintKitchenGlow=paintRadialHalo;
// Original flicker clock, shared by native and retained lights.
export const kitchenLightStrength=(time,x)=>.225+.018*Math.sin((time+x)*.86)+.008*Math.sin((time+x)*1.79);
export function createKitchenLightMotion(visual,x,y,r){
 return createHaloMotion(visual,[x-r,y-r,r*2,r*2],[
  {id:'warm-halo',x,y,r,color:'#ff8a24',alpha:light=>light},
  {id:'gold-core',x,y,r:r*.33,color:'#fff49e',alpha:light=>light+.075}
 ],t=>kitchenLightStrength(t,x));
}
