import {canvas2D} from '../canvas-context.js';

// Preserve the browser's authored filter semantics, rather than
// approximating its color space or alpha rounding in JavaScript.
const KITCHEN_GRADE='saturate(.76) brightness(.97) contrast(.91)';

// A filtered draw into a large canvas may force the browser to create
// and process a full-size intermediate surface for each small kitchen
// tile. Instead grade only the tile's own pixels, once per paint revision.
// Bound cache memory independently of the native device pixel ratio.
export function createSourceGradeCache(maxPixels){
 const entries=new Map();let pixels=0,builds=0,hits=0,refused=0;
 function release(id){
  const e=entries.get(id);if(!e)return;
  pixels-=e.w*e.h;e.canvas.width=e.canvas.height=0;entries.delete(id);
 }
 return {
  get(r){
   let e=entries.get(r.id);
   if(e&&(e.source!==r.element||e.w!==r.w||e.h!==r.h)){release(r.id);e=null;}
   if(e&&e.revision===r.revision){hits++;return e.canvas;}
   if(!e){
    if(!r.w||!r.h||pixels+r.w*r.h>maxPixels){refused++;return null;}
    const canvas=document.createElement('canvas');canvas.width=r.w;canvas.height=r.h;
    const ctx=canvas2D(canvas,{willReadFrequently:true});
    if(!ctx){refused++;return null;}
    e={canvas,ctx,source:r.element,w:r.w,h:r.h,revision:-1};
    entries.set(r.id,e);pixels+=r.w*r.h;
   }
   try{
    e.ctx.resetTransform();e.ctx.globalAlpha=1;e.ctx.clearRect(0,0,e.w,e.h);
    e.ctx.filter=KITCHEN_GRADE;
    e.ctx.drawImage(r.element,0,0,e.w,e.h);
    e.ctx.filter="none";e.revision=r.revision;builds++;
    return e.canvas;
   }catch(error){
    release(r.id);refused++;return null;
   }
  },
  retain(records){
   const live=new Set(records.filter(r=>r.grade).map(r=>r.id));for(const id of entries.keys())if(!live.has(id))release(id);
  },
  stats:()=>({pixels,builds,hits,refused,entries:entries.size}),
  dispose(){for(const id of entries.keys())release(id);}
 };
}
