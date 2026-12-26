import {canvas2D} from './canvas-context.js';
import {intersect,pixelBounds,area} from './damage-plan.js';
// One device-aligned cache per source. An unchanged source needs no
// resampling when an adjacent animation dirties the band. Replaying integer
// crops directly into the retained target avoids a full-band scratch copy.
export function createProjectedBandCache(plan,onLost,{maxAreaRatio=1.7}={}){
 const boxes=plan.draws.map(d=>({d,box:pixelBounds(d.bounds,plan.width,plan.height,2)}));
 const pixels=boxes.reduce((n,e)=>n+(e.box?area(e.box):0),0);
 if(pixels>plan.width*plan.height*maxAreaRatio)return null;
 const records=new Map();
 try{
  for(const {d,box} of boxes){
   if(!box)continue;
   const c=document.createElement('canvas');c.width=box[2]-box[0];c.height=box[3]-box[1];
   const ctx=canvas2D(c);if(!ctx)throw Error('Projected source context unavailable');
   c.addEventListener('contextlost',onLost);
   records.set(d.id,{d,box,c,ctx,revision:undefined});
  }
 }catch{for(const {c} of records.values())c.width=c.height=0;return null;}
 return {
  pixels,
  publish(ctx,result,revisions){
   let sourceDraws=0,replayDraws=0;
   const needed=result.neededSources;
   for(const id of needed){
    const r=records.get(id);if(!r)continue;
    const revision=revisions.get(id);
    if(r.revision===revision)continue;
    const [x0,y0,x1,y1]=r.d.bounds,[l,t]=r.box;
    r.ctx.clearRect(0,0,r.c.width,r.c.height);
    r.ctx.drawImage(r.d.o.c,x0-l,y0-t,x1-x0,y1-y0);
    r.revision=revision;sourceDraws++;
   }
   for(const {rect:[x0,y0,x1,y1],sources} of result.commands){
    ctx.clearRect(x0,y0,x1-x0,y1-y0);
    for(const id of sources){
     const r=records.get(id),clip=r&&intersect(r.box,[x0,y0,x1,y1]);
     if(!clip)continue;
     const [a,b,c,d]=clip,w=c-a,h=d-b;
     ctx.drawImage(r.c,a-r.box[0],b-r.box[1],w,h,a,b,w,h);replayDraws++;
    }
   }
   return {sourceDraws,replayDraws};
  },
  discard(){for(const {c} of records.values())c.width=c.height=0;records.clear();}
 };
}
