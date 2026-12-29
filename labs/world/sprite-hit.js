// Offline alpha masks are indexed at their authored resolution. A CSS
// pointer coordinate can be quantized by the browser: accept a neighboring
// covered texel only within one CSS pixel of the actual pointer.
export function spriteHit(mask,size,box,point,unit){
 const [cw,ch]=size,[l,t,w,h]=box,[x,y]=point;
 const fx=(x-l)*cw/w,fy=(y-t)*ch/h;
 const ix=Math.floor(fx),iy=Math.floor(fy);
 const inside=(a,b)=>a>=0&&a<cw&&b>=0&&b<ch&&mask[b*cw+a];
 if(inside(ix,iy))return true;
 const rx=Math.min(2,cw/(w*unit)),ry=Math.min(2,ch/(h*unit));
 for(let b=Math.max(0,Math.floor(fy-ry));b<Math.min(ch,Math.ceil(fy+ry));b++)
  for(let a=Math.max(0,Math.floor(fx-rx));a<Math.min(cw,Math.ceil(fx+rx));a++){
   if(!inside(a,b))continue;
   const dx=Math.max(a-fx,0,fx-a-1)/rx,dy=Math.max(b-fy,0,fy-b-1)/ry;
   if(dx*dx+dy*dy<=1)return true;
  }
 return false;
}
