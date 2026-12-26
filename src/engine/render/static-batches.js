import {canvas2D} from "./canvas-context.js";
import {SCENE_WIDTH as W,SCENE_HEIGHT as H} from '../core/scene-space.js';
import {planStaticBatches} from './static-batch-plan.js';
import {isControlSurface} from './presentation-safety.js';

// Preserve independent source canvases for hit-testing, alpha masks and editor.
// The experiment never groups host-following or transformed objects.
export function createStaticBatches({stage,objects,staticIds,compactRaster,mode}) {
 const enabled=mode==='1'||mode==='2';
 let batches=[],key='',dirty=true,checked=-Infinity;
 const sourceMembers=new Set();
 function reset(){
  for(const b of batches){
   b.canvas.remove();
   for(const o of b.members)o.c.style.removeProperty('visibility');
  }
  batches=[];sourceMembers.clear();key='';
  stage.dataset.batchGroups='0';stage.dataset.batchMembers='0';
 }
 function invalidate(){if(!enabled)return;dirty=true;if(batches.length)reset();}
 if(enabled){
  for(const event of ['layered-layout-change','layered-edit-mode'])stage.addEventListener(event,invalidate);
  document.addEventListener('input',invalidate);
  new MutationObserver(invalidate).observe(stage,{attributes:true,attributeFilter:['class','data-foundation']});
 }
 function sync(){
  if(stage.classList.contains('layout-editing')||stage.dataset.foundation!=='raw'){reset();return;}
  const records=new Map(objects.map(o=>[o.c,o]));
  const children=[...stage.children].filter(e=>!e.hidden&&!e.dataset.staticBatch);
  const layers=children.map((el,order)=>{
   const style=getComputedStyle(el),z=Number(style.zIndex)||0;
   const o=records.get(el),rect=el.getBoundingClientRect();
   // No grouping layers with CSS effects, animation or externally hidden art.
   const eligible=!!(o&&staticIds.has(o.id)&&o.settled&&!o.parent&&!isControlSurface(el)&&
    (style.transform==='none'||style.transform==='matrix(1, 0, 0, 1, 0, 0)')&&
    style.opacity==='1'&&style.filter==='none'&&style.mixBlendMode==='normal'&&
    style.animationName==='none'&&style.clipPath==='none'&&
    (style.visibility==='visible'||sourceMembers.has(o))&&
    ['left','top','width','height'].every(k=>/^[-.0-9]+%$/.test(el.style[k])));
   return {el,o,rect,z,order,eligible};
  }).filter(l=>l.rect.width>0&&l.rect.height>0).sort((a,b)=>a.z-b.z||a.order-b.order);
  const groups=planStaticBatches(layers,{expanded:mode==='2'}).map(g=>g.map(l=>l.o));
  const nextKey=JSON.stringify(groups.map(g=>g.map(o=>[o.id,o.painted,o.c.style.left,o.c.style.top,o.c.style.width,o.c.style.height,o.c.style.zIndex])));
  if(nextKey===key)return;
  reset();key=nextKey;
  const density=compactRaster?1:2;
  for(const members of groups){
   const boxes=members.map(o=>[parseFloat(o.c.style.left)*W/100,parseFloat(o.c.style.top)*H/100,parseFloat(o.c.style.width)*W/100,parseFloat(o.c.style.height)*H/100]);
   const x=Math.floor(Math.min(...boxes.map(b=>b[0]))),y=Math.floor(Math.min(...boxes.map(b=>b[1]))),
    w=Math.ceil(Math.max(...boxes.map(b=>b[0]+b[2])))-x,h=Math.ceil(Math.max(...boxes.map(b=>b[1]+b[3])))-y;
   if(w<=0||h<=0||w*h>boxes.reduce((n,b)=>n+b[2]*b[3],0)*1.5)continue;
   const canvas=document.createElement('canvas');canvas.dataset.staticBatch='true';canvas.setAttribute('aria-hidden','true');
   canvas.width=w*density;canvas.height=h*density;
   canvas.style.cssText='position:absolute;pointer-events:none;left:'+x/W*100+'%;top:'+y/H*100+'%;width:'+w/W*100+'%;height:'+h/H*100+'%;z-index:'+members[0].c.style.zIndex;
   const ctx=canvas2D(canvas);ctx.scale(density,density);
   members.forEach((o,i)=>{const [bx,by,bw,bh]=boxes[i];ctx.drawImage(o.c,bx-x,by-y,bw,bh)});
   // Same-stack ties must remain at exactly the original first position.
   stage.insertBefore(canvas,members[0].c);
   for(const o of members){o.c.style.visibility='hidden';sourceMembers.add(o);}
   batches.push({canvas,members});
  }
  stage.dataset.batchGroups=String(batches.length);
  stage.dataset.batchMembers=String(sourceMembers.size);
 }
 return {
  beforeHide(o){if(sourceMembers.has(o))invalidate();},
  beforePaint(o){if(sourceMembers.has(o))invalidate();},
  update(ms,painted){
   if(!enabled||(!dirty&&(!painted||ms-checked<1000)))return;
   dirty=false;checked=ms;sync();
  }
 };
}
