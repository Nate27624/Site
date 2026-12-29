import {registerLibrary} from '../src/rooms/library/library.js';
import {SHELF_CELL as a,SHELF_IDS,SHELF_SOURCE,shelfCell} from '../labs/world/shelf-atlas.js';
import {worldPaintHelpers} from '../labs/world/paint-helpers.js';
import {paintRadialHalo} from '../src/engine/render/radial-light.js';
const im=new Image();im.src='realm-concept.webp';await im.decode();
const [sx,sy,sw,sh]=SHELF_SOURCE;
const source=document.createElement('canvas');source.width=sw;source.height=sh;
source.getContext('2d').drawImage(im,sx,sy,sw,sh,0,0,sw,sh);
const sheet=document.createElement('canvas');sheet.width=a.width*a.columns;sheet.height=a.height;
const g=sheet.getContext('2d'),scratch=document.createElement('canvas');scratch.width=80;scratch.height=202;
const ctx=scratch.getContext('2d'),draws=new Map(),paths=new Map();let time=0;
const noop=()=>{};
const lib=registerLibrary({registerSprite:noop,registerArt(id,label,box,source,draw){if(SHELF_IDS.includes(id))draws.set(id,{box,source,paint:draw.authoredSplit.effect});},
 registerNook:noop,stage:new EventTarget(),getContext:()=>ctx,getAccents:noop,getTime:()=>time,bakedGroundLight:noop,
 gold:'#ffe58a',cyan:'#a5fbff',motion:{checked:true},reduce:{matches:false},...worldPaintHelpers(ctx),
 cut(d){let p=paths.get(d);if(!p){p=new Path2D(d);paths.set(d,p);}ctx.save();ctx.clip(p);ctx.drawImage(source,sx,sy);ctx.restore();},
 halo:(...x)=>paintRadialHalo(ctx,...x),star:noop
});
for(const id of SHELF_IDS){
 const {box,source:rect,paint}=draws.get(id),[x,y,w,h]=rect;
 for(const down of [false,true]){
  if(down)lib.toggleShelf(id,1);
  time=down?4:0;
  ctx.save();ctx.resetTransform();ctx.clearRect(0,0,80,202);
  ctx.scale(80/w,202/h);ctx.translate(-x,-y);ctx.lineCap=ctx.lineJoin='round';paint(time,Infinity);ctx.restore();
  const [px,py]=shelfCell(id,down);g.drawImage(scratch,px,py);
 }
}
window.shelfBake={source:source.toDataURL('image/png').split(',')[1],atlas:sheet.toDataURL('image/png').split(',')[1]};
