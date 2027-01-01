// Exact original printer callback on a bounded fixed source-world grid.
// This source proof owns the original one-document job; no renderer selection.
import {registerWorkshopPrinter} from "../../src/rooms/workshop/workshop-printer-view.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {paintInBox} from "./painter-slots.js";
import {spriteHit} from "./sprite-hit.js";
import {PRINTER_BOX,PRINTER_MASK_SHA,CHAMBER,TRACK,LAMP,TRACK_ATLAS,LAMP_ATLAS,printerTrackCell,printerLampCell} from "./native-printer-grid-budget.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("HOLD original printer grid: "+m);},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const PRINTER_GRID_CAPABILITY="native-owned-printer-grid-source";
const makeCanvas=(w,h)=>new OffscreenCanvas(w,h);
export function createPrinterGridSource({map,maskBytes,control,storage,hidden=()=>document.hidden,factory=makeCanvas,detachedStatus=true}){
 need(eq(map?.boxes?.printer,PRINTER_BOX)&&eq(map.printerMask?.size,[81,105])&&map.printerMask.sha256===PRINTER_MASK_SHA&&maskBytes instanceof Uint8Array&&maskBytes.length===8505&&control&&storage?.getItem&&storage?.setItem,"Exact held map, mask and original job dependencies");
 let g=null,h=null,effect=null,wall=null,current=null,lastT=-1,revision=-1,closed=false,parked=false,model=null,chamber=null,chamberKey=null,paints=0,atlasBuilds=0,statusActions=0;
 const mask=Uint8Array.from(maskBytes),reduce={matches:false};
 function setContext(canvas){g=canvas.getContext("2d",{alpha:true,colorSpace:"srgb"});need(g&&typeof g.reset==="function","Exact source context reset");h=worldPaintHelpers(g);}
 const ui=registerWorkshopPrinter({heldOwner:true,heldDetachedStatus:detachedStatus,jobStorage:storage,jobClock:()=>{need(Number.isFinite(wall),"Missing admitted source wall clock");return wall;},
  labPart(id,label,box,crop,outline,anim){need(!effect&&id==="lab-core"&&eq(box,[975,577,81,105])&&eq(crop,[340,69,106,148])&&typeof anim.effect==="function","Exact original source registration");effect=anim.effect;},
  getContext:()=>g,lookup:id=>{need(id==="layered-lab-core","Foreign status control");return control;},motion:{checked:true},reduce,requestRepaint:()=>{},
  halo:(...a)=>paintRadialHalo(g,...a),oval:(...a)=>h.oval(...a),path:(...a)=>h.path(...a),ramp:(...a)=>h.ramp(...a)});
 need(effect,"Original printer painter unavailable");
 function live(){need(!closed&&!hidden(),"Closed or hidden source");}
 function read(wallMs){live();need(Number.isFinite(wallMs)&&wallMs>0,"Valid actual wall clock");wall=wallMs;const frame=F({...ui.readPrinterFrame()}),descriptor=F({...ui.describePrinterFrame(frame)});
  need(model===null||model===frame.index,"One persisted job per document");model=frame.index;return {frame,descriptor};}
 function seed(wallMs){const r=read(wallMs);return F(r);}
 function advance(c){live();need(c?.visible===true&&Number.isSafeInteger(c.revision)&&c.revision>revision&&Number.isFinite(c.t)&&c.t>=lastT&&typeof c.reduced==="boolean","Exact shared monotonically advanced source clock");
  revision=c.revision;lastT=c.t;parked=false;const r=read(c.wallMs);ui.updatePrinterStatus(r.frame);current=F({revision,t:c.t,reduced:c.reduced,frame:r.frame,descriptor:r.descriptor});return current;}
 function render(crop,cell,frame,t,still){const [x,y,w,h]=crop,[cx,cy,cw,ch]=cell;need(w===cw&&h===ch,"Exact unscaled source-grid crop");reduce.matches=still;
  g.save();try{g.beginPath();g.rect(cx,cy,cw,ch);g.clip();g.setTransform(1,0,0,1,cx-x,cy-y);
   paintInBox(g,map.boxes.printer,81,105,()=>{g.lineJoin=g.lineCap="round";g.scale(81/106,105/148);g.translate(-340,-69);effect(t,Infinity,()=>{},{frame,updateUI:false});});
  }finally{g.restore();}
 }
 function fresh(w,h){const c=factory(w,h);need(c.width===w&&c.height===h,"Bounded exact source raster");setContext(c);g.reset();return c;}
 // Called once per backend generation before the frame transaction, from the
 // already selected original model. No reads/writes or elapsed-state change.
 function immutableStatus(wallMs,consumer){
  live();need(typeof consumer==="function","Expected synchronous boot transfer");const {frame,descriptor}=read(wallMs),steps=descriptor.steps;
  need(steps>=1&&steps<=36,"Exact original model step count");
  const track=fresh(...TRACK_ATLAS);
  try{
   for(let i=1;i<=steps;i++){const f=F({index:frame.index,progress:i===steps?1:(i+.1)/steps,remaining:i===steps?0:1});render(TRACK,printerTrackCell(i),f,0,true);}
   const lamp=fresh(...LAMP_ATLAS);
   try{for(const done of [false,true])render(LAMP,printerLampCell(done),F({index:frame.index,progress:done?1:0,remaining:done?0:1}),0,true);
    live();need(consumer(track,lamp,steps,frame.index)===undefined,"Synchronous immutable boot transfer");atlasBuilds++;
   }finally{lamp.width=lamp.height=1;}
  }finally{track.width=track.height=1;g=h=null;reduce.matches=current?.reduced??false;}
 }
 function keyFor(row){need(row===current&&!parked,"Exact current source");const d=row.descriptor;return [row.frame.index,d.layer,d.done,d.done?null:row.reduced,d.done||row.reduced?0:row.t].join(":");}
 function paintChamber(row,consumer){
  live();need(row===current&&!parked&&typeof consumer==="function","Exact current chamber");const key=keyFor(row);
  if(key===chamberKey)return false;
  if(!chamber)chamber=fresh(CHAMBER[2],CHAMBER[3]);else{setContext(chamber);g.reset();}
  render(CHAMBER,[0,0,CHAMBER[2],CHAMBER[3]],row.frame,row.t,row.reduced);
  live();need(consumer(chamber)===undefined,"Synchronous bounded raster transfer");chamberKey=key;paints++;return true;
 }
 function hit(p,u){live();return spriteHit(mask,[81,105],PRINTER_BOX,p,u);}
 function toggle(wallMs){const r=read(wallMs);ui.updatePrinterStatus(r.frame);ui.togglePrinterStatusAt(r.frame);statusActions++;return true;}
 function park(){if(closed)return;parked=true;chamberKey=null;if(chamber)chamber.width=chamber.height=1;chamber=null;g=h=null;ui.closePrinterStatus();}
 function dispose(){if(closed)return;park();closed=true;mask.fill(0);ui.dispose();}
 return F({seed,advance,immutableStatus,keyFor,paintChamber,hit,toggle,closeStatus:ui.closePrinterStatus,park,dispose,snapshot:()=>F({model,revision,current,paints,atlasBuilds,parked,closed,statusActions,scope:"fixed source grid, not projected fresh raster parity or normal route"})});
}
