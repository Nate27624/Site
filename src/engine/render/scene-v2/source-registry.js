import {isRegisteredVisual,onVisualPaint} from '../visual-paint-signal.js';

// Migration boundary: the complete upper scene (above the waterfall,
// below the native foreground rail/UI/player). Kitchen and water remain
// explicit lower-scene barriers until their leaf sprites join this atlas.
const LOW=330,HIGH=1190;
const drawable=el=>el.tagName==='IMG'||el.tagName==='CANVAS';
const numericZ=s=>s.zIndex==='auto'?0:Number(s.zIndex);
const dimensions=el=>el.tagName==='IMG'?[el.naturalWidth,el.naturalHeight]:[el.width,el.height];
const ready=el=>el.tagName!=='IMG'||el.complete&&el.naturalWidth>0;
function quad(rect,stage,width,height,style,el){
 const sx=width/stage.width,sy=height/stage.height;
 let corners=[[rect.left,rect.top],[rect.right,rect.top],[rect.left,rect.bottom],[rect.right,rect.bottom]];
 // Direct authored quads are normally axis-aligned. Preserve the editor's
 // 2D rotation and an animated item's scale/position without re-rasterizing.
 if(style.transform&&style.transform!=='none'){
  const m=new globalThis.DOMMatrixReadOnly(style.transform);
  if(m.is2D&&(Math.abs(m.b)>.00001||Math.abs(m.c)>.00001)){
   const w=parseFloat(style.width)||el.offsetWidth,h=parseFloat(style.height)||el.offsetHeight;
   const transformed=[[0,0],[w,0],[0,h],[w,h]].map(([x,y])=>[m.a*x+m.c*y,m.b*x+m.d*y]);
   const left=Math.min(...transformed.map(p=>p[0])),top=Math.min(...transformed.map(p=>p[1]));
   corners=transformed.map(([x,y])=>[rect.left+x-left,rect.top+y-top]);
  }
 }
 return corners.flatMap(([x,y])=>[(x-stage.left)*sx,(y-stage.top)*sy]);
}
const same=(a,b)=>a&&b&&a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<.0001);
export function createSceneSourceRegistry({stage,width,height}){
 const records=[],byElement=new Map(),pending=new Set(),unregistered=[],animations=new Set();
 let stageRect=stage.getBoundingClientRect(),serial=0,geometrySerial=0,rebuild=false,active=false,scanUntil=-Infinity;
 let order=0;
 function read(el,initial){
  const style=getComputedStyle(el),z=numericZ(style),[w,h]=dimensions(el);
  const r=byElement.get(el),inRange=Number.isFinite(z)&&z>=LOW&&z<=HIGH;
  const alpha=initial?Number(style.opacity):el.style.opacity!==''?Number(el.style.opacity):r.originalAlpha;
  const visible=inRange&&!el.hidden&&ready(el)&&style.display!=='none'&&style.visibility!=='hidden'&&alpha>0;
  const geometry=quad(el.getBoundingClientRect(),stageRect,width,height,style,el);
  return {z,inRange,visible,alpha:Number.isFinite(alpha)?Math.max(0,Math.min(1,alpha)):1,geometry,w,h};
 }
 for(const el of stage.children){
  if(!drawable(el))continue;
  const style=getComputedStyle(el),z=numericZ(style);
  if((z<LOW||z>HIGH)&&el.id!=='realm-cushion-deformation')continue;
  const [w,h]=dimensions(el);
  if(!w||!h)continue;
  const r={element:el,id:el.id||'scene-v2-'+order,order:order++,revision:0,originalAlpha:Number(style.opacity),...read(el,true)};
  records.push(r);byElement.set(el,r);
  if(el.tagName==='CANVAS'&&!isRegisteredVisual(el))unregistered.push(r);
 }
 function nativeVisibility(r){
  if(active&&r.inRange)r.element.setAttribute('data-scene-v2-source','');
  else r.element.removeAttribute('data-scene-v2-source');
 }
 function remeasure(r){
  const next=read(r.element,false);
  if(next.w!==r.w||next.h!==r.h){rebuild=true;return;}
  if(next.z!==r.z||next.visible!==r.visible||next.alpha!==r.alpha||next.inRange!==r.inRange||!same(next.geometry,r.geometry)){
   const changedRange=next.inRange!==r.inRange;
   Object.assign(r,next);serial++;geometrySerial++;
   if(changedRange)nativeVisibility(r);
  }
 }
 const observer=new MutationObserver(mutations=>{
  for(const m of mutations){
   const r=byElement.get(m.target);if(!r)continue;
   if(m.attributeName==='src'){r.revision++;serial++;}
   pending.add(r);
  }
 });
 const load=el=>{const r=byElement.get(el);if(r){r.revision++;serial++;pending.add(r);}};
 const imageLoads=[];
 for(const r of records){
  observer.observe(r.element,{attributes:true,attributeFilter:['style','hidden','src','class','width','height']});
  if(r.element.tagName==='IMG'){
   const fn=()=>load(r.element);r.element.addEventListener('load',fn);imageLoads.push([r.element,fn]);
  }
 }
 const stopPaint=onVisualPaint(el=>{
  const r=byElement.get(el);if(r){r.revision++;serial++;}
 });
 const children=new MutationObserver(changes=>{
  for(const m of changes)for(const el of [...m.addedNodes,...m.removedNodes]){
   if(el.nodeType!==1||!drawable(el)||el.id==='realm-v2-scene')continue;
   if(byElement.has(el)){rebuild=true;continue;}
   const z=numericZ(getComputedStyle(el));
   if(z>=LOW&&z<=HIGH)rebuild=true;
  }
 });
 children.observe(stage,{childList:true});
 function rescale(){stageRect=stage.getBoundingClientRect();for(const r of records)pending.add(r);serial++;}
 function interaction(){scanUntil=performance.now()+1200;}
 stage.addEventListener('pointerdown',interaction,true);
 stage.addEventListener('click',interaction,true);
 stage.addEventListener('layered-layout-change',rescale);
 globalThis.addEventListener('resize',rescale);
 return {
  records,
  poll(ms){
   // Observe only changed layout/visibility, not tens of independent
   // bounding boxes per pointer frame. During a click envelope sample
   // actual CSS/WAAPI animation geometry, then return to the cached scene.
   if(ms<scanUntil){
    for(const r of records)if(r.element.getAnimations().some(a=>a.playState==='running'))animations.add(r);
   }
   for(const r of animations){
    pending.add(r);
    if(!r.element.getAnimations().some(a=>a.playState==='running'))animations.delete(r);
   }
   for(const r of pending)remeasure(r);pending.clear();
   return rebuild;
  },
  touchUnregistered(){
   for(const r of unregistered)if(r.visible){r.revision++;serial++;}
  },
  activate(){active=true;for(const r of records)nativeVisibility(r);},
  dispose(){
   active=false;for(const r of records)nativeVisibility(r);
   observer.disconnect();children.disconnect();stopPaint();
   for(const [el,fn] of imageLoads)el.removeEventListener('load',fn);
   stage.removeEventListener('pointerdown',interaction,true);stage.removeEventListener('click',interaction,true);
   stage.removeEventListener('layered-layout-change',rescale);
   globalThis.removeEventListener('resize',rescale);
  },
  get serial(){return serial;},
  get geometrySerial(){return geometrySerial;},
  get count(){return records.filter(r=>r.inRange).length;},
  get visible(){return records.filter(r=>r.visible).length;}
 };
}
