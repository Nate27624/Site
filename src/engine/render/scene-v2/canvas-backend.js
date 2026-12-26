import {canvas2D} from '../canvas-context.js';

export const sceneOrder=(a,b)=>a.z-b.z||a.order-b.order;
// The software fallback uses the identical source graph, geometry and
// internal resolution. No independent OS-specific scene representation.
export function createCanvasSceneBackend(canvas,registry){
 const ctx=canvas2D(canvas);if(!ctx)return null;
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='low';
 return {
  kind:'canvas2d',prime:()=>true,progress:()=>({loaded:registry.count,total:registry.count}),
  render(){
   ctx.resetTransform();ctx.globalAlpha=1;ctx.clearRect(0,0,canvas.width,canvas.height);
   let draws=0;
   for(const r of registry.records.filter(r=>r.visible).sort(sceneOrder)){
    const [x0,y0,x1,y1,x2,y2]=r.geometry;
    ctx.setTransform((x1-x0)/r.w,(y1-y0)/r.w,(x2-x0)/r.h,(y2-y0)/r.h,x0,y0);
    ctx.globalAlpha=r.alpha;ctx.drawImage(r.element,0,0);draws++;
   }
   ctx.resetTransform();ctx.globalAlpha=1;
   return {drawCalls:draws,uploads:0};
  },
  dispose(){}
 };
}
