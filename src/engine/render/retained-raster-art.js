import {canvas2D} from './canvas-context.js';

// One renderer-independent source tile in the authored host coordinate
// system. Preserve the host's source pixel grid, subpixel drawing origins,
// and transparent guard. Static and mutable child textures share this path.
function retainedRasterTile({density,width,height},[hostX,hostY,hostW,hostH],[x,y,w,h],pad){
 const sx=width*density/hostW,sy=height*density/hostH,pw=Math.round(width*density),ph=Math.round(height*density);
 const lx=Math.max(0,Math.floor((x-hostX)*sx)-pad),ly=Math.max(0,Math.floor((y-hostY)*sy)-pad);
 const hx=Math.min(pw,Math.ceil((x+w-hostX)*sx)+pad),hy=Math.min(ph,Math.ceil((y+h-hostY)*sy)+pad);
 if(hx<=lx||hy<=ly)return null;
 const source=document.createElement('canvas');source.width=hx-lx;source.height=hy-ly;
 const g=canvas2D(source),l=lx/pw,t=ly/ph,rr=hx/pw,b=hy/ph;
 return {source,quad:()=>[l,t,rr,t,l,b,rr,b],paint(callback){
  g.resetTransform();g.clearRect(0,0,source.width,source.height);
  g.setTransform(sx,0,0,sy,-hostX*sx-lx,-hostY*sy-ly);g.save();g.lineJoin=g.lineCap='round';
  try{callback(g);}finally{g.restore();}
 }};
}
export function retainedRasterPart(visual,host,box,paint,pad=1){
 const tile=retainedRasterTile(visual,host,box,pad);if(!tile)return null;
 tile.paint(paint);return {source:tile.source,quad:tile.quad};
}
// A small mutable child can paint genuine changing pixels without
// republishing the surrounding static canvas. Repeated scalar poses are
// no-ops; the retained graph owns publication and exclusive texture identity.
export function retainedAnimatedRasterPart(visual,host,box,paint,pad=1){
 const tile=retainedRasterTile(visual,host,box,pad);if(!tile)return null;
 let last,revision=0;
 return {source:tile.source,quad:tile.quad,update(frame){
  if(revision&&Object.is(frame,last))return revision;
  tile.paint(g=>paint(g,frame));last=frame;return ++revision;
 }};
}
