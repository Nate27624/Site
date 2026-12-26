import {SCENE_WIDTH as W,SCENE_HEIGHT as H} from '../core/scene-space.js';
import {planStaticBatches} from './static-batch-plan.js';
import {isControlSurface} from './presentation-safety.js';

// Experimental DOM compositor: let the browser keep its own exact image
// sampling, but isolate a compact ordered run of canvas layers. A nested
// full-scene coordinate plane keeps original authored percentages and
// event geometry. Restore every original node before editing/visibility changes.
const excluded=new Set(['water','pond-frog','pond-turtle','lounge-beanbag','napping-cat','dome-lights','dome-crown','dome-harness','deck-underside','star-projector']);
const geometryKey=c=>[c.hidden,c.style.left,c.style.top,c.style.width,c.style.height,c.style.zIndex,c.style.transform,c.style.scale,c.style.rotate,c.style.opacity,c.style.filter,c.style.clipPath,c.style.maskImage,c.style.animation].join('|');
function artBox(c){
 const values=['left','top','width','height'].map((key,i)=>parseFloat(c.style[key])*(i%2?H:W)/100);
 if(values.some(v=>!Number.isFinite(v)||Math.abs(v-Math.round(v))>.01))return null;
 const [x,y,w,h]=values.map(Math.round);return x>=0&&y>=0&&w>0&&h>0&&x+w<=W&&y+h<=H?{x,y,w,h}:null;
}
export function createDomBatches({stage,objects,enabled}){
 const noop={beforePaint(){},beforeHide(){},update(){}};if(!enabled)return noop;
 const records=new Map(objects.map(o=>[o.c,o])),wrapped=new Map();
 let groups=[],observer=null,planned=false,retryAt=0,firstReady=null,lastInput=-Infinity,suspended=false;
 for(const e of ['pointermove','pointerdown','keydown'])window.addEventListener(e,()=>{lastInput=performance.now();},{passive:true});
 function stats(){stage.dataset.domBatchGroups=String(groups.length);stage.dataset.domBatchMembers=String(wrapped.size);}
 function restore(){
  observer?.disconnect();observer=null;
  for(const group of groups){
   for(const {source,placeholder} of group.members)placeholder.replaceWith(source);
   group.outer.remove();
  }
  groups=[];wrapped.clear();planned=false;firstReady=null;retryAt=performance.now()+800;stats();
 }
 function plan(){
  const entries=[...stage.children].map((el,order)=>{
   const style=getComputedStyle(el),o=records.get(el),box=o?artBox(el):null,z=Number(style.zIndex)||0;
   const eligible=!!(o&&box&&!o.parent&&!excluded.has(o.id)&&!isControlSurface(el)&&!el.hidden&&Number.isFinite(o.painted)&&
    style.visibility==='visible'&&style.opacity==='1'&&style.filter==='none'&&style.mixBlendMode==='normal'&&style.animationName==='none'&&
    style.clipPath==='none'&&style.maskImage==='none'&&(style.transform==='none'||style.transform==='matrix(1, 0, 0, 1, 0, 0)')&&
    (style.scale==='none'||style.scale==='1')&&style.rotate==='none'&&el.getAnimations().length===0);
   return {el,o,box,z,order,eligible,rect:box?{left:box.x,top:box.y,right:box.x+box.w,bottom:box.y+box.h}:null};
  });
  // Retain placement of dynamic overlays, including temporarily hidden ones.
  const depth=id=>Number(getComputedStyle(document.getElementById('layered-'+id)).zIndex)||0;
  const barriers=[...stage.querySelectorAll('.layered-object-shadow[data-receiver]')].map(el=>depth(el.dataset.receiver));
  for(const id of ['sofa','pond-frog','spillway'])if(document.getElementById('layered-'+id))barriers.push(depth(id)+1);
  for(const z of barriers)entries.push({z,order:Infinity,eligible:false,rect:null});
  entries.sort((a,b)=>a.z-b.z||a.order-b.order);
  const candidates=planStaticBatches(entries,{expanded:false,areaRatio:1.7}).sort((a,b)=>b.length-a.length).slice(0,6);
  for(const run of candidates){
   const boxes=run.map(m=>m.box),x=Math.max(0,Math.min(...boxes.map(b=>b.x))-1),y=Math.max(0,Math.min(...boxes.map(b=>b.y))-1),
    w=Math.min(W,Math.max(...boxes.map(b=>b.x+b.w))+1)-x,h=Math.min(H,Math.max(...boxes.map(b=>b.y+b.h))+1)-y;
   if(w*h>180000)continue;
   const outer=document.createElement('div'),inner=document.createElement('div');
   outer.dataset.domBatch='true';outer.dataset.members=run.map(m=>m.o.id).join(' ');outer.setAttribute('aria-hidden','true');
   Object.assign(outer.style,{position:'absolute',pointerEvents:'none',left:x/W*100+'%',top:y/H*100+'%',width:w/W*100+'%',height:h/H*100+'%',zIndex:String(run[0].z),contain:'layout paint',isolation:'isolate',transform:'translateZ(0)'});
   Object.assign(inner.style,{position:'absolute',left:-x/w*100+'%',top:-y/h*100+'%',width:W/w*100+'%',height:H/h*100+'%',pointerEvents:'none'});
   outer.append(inner);run[0].el.before(outer);
   const group={outer,members:[]};
   for(const m of run){
    const placeholder=document.createComment('realm-dom-batch-source');m.el.before(placeholder);inner.append(m.el);
    wrapped.set(m.el,group);group.members.push({source:m.el,placeholder});
   }
   groups.push(group);
  }
  const keys=new Map(objects.map(o=>[o.c,geometryKey(o.c)]));
  observer=new MutationObserver(entries=>{if(entries.some(e=>keys.get(e.target)!==geometryKey(e.target)))restore();});
  for(const o of objects)observer.observe(o.c,{attributes:true,attributeFilter:['style','hidden']});
  planned=true;stats();
 }
 let editor=stage.classList.contains('layout-editing'),foundation=stage.dataset.foundation;
 new MutationObserver(()=>{const a=stage.classList.contains('layout-editing'),b=stage.dataset.foundation;if(a!==editor||b!==foundation){editor=a;foundation=b;restore();}}).observe(stage,{attributes:true,attributeFilter:['class','data-foundation']});
 stage.addEventListener('layered-layout-change',restore);document.addEventListener('input',restore);window.addEventListener('resize',restore);
 stage.domBatchStats=()=>({planned,groups:groups.length,members:wrapped.size});stats();
 // Diagnostic only: capture original layers on the same settled page.
 stage.domBatchInspectNative=()=>{suspended=true;restore();};
 return {beforePaint(){},beforeHide(o){if(wrapped.has(o.c))restore();},update(ms){
  if(suspended||planned||document.hidden||performance.now()-lastInput<350||stage.classList.contains('layout-editing')||stage.dataset.foundation!=='raw'||!stage.hasAttribute('data-scene-painted'))return;
  if(firstReady===null)firstReady=ms;if(ms>=Math.max(retryAt,firstReady+1000))plan();
 }};
}
