import {canvas2D} from '../canvas-context.js';

// Match the authored CSS saturate(.76) brightness(.97) contrast(.91) in
// sRGB, as also used by the WebGL backend. Alpha is not color graded.
export function gradeKitchenPixels(data){
 const gain=.97*.91,bias=127.5*(1-.91);
 for(let i=0;i<data.length;i+=4){
  if(!data[i+3])continue;
  const r=data[i],g=data[i+1],b=data[i+2],l=.213*r+.715*g+.072*b;
  data[i]=(.76*r+.24*l)*gain+bias;
  data[i+1]=(.76*g+.24*l)*gain+bias;
  data[i+2]=(.76*b+.24*l)*gain+bias;
 }
 return data;
}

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
    e.ctx.drawImage(r.element,0,0,e.w,e.h);
    const image=e.ctx.getImageData(0,0,e.w,e.h);gradeKitchenPixels(image.data);
    e.ctx.putImageData(image,0,0);e.revision=r.revision;builds++;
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
