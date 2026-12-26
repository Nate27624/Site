import {canvas2D} from "./canvas-context.js";
import {SCENE_WIDTH as W,SCENE_HEIGHT as H} from '../core/scene-space.js';
import {planStaticBatches} from './static-batch-plan.js';
import {onVisualPaint} from './visual-paint-signal.js';
import {intersectRect,unionRect,addDirtyRegion} from './dirty-regions.js';
import {isControlSurface} from './presentation-safety.js';
import {createGpuBatchSurface} from './gpu-batch-surface.js';

// Experimental retained source + dirty-region display compositor. Original
// canvases remain in their original positions for hit/depth testing. Only
// contiguous eligible z-order runs are batched; CSS-animated and host-following
// artwork, interaction overlays, and unknown layers remain independent.
const excluded=new Set(['water','pond-frog','pond-turtle','lounge-beanbag','napping-cat','dome-lights']);
function artBox(c){
 const number=(key,scale)=>parseFloat(c.style[key])*scale/100;
 const values=[number('left',W),number('top',H),number('width',W),number('height',H)];
 if(values.some(v=>!Number.isFinite(v)||Math.abs(v-Math.round(v))>.01))return null;
 const [x,y,w,h]=values.map(Math.round);return w>0&&h>0?{x,y,w,h}:null;
}
const visualStyleKey=c=>[c.hidden,c.style.left,c.style.top,c.style.width,c.style.height,c.style.zIndex,
 c.style.transform,c.style.transformOrigin,c.style.scale,c.style.rotate,c.style.opacity,c.style.filter,
 c.style.clipPath,c.style.maskImage,c.style.animation].join('|');

