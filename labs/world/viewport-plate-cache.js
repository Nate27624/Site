// Experimental viewport-resolution immutable plate textures. No extra DOM canvas,
// no independent render loop, no readback. Release on resize and backgrounding
// unless a bounded, explicit same-projection parked retention experiment is selected.
import {plateSubrects} from "./plate-subrect.js";
export function viewportPlateBounds(rect,m,viewport){
  const [x,y,w,h]=rect,[sx,sy,tx,ty]=m,[vw,vh]=viewport;
  const l=Math.max(0,Math.floor(x*sx+tx)-1),t=Math.max(0,Math.floor(y*sy+ty)-1);
  const r=Math.min(vw,Math.ceil((x+w)*sx+tx)+1),b=Math.min(vh,Math.ceil((y+h)*sy+ty)+1);
  return [l,t,Math.max(0,r-l),Math.max(0,b-t)];
}
export function createViewportPlateCache({enabled=false,maxPixels=6000000,profileBuild=null}={}){
  const entries=new Map();let pixels=0,count=0,parkedKey=null;
  function reset(){
    for(const entry of entries.values())if(entry)for(const part of entry.parts)part.bitmap.close();
    entries.clear();pixels=0;count=0;parkedKey=null;
  }
  // Keep whole immutable entries only, in deterministic largest-first order.
  // Retain denied (null) records for this exact projection so resume cannot
  // change the original admission order or resurrect a denied plate.
  function park(key,limit){
    if(typeof key!=="string"||!Number.isSafeInteger(limit)||limit<=0){reset();return null;}
    limit=Math.min(limit,maxPixels);
    const candidates=[...entries].filter(([,entry])=>entry).sort((a,b)=>b[1].size-a[1].size);
    const kept=new Set();let retainedPixels=0;const retained=[];
    for(const [image,entry] of candidates){
      if(retainedPixels+entry.size>limit)continue;
      kept.add(image);retainedPixels+=entry.size;
      retained.push({name:(image.src??image.url??"").split("/").at(-1),pixels:entry.size});
    }
    for(const [image,entry] of candidates)if(!kept.has(image)){
      for(const part of entry.parts)part.bitmap.close();
      entries.delete(image);
    }
    pixels=retainedPixels;count=kept.size;parkedKey=key;
    return {pixels,count,limit,retained};
  }
  function invalidateParked(key){
    if(parkedKey===null||parkedKey===key)return false;
    reset();return true;
  }
  function restore(key){
    if(parkedKey!==null&&parkedKey===key){parkedKey=null;return true;}
    reset();return false;
  }
  function get(image,rect,m,viewport,support){
    if(!enabled||typeof OffscreenCanvas!=="function")return null;
    if(entries.has(image))return entries.get(image);
    const bounds=viewportPlateBounds(rect,m,viewport);
    const [l,t,w,h]=bounds;
    if(!w||!h){entries.set(image,null);return null;}
    const parts=[];
    try{
      // Offline tile supports cover every nonzero source alpha sample.
      // Project once to backing pixels, with guard for interpolation.
      const [x,y,rw,rh]=rect,[sx,sy,tx,ty]=m;
      const projected=support?.map(([u,v,uw,vh])=>{
        const lx=Math.floor((x+u*rw)*sx+tx)-3,ty0=Math.floor((y+v*rh)*sy+ty)-3;
        const rx=Math.ceil((x+(u+uw)*rw)*sx+tx)+3,by=Math.ceil((y+(v+vh)*rh)*sy+ty)+3;
        return [lx,ty0,rx-lx,by-ty0];
      });
      // Project once, then crop disjoint integer copies of the original
      // raster. Only split plates when this at least halves retained area.
      const cuts=projected && plateSubrects(bounds,w,h,projected,{guard:0,maxRegions:4,drawPenalty:0});
      const area=cuts?.reduce((sum,{source:[,,a,b]})=>sum+a*b,0);
      const pack=area>0 && area*2<=w*h;
      const size=pack?area:w*h;
      if(pixels+size>maxPixels){entries.set(image,null);return null;}
      const scratch=new OffscreenCanvas(w,h),context=scratch.getContext("2d",{alpha:true});
      if(!context)return null;
      context.setTransform(sx,0,0,sy,tx-l,ty-t);
      context.drawImage(image,...rect);
      if(pack){
        for(const {source:[a,b,p,q],dest} of cuts){
          const tile=new OffscreenCanvas(p,q);
          const brush=tile.getContext("2d",{alpha:true});
          if(!brush)throw new Error("Plate tile unavailable");
          brush.drawImage(scratch,a,b,p,q,0,0,p,q);
          parts.push({bounds:dest,bitmap:tile.transferToImageBitmap()});
        }
        scratch.width=scratch.height=1;
      }else parts.push({bounds,bitmap:scratch.transferToImageBitmap()});
      const entry={parts,bounds,support:projected,size};
      entries.set(image,entry);pixels+=size;count++;
      return entry;
    }catch{
      for(const part of parts)part.bitmap.close();
      entries.set(image,null);return null;}
  }
  function draw(ctx,image,rect,m,viewport,dirty,support){
    if(parkedKey!==null)return null;
    const start=profileBuild&&enabled&&typeof OffscreenCanvas==="function"&&!entries.has(image)?performance.now():null;
    const entry=get(image,rect,m,viewport,support);if(start!==null)profileBuild(performance.now()-start,image,entry?.size??0);if(!entry)return null;
    const [sx,sy,tx,ty]=m;
    // Backing-pixel aligned integer copy. Preserve existing device-space clip.
    let damage=dirty?.map(([x,y,bw,bh])=>[Math.floor(x*sx+tx),Math.floor(y*sy+ty),Math.ceil(bw*sx)+2,Math.ceil(bh*sy)+2])??null;
    if(entry.support){
      if(damage){
        const intersections=[];
        for(const [a,b,aw,ah] of damage)for(const [c,d,cw,ch] of entry.support){
          const x=Math.max(a,c),y=Math.max(b,d),r=Math.min(a+aw,c+cw),v=Math.min(b+ah,d+ch);
          if(r>x&&v>y)intersections.push([x,y,r-x,v-y]);
        }
        damage=intersections;
      }else damage=entry.support;
    }
    let sourcePixels=0,draws=0;
    ctx.setTransform(1,0,0,1,0,0);
    try{
      for(const {bitmap,bounds} of entry.parts){
        const [l,t,w,h]=bounds;
        const crops=plateSubrects(bounds,w,h,damage,entry.support?{maxRegions:6}:undefined);
        draws+=crops.length;
        for(const crop of crops){
          if(crop.full)ctx.drawImage(bitmap,l,t);
          else ctx.drawImage(bitmap,...crop.source,...crop.dest);
          sourcePixels+=crop.source[2]*crop.source[3];
        }
      }
    }finally{ctx.setTransform(sx,0,0,sy,tx,ty);}
    return {sourcePixels,draws,sparse:!!entry.support};
  }
  return {draw,reset,park,invalidateParked,restore,snapshot:()=>({pixels,count,maxPixels})};
}
