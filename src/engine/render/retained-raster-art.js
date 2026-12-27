import {canvas2D} from './canvas-context.js';

// One renderer-independent source tile in the authored host coordinate
// system. Keep original density, subpixel drawing origins, and a small
// transparent guard. A retained node can publish this immutable tile at
// its matching normalized parent quad without re-rasterizing it later.
export function retainedRasterPart({density,width,height},[hostX,hostY,hostW,hostH],[x,y,w,h],paint,pad=1){
 const sx=width*density/hostW,sy=height*density/hostH,pw=Math.round(width*density),ph=Math.round(height*density);
 const lx=Math.max(0,Math.floor((x-hostX)*sx)-pad),ly=Math.max(0,Math.floor((y-hostY)*sy)-pad);
 const hx=Math.min(pw,Math.ceil((x+w-hostX)*sx)+pad),hy=Math.min(ph,Math.ceil((y+h-hostY)*sy)+pad);
 if(hx<=lx||hy<=ly)return null;
 const source=document.createElement('canvas');source.width=hx-lx;source.height=hy-ly;
 const g=canvas2D(source);g.setTransform(sx,0,0,sy,-hostX*sx-lx,-hostY*sy-ly);g.lineJoin='round';g.lineCap='round';paint(g);
 const l=lx/pw,t=ly/ph,rr=hx/pw,b=hy/ph;return {source,quad:()=>[l,t,rr,t,l,b,rr,b]};
}
