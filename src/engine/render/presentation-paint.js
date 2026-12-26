import {canvas2D} from './canvas-context.js';
import {createFixedDamagePlanner} from './damage-plan.js';
import {createProjectedBandCache} from './projected-band-cache.js';
// All groups publish under the same controller. Same-box groups avoid
// redundant projection; world bands retain an unclipped scratch surface
// because clipping transformed draws changed browser raster sampling.
export function createBandTarget(plan,group,onContextLost,{projected=false}={}){
 const canvas=document.createElement('canvas');
 canvas.width=plan.width;canvas.height=plan.height;
 canvas.className=plan.kind==='same-box'?'realm-coherent-surface':'realm-world-band';
 canvas.dataset[plan.kind==='same-box'?'coherentBand':'worldBand']=group.ids.join(' ');
 canvas.setAttribute('aria-hidden','true');
 Object.assign(canvas.style,{position:'absolute',pointerEvents:'none',zIndex:String(plan.zMax)},plan.style);
 const ctx=canvas2D(canvas);if(!ctx)return null;
 let scratch=null,pen=null,planner=null,cache=null;
 if(plan.kind==='world'){
  planner=createFixedDamagePlanner(plan.draws.map(d=>({id:d.id,bounds:d.bounds,margin:2,transformKey:d.transformKey,revision:0})),plan.width,plan.height,{maxRegions:16,fullAreaRatio:.6});
  if(projected)cache=createProjectedBandCache(plan,onContextLost);
  if(!cache){
   scratch=document.createElement('canvas');scratch.width=plan.width;scratch.height=plan.height;
   pen=canvas2D(scratch);if(!pen)return null;
   scratch.addEventListener('contextlost',onContextLost);
  }
 }
 canvas.addEventListener('contextlost',onContextLost);
 plan.last.after(canvas);
 return {canvas,ctx,scratch,pen,planner,plan,cache};
}
export function discardBandTarget(a){
 a.canvas.remove();a.canvas.width=a.canvas.height=0;
 if(a.scratch)a.scratch.width=a.scratch.height=0;
 a.cache?.discard();
}
export function publishBand(target,revisions){
 const {plan,ctx,pen,planner,scratch,cache}=target;
 if(plan.kind==='same-box'){
  ctx.resetTransform();ctx.clearRect(0,0,plan.width,plan.height);
  for(const o of plan.sorted)ctx.drawImage(o.c,0,0);
  return {frames:1,sourceDraws:plan.sorted.length,damagePixels:plan.width*plan.height,fullFallbacks:0,replayDraws:0};
 }
 const result=planner.plan(revisions);
 if(cache){
  const delta=cache.publish(ctx,result,revisions);result.commit();
  return {...delta,frames:Number(result.commands.length>0),damagePixels:result.dirtyPixels,fullFallbacks:Number(result.reason==='budget-fallback')};
 }
 const wanted=new Set(result.neededSources);
 for(const {rect:[x0,y0,x1,y1]} of result.commands)pen.clearRect(x0,y0,x1-x0,y1-y0);
 let sourceDraws=0;
 for(const d of plan.draws){
  if(!wanted.has(d.id))continue;
  const [x0,y0,x1,y1]=d.bounds;pen.drawImage(d.o.c,x0,y0,x1-x0,y1-y0);sourceDraws++;
 }
 for(const {rect:[x0,y0,x1,y1]} of result.commands){
  const w=x1-x0,h=y1-y0;ctx.clearRect(x0,y0,w,h);
  ctx.drawImage(scratch,x0,y0,w,h,x0,y0,w,h);
 }
 result.commit();
 return {frames:Number(result.commands.length>0),sourceDraws,replayDraws:0,damagePixels:result.dirtyPixels,fullFallbacks:Number(result.reason==='budget-fallback')};
}
