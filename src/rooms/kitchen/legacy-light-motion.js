import {canvas2D} from '../../engine/render/canvas-context.js';

// Same original two radial gradients and shared flicker clock. The GPU
// needs only opacity changes, not a fresh radial-gradient raster every tick.
export const kitchenLightStrength=(time,x)=>.225+.018*Math.sin((time+x)*.86)+.008*Math.sin((time+x)*1.79);
export function paintKitchenGlow(g,x,y,r,color,strength){
 const grad=g.createRadialGradient(x,y,0,x,y,r);
 grad.addColorStop(0,color);grad.addColorStop(1,color+'00');
 g.save();g.globalAlpha*=strength;g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);g.restore();
}
export function createKitchenLightMotion({density},x,y,r){
 let parts;
 function makePart(id,radius,color,alpha){
  // Crop only transparent margins in native source-pixel coordinates.
  // A fractional inner radius is intentionally rendered at the exact old
  // center and scale, with a one-pixel transparent safety border.
  const width=2*r*density,lo=Math.max(0,Math.floor((r-radius)*density)-1),hi=Math.min(width,Math.ceil((r+radius)*density)+1);
  const source=document.createElement('canvas');source.width=source.height=hi-lo;
  const g=canvas2D(source);g.setTransform(density,0,0,density,-(x-r)*density-lo,-(y-r)*density-lo);
  paintKitchenGlow(g,x,y,radius,color,1);
  const a=lo/width,b=hi/width;return {id,source,alpha,quad:()=>[a,a,b,a,a,b,b,b]};
 }
 return {parts:()=>parts??=[makePart('warm-halo',r,'#ff8a24',light=>light),makePart('gold-core',r*.33,'#fff49e',light=>light+.075)],frame:t=>kitchenLightStrength(t,x)};
}
