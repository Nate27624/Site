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
  const entries=new Map();let pixels=0,count=0;
  function reset(){
    for(const entry of entries.values())entry?.bitmap.close();
    entries.clear();pixels=0;count=0;
  }
  function get(image,rect,m,viewport,support){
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
      const bitmap=scratch.transferToImageBitmap();
      // Offline tile supports cover every nonzero source alpha sample.
      // Project once to backing pixels, with guard for interpolation.
      const [x,y,rw,rh]=rect,[sx,sy,tx,ty]=m;
      const projected=support?.map(([u,v,uw,vh])=>{
        const lx=Math.floor((x+u*rw)*sx+tx)-3,ty0=Math.floor((y+v*rh)*sy+ty)-3;
        const rx=Math.ceil((x+(u+uw)*rw)*sx+tx)+3,by=Math.ceil((y+(v+vh)*rh)*sy+ty)+3;
        return [lx,ty0,rx-lx,by-ty0];
      });
      const entry={bitmap,bounds,support:projected};
      entries.set(image,entry);pixels+=w*h;count++;
      return entry;
    }catch{entries.set(image,null);return null;}
  }
  function draw(ctx,image,rect,m,viewport,dirty,support){
    const entry=get(image,rect,m,viewport,support);if(!entry)return null;
    const [l,t,w,h]=entry.bounds,[sx,sy,tx,ty]=m;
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
    const crops=plateSubrects(entry.bounds,w,h,damage,entry.support?{maxRegions:6}:undefined);
    let sourcePixels=0;
    ctx.setTransform(1,0,0,1,0,0);
    try{
      for(const crop of crops){
        if(crop.full)ctx.drawImage(entry.bitmap,l,t);
        else ctx.drawImage(entry.bitmap,...crop.source,...crop.dest);
        sourcePixels+=crop.source[2]*crop.source[3];
      }
    }finally{ctx.setTransform(sx,0,0,sy,tx,ty);}
    return {sourcePixels,draws:crops.length,sparse:!!entry.support};
  }
  return {draw,reset,snapshot:()=>({pixels,count,maxPixels})};
}
