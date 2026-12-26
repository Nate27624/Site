import {canvas2D} from "../../engine/render/canvas-context.js";
// Procedural transparent waterfall tile; deterministic and independent of room timing.
export function paintFallRibbonTile(veil,makeCanvas=()=>document.createElement('canvas')){
 const {sin}=Math;
 const c=makeCanvas(),w=225,h=veil?186:142;c.width=w;c.height=h;
 const ctx=canvas2D(c);
 const count=veil?45:87;
 for(let i=0;i<count;i++){
  const x=7+(i*57.617)%209,y=(i*31.781)%h;
  const len=veil?42+(i*31)%87:17+(i*57)%52;
  const spread=veil?1.7+(i%5)*.47:.31+(i%5)*.19;
  const lean=sin(i*8.4)*(veil?1.8:1.2);
  const tone=veil?(i%4===0?'#163d8462':'#8ddbfa58'):(i%6===0?'#f0feffb0':'#bbf6ff80');
  for(const shift of [-h,0,h]){
   const top=y+shift,bottom=top+len;
   if(bottom<0||top>h)continue;
   const strand=ctx.createLinearGradient(0,top,0,bottom);
   strand.addColorStop(0,'#90eaff00');strand.addColorStop(.20,tone);
   strand.addColorStop(.64,tone);strand.addColorStop(1,'#90eaff00');
   ctx.fillStyle=strand;ctx.beginPath();
   ctx.moveTo(x,top);
   ctx.bezierCurveTo(x+spread,top+len*.23,x+spread+lean,bottom-len*.25,x+lean,bottom);
   ctx.bezierCurveTo(x-spread+lean,bottom-len*.19,x-spread,top+len*.15,x,top);
   ctx.fill();
  }
 }
 return c;
}
