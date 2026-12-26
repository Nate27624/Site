import {notifyVisualPaint} from '../../engine/render/visual-paint-signal.js';
import {canvas2D} from "../../engine/render/canvas-context.js";
import {stoolSpecs} from './bistro-art-data.js';
import {rasterScale,canvas} from './kitchen-art.js';

// The stool controller owns the seat hit regions, pressure state and
// landing/release motion. All surfaces remain registered to the same
// bistro artwork and render in their original insertion position.
export function mountBistroStools({root,stage,kitchen,piece,layers,dynamicSources,clock}){
 const {sin,PI}=Math;
 const kitchenStools=[];
 for(const [i,x,y] of stoolSpecs){
  let sat=-100,released=Infinity;
  const stool=piece('cherry-stool-'+i,[x-25,y-13,50,66],
   'M'+(x-21)+' '+y+'c0 -14 42 -15 42 -1v6q0 5 -8 7l8 33h-5l-4 -15 -9 4v14h-5v-13l-13 -3 -3 15h-5l8 -37q-6 -1 -6 -10Z',[x,y+45]);
  kitchenStools.push({stool,x,y,settle:()=>{sat=clock();released=Infinity},release:()=>{released=clock()}});
  const ctx=canvas2D(stool),still=canvas(stool.width,stool.height);
  canvas2D(still).drawImage(stool,0,0);
  let painted=0;dynamicSources.add(stool);
  layers.push(()=>{
   const t=clock(),p=t-sat-.32,q=t-released;
   const u=Math.max(0,Math.min(1,p/.17)),v=Math.max(0,Math.min(1,q/.31));
   const load=u*u*(3-2*u)*(1-v*v*(3-2*v));
   const relax=p>0&&p<.8?sin(p*16)*Math.exp(-p*6):0;
   const unload=q>0&&q<.48?sin(q*18)*Math.exp(-q*6):0;
   const pressure=Math.round((1.65*load+.94*relax*(1-v)-.68*unload)*24)/24;
   if(pressure===painted)return;
   painted=pressure;stool.dataset.compression=String(pressure);
   ctx.save();ctx.resetTransform();
   // The hardwood legs remain fixed. Absorb the landing in the
   // upholstery by redistributing just its upper pixel rows.
   const width=stool.width,foot=Math.round(61*rasterScale/2);
   ctx.clearRect(0,0,width,foot);
   for(let row=0;row<foot;row++){
    const edge=Math.sin(PI*row/foot),source=row-pressure*rasterScale/2*edge*edge;
    if(source>=0)ctx.drawImage(still,0,source,width,1,0,row,width,1);
   }
   ctx.restore();notifyVisualPaint(stool);
  });
 }
 stage.kitchenStoolSeat=(choice)=>{
  if(root.hidden||stage.classList.contains('layout-editing'))return null;
  const room=kitchen.getBoundingClientRect(),view=stage.getBoundingClientRect();
  if(!room.width||!view.width)return null;
  const px=typeof choice==='number'?NaN:42+(choice.clientX-room.left)*488/room.width;
  const py=typeof choice==='number'?NaN:118+(choice.clientY-room.top)*388/room.height;
  const i=typeof choice==='number'?choice:kitchenStools.findIndex(({x,y})=>{
   const dx=(px-x)/22,dy=(py-y-3)/11;
   return dx*dx+dy*dy<=1||(Math.abs(px-x)<15&&py>y+4&&py<y+30);
  });
  const entry=kitchenStools[i];
  if(!entry)return null;
  const x=(room.left+(entry.x-42)*room.width/488-view.left)*1344/view.width;
  const y=(room.top+(entry.y-118+3)*room.height/388-view.top)*756/view.height;
  return {x,y,area:[x-19,y-13,x+19,y+21],dir:-1.9,kitchenStool:i,settle:entry.settle,release:entry.release};
 };
}
