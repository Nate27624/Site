// Experimental viewport-resolution immutable plate textures. No extra DOM canvas,
// no independent render loop, no readback. Release on resize and backgrounding.
import {plateSubrects} from "./plate-subrect.js";
export function viewportPlateBounds(rect,m,viewport){
  const [x,y,w,h]=rect,[sx,sy,tx,ty]=m,[vw,vh]=viewport;
  const l=Math.max(0,Math.floor(x*sx+tx)-1),t=Math.max(0,Math.floor(y*sy+ty)-1);
  const r=Math.min(vw,Math.ceil((x+w)*sx+tx)+1),b=Math.min(vh,Math.ceil((y+h)*sy+ty)+1);
  return [l,t,Math.max(0,r-l),Math.max(0,b-t)];
}
export function createViewportPlateCache({enabled=false,maxPixels=6000000}={}){
  const entries=new Map(),backgroundKey={};let pixels=0,count=0;
  function reset(){
    for(const entry of entries.values())entry?.bitmap.close();
    entries.clear();pixels=0;count=0;
  }
  function get(image,rect,m,viewport){
    if(!enabled||typeof OffscreenCanvas!=="function")return null;
    if(entries.has(image))return entries.get(image);
    const bounds=viewportPlateBounds(rect,m,viewport);
    const [l,t,w,h]=bounds;
    if(!w||!h||pixels+w*h>maxPixels){entries.set(image,null);return null;}
    try{
      const scratch=new OffscreenCanvas(w,h),context=scratch.getContext("2d",{alpha:true});
      if(!context)return null;
      context.setTransform(m[0],0,0,m[1],m[2]-l,m[3]-t);
      context.drawImage(image,...rect);
      const bitmap=scratch.transferToImageBitmap(),entry={bitmap,bounds};
      entries.set(image,entry);pixels+=w*h;count++;
      return entry;
    }catch{entries.set(image,null);return null;}
  }
  function drawEntry(ctx,entry,m,dirty){
    const [l,t,w,h]=entry.bounds,[sx,sy,tx,ty]=m;
    // Backing-pixel aligned integer copy. Preserve existing device-space clip.
    const damage=dirty?.map(([x,y,bw,bh])=>[Math.floor(x*sx+tx),Math.floor(y*sy+ty),Math.ceil(bw*sx)+2,Math.ceil(bh*sy)+2])??null;
    const crops=plateSubrects(entry.bounds,w,h,damage);
    let sourcePixels=0;
    ctx.setTransform(1,0,0,1,0,0);
    try{
      for(const crop of crops){
        if(crop.full)ctx.drawImage(entry.bitmap,l,t);
        else ctx.drawImage(entry.bitmap,...crop.source,...crop.dest);
        sourcePixels+=crop.source[2]*crop.source[3];
      }
    }finally{ctx.setTransform(sx,0,0,sy,tx,ty);}
    return {sourcePixels,draws:crops.length};
  }
  function draw(ctx,image,rect,m,viewport,dirty){
    const entry=get(image,rect,m,viewport);
    return entry?drawEntry(ctx,entry,m,dirty):null;
  }
  // The first three operations are an opaque background fill, the sky
  // image, and a static base plate. No actor can be drawn between them.
  // Bake the exact viewport projection once, including the opaque fill.
  function drawBackground(ctx,sky,skyRect,base,baseRect,m,viewport,dirty){
    if(!enabled||typeof OffscreenCanvas!=="function")return null;
    if(!entries.has(backgroundKey)){
      const [w,h]=viewport;
      if(!w||!h||pixels+w*h>maxPixels){entries.set(backgroundKey,null);return null;}
      try{
        const scratch=new OffscreenCanvas(w,h),g=scratch.getContext("2d",{alpha:false});
        if(!g)return null;
        g.fillStyle="#101829";g.fillRect(0,0,w,h);
        g.setTransform(m[0],0,0,m[1],m[2],m[3]);
        g.drawImage(sky,...skyRect);g.drawImage(base,...baseRect);
        const bitmap=scratch.transferToImageBitmap();
        entries.set(backgroundKey,{bitmap,bounds:[0,0,w,h]});pixels+=w*h;count++;
      }catch{entries.set(backgroundKey,null);}
    }
    const entry=entries.get(backgroundKey);
    return entry?drawEntry(ctx,entry,m,dirty):null;
  }
  return {draw,drawBackground,reset,snapshot:()=>({pixels,count,maxPixels})};
}