export function createLiveBatches({stage,objects,compactRaster,enabled,sparse=false,screenSpace=false,gpu=false,gpuSnap=false}){
 const noop={beforeHide(){},update(){}};
 if(!enabled)return noop;
 const records=new Map(objects.map(o=>[o.c,o])),bySource=new Map(),dirty=new Map(),changed=new Map();
 let groups=[],planned=false,gpuFailed=false,retryAt=0,firstReady=null,queued=false,observer=null,copies=0,paints=0,copiedPixels=0,paintedPixels=0,eligibleCount=0,candidateCount=0,lastInput=-Infinity;
 if(gpu)for(const event of ['pointermove','pointerdown','keydown'])window.addEventListener(event,()=>{lastInput=performance.now();},{passive:true});
 const density=compactRaster?1:2;let deviceDensity=globalThis.devicePixelRatio||1;
 const drawDensity=screenSpace?1:density;
 function stats(){
  stage.dataset.liveBatchGroups=String(groups.length);
  stage.dataset.liveBatchMembers=String(bySource.size);

 }
 function restore(){
  observer?.disconnect();observer=null;
  for(const group of groups){
   group.gpuSurface?.dispose();
   group.canvas.remove();
   for(const {o,visibility} of group.members){
    if(visibility)o.c.style.visibility=visibility;else o.c.style.removeProperty('visibility');
   }
  }
  groups=[];bySource.clear();dirty.clear();changed.clear();planned=false;firstReady=null;retryAt=performance.now()+800;stats();
 }
 function render(group,rect,dirtySources=null){
  const {ctx,box,members}=group;
  const region=rect||box;
  if(group.gpuSurface){
   if(!group.gpuSurface.draw(region,dirtySources))return false;
   paints++;paintedPixels+=region.w*region.h;
   return true;
  }
  ctx.save();ctx.setTransform(drawDensity,0,0,drawDensity,-box.x*drawDensity,-box.y*drawDensity);
  ctx.clearRect(region.x,region.y,region.w,region.h);
  ctx.beginPath();ctx.rect(region.x,region.y,region.w,region.h);ctx.clip();
  for(const m of members){
   const overlap=intersectRect(region,m.box);if(!overlap)continue;
   const {x,y,w,h}=m.box;
   if(screenSpace)ctx.imageSmoothingEnabled=m.imageRendering!=='pixelated'&&m.imageRendering!=='crisp-edges';
   if(sparse&&!screenSpace){
    // Integer art coordinates and matching backing density keep this a
    // 1:1 source copy, not a differently filtered/scaled texture.
    const a=overlap;
    ctx.drawImage(m.o.c,(a.x-x)*density,(a.y-y)*density,a.w*density,a.h*density,a.x,a.y,a.w,a.h);
    copiedPixels+=a.w*a.h*density*density;
   }else{ctx.drawImage(m.o.c,x,y,w,h);copiedPixels+=m.o.c.width*m.o.c.height;}
   copies++;
  }
  ctx.restore();paints++;paintedPixels+=region.w*region.h*drawDensity*drawDensity;
  return true;
 }
 function flush(){
  queued=false;
  for(const [group,regions] of dirty)if(groups.includes(group))for(const [index,rect] of regions.entries()){
   if(!render(group,rect,index===0?changed.get(group):null)){if(gpu)gpuFailed=true;restore();return;}
  }
  dirty.clear();changed.clear();
 }
 onVisualPaint(canvas=>{
  const item=bySource.get(canvas);if(!item)return;
  const previous=dirty.get(item.group);
  if(gpu){const sources=changed.get(item.group)||new Set();sources.add(canvas);changed.set(item.group,sources);}
  const b=item.box,rect=screenSpace?{x:Math.floor(b.x),y:Math.floor(b.y),
   w:Math.ceil(b.x+b.w)-Math.floor(b.x),h:Math.ceil(b.y+b.h)-Math.floor(b.y)}:b;
  dirty.set(item.group,sparse?addDirtyRegion(previous,rect):[unionRect(previous?.[0],rect)]);
  if(!queued){queued=true;globalThis.queueMicrotask(flush);}
 });
 function plan(){
  deviceDensity=globalThis.devicePixelRatio||1;
  const stageRect=stage.getBoundingClientRect();
  const layers=[...stage.children].filter(e=>!e.dataset.liveBatch).map((el,order)=>{
   const style=getComputedStyle(el),o=records.get(el),box=o?artBox(el):null;
   const z=Number(style.zIndex)||0;
   const eligible=!!(o&&box&&!o.parent&&!excluded.has(o.id)&&!isControlSurface(el)&&!el.hidden&&o.density===density&&
    el.width===box.w*density&&el.height===box.h*density&&Number.isFinite(o.painted)&&
    style.visibility==='visible'&&style.opacity==='1'&&style.filter==='none'&&style.mixBlendMode==='normal'&&
    style.animationName==='none'&&style.clipPath==='none'&&style.maskImage==='none'&&
    (style.transform==='none'||style.transform==='matrix(1, 0, 0, 1, 0, 0)')&&
    (style.scale==='none'||style.scale==='1')&&style.rotate==='none'&&el.getAnimations().length===0);
   const r=screenSpace&&eligible?el.getBoundingClientRect():null;
   let displayBox=r?{x:r.left*deviceDensity,y:r.top*deviceDensity,w:r.width*deviceDensity,h:r.height*deviceDensity}:box;
   if(r&&gpuSnap){
    const x=Math.round(r.left*deviceDensity),y=Math.round(r.top*deviceDensity);
    displayBox={x,y,w:Math.round(r.right*deviceDensity)-x,h:Math.round(r.bottom*deviceDensity)-y};
   }
   return {el,o,box,displayBox,z,order,eligible,rect:box?{left:box.x,top:box.y,right:box.x+box.w,bottom:box.y+box.h}:null};
  });
  // Hidden shadow and landing/dive surfaces have known future receiver
  // depths. Protect those positions even before the player activates them.
  const depth=id=>Number(getComputedStyle(document.getElementById('layered-'+id)).zIndex)||0;
  const barriers=[...stage.querySelectorAll('.layered-object-shadow[data-receiver]')].map(el=>depth(el.dataset.receiver));
  for(const id of ['sofa','pond-frog','spillway'])if(document.getElementById('layered-'+id))barriers.push(depth(id)+1);
  for(const z of barriers)layers.push({z,order:Infinity,eligible:false,rect:null});
  layers.sort((a,b)=>a.z-b.z||a.order-b.order);
  eligibleCount=layers.filter(l=>l.eligible).length;
  let candidates=planStaticBatches(layers,{expanded:false,areaRatio:1.7});candidateCount=candidates.length;
  // Bound GPU context count and prioritize groups removing most surfaces.
  if(gpu)candidates=[...candidates].sort((a,b)=>b.length-a.length).slice(0,4);
  let gpuPixels=0;
  for(const members of candidates){
   let box=members.reduce((r,m)=>unionRect(r,m.displayBox),null);
   if(screenSpace){
    const x=Math.floor(box.x),y=Math.floor(box.y);
    box={x,y,w:Math.ceil(box.x+box.w)-x,h:Math.ceil(box.y+box.h)-y};
   }
   const area=box.w*box.h*drawDensity*drawDensity;
   if(area>(gpu?1000000:500000)||gpu&&gpuPixels+area>2000000)continue;
   const canvas=document.createElement('canvas'),ctx=gpu?null:canvas2D(canvas);
   canvas.width=box.w*drawDensity;canvas.height=box.h*drawDensity;
   canvas.dataset.liveBatch='true';canvas.dataset.members=members.map(m=>m.o.id).join(' ');
   canvas.setAttribute('aria-hidden','true');
   const display=screenSpace?{left:box.x/deviceDensity-stageRect.left+'px',top:box.y/deviceDensity-stageRect.top+'px',
      width:box.w/deviceDensity+'px',height:box.h/deviceDensity+'px'}:
     {left:box.x/W*100+'%',top:box.y/H*100+'%',width:box.w/W*100+'%',height:box.h/H*100+'%'};
   Object.assign(canvas.style,{position:'absolute',pointerEvents:'none',...display,zIndex:String(members[0].z)});
   if(screenSpace){canvas.dataset.screenOrigin=box.x+' '+box.y;canvas.dataset.screenDensity=String(deviceDensity);}
   const group={canvas,ctx,box,members:members.map(m=>({o:m.o,box:m.displayBox,visibility:m.el.style.visibility,imageRendering:getComputedStyle(m.el).imageRendering}))};
   if(gpu){
    group.gpuSurface=createGpuBatchSurface(canvas,group.members,box,()=>{gpuFailed=true;restore();});
    if(!group.gpuSurface)continue;
    canvas.dataset.gpuBatch='true';if(gpuSnap)canvas.dataset.gpuSnap='true';
   }
   if(!render(group)){group.gpuSurface?.dispose();continue;}
   if(gpu)gpuPixels+=area;
   members[0].el.before(canvas);
   for(const member of group.members){member.o.c.style.visibility='hidden';bySource.set(member.o.c,{group,box:member.box});}
   groups.push(group);
  }
  // Geometry changes (including nonmembers) invalidate adjacency; visibility
  // set by this subsystem is intentionally not part of the geometry key.
  const keys=new Map(objects.map(o=>[o.c,visualStyleKey(o.c)]));
  observer=new MutationObserver(entries=>{
   if(entries.some(e=>keys.get(e.target)!==visualStyleKey(e.target)))restore();
  });
  for(const o of objects)observer.observe(o.c,{attributes:true,attributeFilter:['style','hidden']});
  planned=true;stats();
 }
 let editor=stage.classList.contains('layout-editing'),foundation=stage.dataset.foundation;
 new MutationObserver(()=>{
  const next=stage.classList.contains('layout-editing'),raw=stage.dataset.foundation;
  if(next!==editor||raw!==foundation){editor=next;foundation=raw;restore();}
 }).observe(stage,{attributes:true,attributeFilter:['class','data-foundation']});
 stage.addEventListener('layered-layout-change',restore);
 document.addEventListener('input',restore);
 window.addEventListener('resize',restore);
 if(screenSpace)window.addEventListener('scroll',restore,true);
 stage.liveBatchStats=()=>({groups:groups.length,members:bySource.size,paints,copies,copiedPixels,paintedPixels,sparse,screenSpace,gpu,gpuSnap,eligible:eligibleCount,candidates:candidateCount,planned,gpuStats:groups.map(g=>g.gpuSurface?.stats()).filter(Boolean)});
 stats();
 return {
  beforeHide(o){if(bySource.has(o.c))restore();},
  update(ms){
   if(planned||gpuFailed||document.hidden||gpu&&performance.now()-lastInput<350||stage.classList.contains('layout-editing')||
     stage.dataset.foundation!=='raw'||!stage.hasAttribute('data-room-painted')||
     stage.dataset.furnitureReady!=='true'||!stage.querySelector('#arched-kitchen'))return;
   if(firstReady===null)firstReady=ms;
   if(ms>=Math.max(retryAt,firstReady+1000))plan();
  }
 };
}
