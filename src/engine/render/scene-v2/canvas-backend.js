import {canvas2D} from '../canvas-context.js';

export const sceneOrder=(a,b)=>a.z-b.z||a.localZ-b.localZ||a.nestedZ-b.nestedZ||a.order-b.order;
const signature=r=>r.id+':'+r.revision+':'+r.geometryRevision;
function drawSource(ctx,r,ox=0,oy=0){
 const [x0,y0,x1,y1,x2,y2]=r.geometry;
 ctx.setTransform((x1-x0)/r.w,(y1-y0)/r.w,(x2-x0)/r.h,(y2-y0)/r.h,x0-ox,y0-oy);
 ctx.globalAlpha=r.alpha;
 const filter=r.grade?'saturate(.76) brightness(.97) contrast(.91)':'none';
 if(ctx.filter!==filter)ctx.filter=filter;
 ctx.drawImage(r.element,0,0);
}
function extent(records,width,height){
 const xs=records.flatMap(r=>r.geometry.filter((_,i)=>i%2===0)),ys=records.flatMap(r=>r.geometry.filter((_,i)=>i%2===1));
 const x=Math.max(0,Math.floor(Math.min(...xs))-1),y=Math.max(0,Math.floor(Math.min(...ys))-1);
 const w=Math.min(width,Math.ceil(Math.max(...xs))+1)-x,h=Math.min(height,Math.ceil(Math.max(...ys))+1)-y;
 return w>0&&h>0?{x,y,w,h}:null;
}
function orderedRuns(records,history){
 const runs=[];
 for(const r of records){
  const key=signature(r),previous=history.get(r.id),stable=previous?.key===key?previous.stable+1:0;
  history.set(r.id,{key,stable});
  // Build contiguous retained runs only. A changing source always
  // remains in its original position between immutable neighbours.
  const last=runs.at(-1);
  if(stable>=2&&last?.retained&&last.records.length<16){last.records.push(r);continue;}
  runs.push({retained:stable>=2,records:[r]});
 }
 return runs.map(r=>({...r,key:r.records.map(signature).join('|')}));
}
// The software fallback uses the same scene graph, geometry and display
// resolution. Retained runs are detached low-resolution caches, not
// additional browser layers. At most one small run is built per frame.
export function createCanvasSceneBackend(canvas,registry){
 const ctx=canvas2D(canvas);if(!ctx)return null;
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='low';
 const history=new Map(),caches=new Map();let cachedPixels=0;
 function release(key){
  const c=caches.get(key);if(!c)return;
  cachedPixels-=c.w*c.h;c.canvas.width=c.canvas.height=0;caches.delete(key);
 }
 function build(run,box){
  const cache=document.createElement('canvas');cache.width=box.w;cache.height=box.h;
  const g=canvas2D(cache);if(!g)return 0;
  for(const r of run.records)drawSource(g,r,box.x,box.y);
  caches.set(run.key,{...box,canvas:cache});cachedPixels+=box.w*box.h;
  return run.records.length;
 }
 return {
  kind:'canvas2d',prime:()=>true,progress:()=>({loaded:registry.count,total:registry.count}),
  cacheStats:()=>({runs:caches.size,pixels:cachedPixels}),
  render({cache=false}={}){
   ctx.resetTransform();ctx.globalAlpha=1;ctx.filter='none';ctx.clearRect(0,0,canvas.width,canvas.height);
   const records=registry.records.filter(r=>r.visible).sort(sceneOrder);
   let draws=0,cacheBuildDraws=0;
   if(!cache){for(const r of records){drawSource(ctx,r);draws++;}}
   else{
    const runs=orderedRuns(records,history);
    const keys=new Set(runs.filter(r=>r.retained&&r.records.length>1).map(r=>r.key));
    for(const key of caches.keys())if(!keys.has(key))release(key);
    const candidates=runs.filter(r=>keys.has(r.key)&&!caches.has(r.key)).map(r=>({r,box:extent(r.records,canvas.width,canvas.height)}))
     .filter(e=>e.box&&cachedPixels+e.box.w*e.box.h<=canvas.width*canvas.height*2)
     .sort((a,b)=>(b.r.records.length-1)/(b.box.w*b.box.h)-(a.r.records.length-1)/(a.box.w*a.box.h));
    if(candidates.length)cacheBuildDraws=build(candidates[0].r,candidates[0].box);
    for(const run of runs){
     const retained=caches.get(run.key);
     if(retained){
      ctx.resetTransform();ctx.globalAlpha=1;ctx.filter='none';ctx.drawImage(retained.canvas,retained.x,retained.y);draws++;
     }else for(const r of run.records){drawSource(ctx,r);draws++;}
    }
   }
   ctx.resetTransform();ctx.globalAlpha=1;ctx.filter='none';
   return {drawCalls:draws,uploads:0,cacheBuildDraws};
  },
  dispose(){for(const key of caches.keys())release(key);history.clear();}
 };
}
