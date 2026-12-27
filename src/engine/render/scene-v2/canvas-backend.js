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
// New sources can join after two unchanged publications. Once a source
// changes, keep drawing it directly until it has stayed quiet for about
// four seconds at 15 Hz. This keeps intermittent animations from repeatedly
// splitting and rejoining the retained draws on either side.
const quietPublications=60;
function orderedRuns(records,history){
 const runs=[];
 for(const r of records){
  const key=signature(r),previous=history.get(r.id);
  const remaining=!previous?2:previous.key!==key?quietPublications:Math.max(0,previous.remaining-1);
  const retained=remaining===0;
  history.set(r.id,{key,remaining});
  // Build contiguous retained runs only. A changing source always
  // remains in its original position between immutable neighbours.
  const last=runs.at(-1);
  if(retained&&last?.retained&&last.records.length<16){last.records.push(r);continue;}
  runs.push({retained,records:[r]});
 }
 return runs.map(r=>({...r,key:r.records.map(signature).join('|')}));
}
// The software fallback uses the same scene graph, geometry and display
// resolution. Retained runs are detached low-resolution caches, not
// additional browser layers. The normal path builds one run per frame.
// A localized reaction can build up to four runs in its small bounds,
// preserving the same overall cache budget.
export function createCanvasSceneBackend(canvas,registry){
 const ctx=canvas2D(canvas);if(!ctx)return null;
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='low';
 const history=new Map(),caches=new Map();let cachedPixels=0;
 // During a held interaction the same few sources often repaint for
 // dozens of frames. Reuse a single ordered replay list only while the
 // visible set and geometry are unchanged. A revision outside the current
 // source set replaces the whole replay plan. Returning to normal rendering
 // releases its entries via the existing cache-key sweep.
 let replay=null,lastDamage=null;
 const boundsCache=new WeakMap();
 function sourceBounds(r){
  let item=boundsCache.get(r);
  if(!item||item.geometry!==r.geometryRevision){
   item={geometry:r.geometryRevision,box:extent([r],canvas.width,canvas.height)};
   boundsCache.set(r,item);
  }
  return item.box;
 }
 const overlaps=(a,b)=>a&&b&&a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
 function damage(records,enabled){
  const previous=lastDamage;lastDamage=records.map(r=>({r,geometry:r.geometryRevision,revision:r.revision}));
  if(!enabled||!previous||previous.length!==records.length)return null;
  const boxes=[];let area=0;
  for(let i=0;i<records.length;i++){
   const old=previous[i],r=records[i];
   // Visibility, geometry, opacity and z-order changes require full
   // reconstruction; unchanged geometry can reuse all untouched pixels.
   if(old.r!==r||old.geometry!==r.geometryRevision)return null;
   if(old.revision===r.revision)continue;
   const box=sourceBounds(r);if(!box)continue;
   boxes.push(box);area+=box.w*box.h;
   if(boxes.length>12||area>canvas.width*canvas.height*.30)return null;
  }
  return boxes;
 }
 function localDraw(records){
  if(!replay||replay.items.length!==records.length){
   replay={items:records.map(r=>({r,geometry:r.geometryRevision,revision:r.revision}))};
   return 0;
  }
  const changed=[];
  for(let i=0;i<records.length;i++){
   const item=replay.items[i],r=records[i];
   if(r!==item.r||r.geometryRevision!==item.geometry){replay=null;return 0;}
   if(r.revision!==item.revision){changed.push(r);item.revision=r.revision;}
  }
  if(!changed.length||changed.length>3){replay=null;return null;}
  let cacheBuildDraws=0;
  if(!replay.sources||changed.length!==replay.sources.length||changed.some((r,i)=>r!==replay.sources[i])){
   const box=extent(changed,canvas.width,canvas.height);
   if(!box||box.w*box.h>canvas.width*canvas.height*.1){replay=null;return null;}
   const {x,y,w,h}=box;
   for(const run of replay.runs??[])if(run.key)release(run.key);
   const runs=[];
   for(const r of records){
    if(changed.includes(r)){runs.push({source:r});continue;}
    const b=extent([r],canvas.width,canvas.height);
    if(!b||b.x>=x+w||b.y>=y+h||b.x+b.w<=x||b.y+b.h<=y)continue;
    if(!runs.at(-1)?.records)runs.push({key:'reaction-'+runs.length,records:[]});
    runs.at(-1).records.push(r);
   }
   for(const run of runs)if(run.records){
    // Borrow space from ordinary runs without growing the pixel budget.
    while(cachedPixels+w*h>canvas.width*canvas.height*2)release(caches.keys().next().value);
    const n=build(run,box);
    if(!n){replay=null;return null;}
    cacheBuildDraws+=n;
   }
   Object.assign(replay,{sources:changed,box,runs});
  }
  const {x,y,w,h}=replay.box;
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.clearRect(x,y,w,h);
  for(const run of replay.runs){
   if(run.source)drawSource(ctx,run.source);
   else{
    ctx.resetTransform();ctx.globalAlpha=1;ctx.filter='none';
    ctx.drawImage(caches.get(run.key).canvas,x,y);
   }
  }
  ctx.restore();
  return {drawCalls:replay.runs.length,uploads:0,cacheBuildDraws};
 }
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
  render({cache=false,localized=false,partial=false}={}){
   ctx.resetTransform();ctx.globalAlpha=1;ctx.filter='none';
   const records=registry.records.filter(r=>r.visible).sort(sceneOrder);
   const boxes=damage(records,partial&&!localized);
   if(!localized)replay=null;
   const local=localized&&localDraw(records);
   if(local)return local;
   if(boxes&&boxes.length===0)return {drawCalls:0,uploads:0,cacheBuildDraws:0,damageRects:0,partial:true};
   const intersects=box=>!boxes||boxes.some(b=>overlaps(box,b));
   if(boxes){
    ctx.save();ctx.beginPath();
    for(const {x,y,w,h} of boxes)ctx.rect(x,y,w,h);
    ctx.clip();
    for(const {x,y,w,h} of boxes)ctx.clearRect(x,y,w,h);
   }else ctx.clearRect(0,0,canvas.width,canvas.height);
   let draws=0,cacheBuildDraws=0;
   if(!cache){for(const r of records)if(intersects(sourceBounds(r))){drawSource(ctx,r);draws++;}}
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
      if(!intersects(retained))continue;
      ctx.resetTransform();ctx.globalAlpha=1;ctx.filter='none';ctx.drawImage(retained.canvas,retained.x,retained.y);draws++;
     }else for(const r of run.records)if(intersects(sourceBounds(r))){drawSource(ctx,r);draws++;}
    }
   }
   if(boxes)ctx.restore();
   ctx.resetTransform();ctx.globalAlpha=1;ctx.filter='none';
   return {drawCalls:draws,uploads:0,cacheBuildDraws,damageRects:boxes?.length??null,partial:!!boxes};
  },
  dispose(){for(const key of caches.keys())release(key);history.clear();}
 };
}
