// Reuse the original UI/local-only drafts and the exact authored mailbox
// hinges, flag and paper motion; never create a new animation canvas.
import {registerMailbox} from '../../src/rooms/mailbox/mailbox.js';
import {initializeMailbox} from '../../src/ui/mailbox.js';
import {paintInBox} from './painter-slots.js';
import {worldPaintHelpers} from './paint-helpers.js';
import {spriteHit} from './sprite-hit.js';
export function createWorldMailbox(g,map,sprites,masks,reduce,{clock,open,onOpenRequest=()=>{},fixed=false}){
 const stage=new EventTarget(),painters=new Map(),shapes=new Map();
 let started=-Infinity,modal=null,button=null;
 const noop=()=>{};
 const begin=(timestamp,mode)=>{
  if(fixed||modal?.isOpen())return;
  onOpenRequest('mailbox',Number.isFinite(timestamp)?timestamp:null,mode);
  started=clock();stage.dispatchEvent(new Event('open-mailbox'));
 };
 const {isAnimating}=registerMailbox({
  registerSprite(id,label,box,draw){painters.set(id,{draw,source:false});},
  registerNook(id,label,box,source,path,draw){if(id==='mailbox'||id==='mail-door')painters.set(id,{draw,source:true});},
  getContext:()=>g,getTime:clock,stage,motion:{checked:true},reduce,
  chestShape(d,fill,stroke='#361d30'){
   let shape=shapes.get(d);if(!shape){shape=new Path2D(d);shapes.set(d,shape);}
   g.fillStyle=fill;g.fill(shape);g.strokeStyle=stroke;g.lineWidth=1.15;g.stroke(shape);
  },
  contact:noop,pivot(x,y,a,draw){g.save();g.translate(x,y);g.rotate(a);g.translate(-x,-y);draw();g.restore();},
  star(x,y,r,c){
   g.save();g.translate(x,y);g.fillStyle=c;g.beginPath();
   for(let j=0;j<8;j++){const d=j%2?r*.23:r;g.lineTo(d*Math.cos(j*Math.PI/4),d*Math.sin(j*Math.PI/4)*1.38);}
   g.fill();g.restore();
  },gold:'#ffe58a',...worldPaintHelpers(g)
 });
 if(!fixed){
  modal=initializeMailbox({stage,world:true,onOpen:open});
  button=document.createElement('button');button.type='button';button.className='world-cat-action';
  button.setAttribute('aria-label','Open mailbox');button.addEventListener('click',event=>begin(event.timeStamp,event.detail?'mouse':'keyboard'));
  document.body.append(button);
 }
 // Native dialog.open changes synchronously. A queued close event from a
 // prior opening must not latch or release world input after a rapid reopen.
 const isOpen=()=>!!modal?.isOpen();
 return {
  isOpen,
  action(x,y,unit,eventTimestamp){
   if(!Object.entries(map.mailMasks).some(([n,m])=>spriteHit(masks[n],m.size,m.box,[x,y],unit)))return false;
   begin(eventTimestamp,'scene');return true;
  },
  resize(left,top,unit){
   if(!button)return;
   const [x,y,w,h]=map.boxes.mailbox;
   Object.assign(button.style,{left:left+x*unit+'px',top:top+y*unit+'px',width:w*unit+'px',height:h*unit+'px'});
  },
  active(t){return !reduce.matches&&isAnimating(t);},
  snapshot(){return {open:isOpen(),age:Number.isFinite(started)?clock()-started:null};},
  paint(id,t){
   const {draw,source}=painters.get(id);
   paintInBox(g,map.boxes[id],source?120:99,source?120:99,()=>{
    g.lineJoin=g.lineCap='round';
    if(source)draw(t,Infinity,()=>g.drawImage(sprites[id],0,0,120,120));
    else draw(t,Infinity);
   });
  }
 };
}
