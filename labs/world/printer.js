// The native workshop base already owns the stationary enclosure. Reuse its
// authored print effect, storage job, and status UI without an extra canvas.
import {registerWorkshopPrinter} from '../../src/rooms/workshop/workshop-printer-view.js';
import {paintRadialHalo} from '../../src/engine/render/radial-light.js';
import {worldPaintHelpers} from './paint-helpers.js';
import {paintInBox} from './painter-slots.js';
import {spriteHit} from './sprite-hit.js';
export function createWorldPrinter(g,map,mask,reduce,{fixed=false}={}){
 const control=document.createElement('button');
 control.type='button';control.id='world-printer';control.className='world-cat-action';
 if(!fixed)document.body.append(control);
 let effect;
 const {togglePrinterStatus}=registerWorkshopPrinter({
  labPart(id,label,box,rect,outline,anim){
   if(id!=='lab-core'||box.join(',')!=='975,577,81,105'||rect.join(',')!=='340,69,106,148')
    throw Error('Unexpected printer registration');
   effect=anim.effect;
  },
  getContext:()=>g,lookup:()=>control,motion:{checked:true},reduce,requestRepaint:()=>{},
  halo:(...args)=>paintRadialHalo(g,...args),...worldPaintHelpers(g)
 });
 if(!effect)throw Error('Authored printer effect unavailable');
 control.addEventListener('click',togglePrinterStatus);
 return {
  paint(t){
   paintInBox(g,map.boxes.printer,81,105,()=>{
    g.lineJoin=g.lineCap='round';g.scale(81/106,105/148);g.translate(-340,-69);
    effect(t,Infinity,()=>{});
   });
  },
  action(x,y,unit){
   if(!spriteHit(mask,map.printerMask.size,map.boxes.printer,[x,y],unit))return false;
   togglePrinterStatus();return true;
  },
  resize(left,top,unit){
   const [x,y,w,h]=map.boxes.printer;
   Object.assign(control.style,{left:left+x*unit+'px',top:top+y*unit+'px',width:w*unit+'px',height:h*unit+'px'});
  },
  snapshot(){return {...control.dataset,expanded:control.getAttribute('aria-expanded')==='true'};}
 };
}
