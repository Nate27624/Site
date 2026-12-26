import {captureStacking,planPresentationBand,presentationGroups,surfaceSignature} from './presentation-planning.js';
import {createBandTarget,discardBandTarget,publishBand} from './presentation-paint.js';
import {alignBandPhase} from './band-phase.js';

const settledKitchen=new Set(['settled','canvas','direct','partial','fallback']);
const ownTarget=el=>el.nodeType===1&&(el.hasAttribute('data-coherent-band')||el.hasAttribute('data-world-band'));
const counters=()=>({plans:0,restores:0,frames:0,sourceDraws:0,replayDraws:0,damagePixels:0,fullFallbacks:0});
export function createCoherentPresentation({stage,objects,includeWorld=false,progressive=false,projected=false,phase=false}){
 const records=new Map(objects.map(o=>[o.id,o]));
 const candidates=presentationGroups.filter(g=>g.kind==='same-box'||includeWorld)
  .map(g=>({...g,members:g.ids.map(id=>records.get(id)),active:null,dirty:false,needsPlan:true,failed:false,
   revisions:new Map(g.ids.map(id=>[id,0])),counts:counters()}));
 const byId=new Map(candidates.flatMap(g=>g.ids.map(id=>[id,g])));
 let stacking=null,readyAt=null,lastPlan=-Infinity;
 function restore(g){
  const a=g.active;
  if(a){
   g.active=null;
   for(const [o,opacity] of a.saved)if(o.c.style.opacity==='0')o.c.style.opacity=opacity;
   a.restorePhase?.(performance.now());discardBandTarget(a);g.counts.restores++;
  }
  g.needsPlan=true;
 }
 function invalidate(){
  stacking=null;
  for(const g of candidates)restore(g);
 }
 function rejectContext(g){
  g.failed=true;restore(g);
 }
 function prepare(g,ms){
  g.needsPlan=false;g.counts.plans++;
  stacking??=captureStacking(stage);
  const plan=planPresentationBand({stage,group:g,stacking,dpr:globalThis.devicePixelRatio||1});
  if(!plan)return;
  const target=createBandTarget(plan,g,()=>rejectContext(g),{projected});
  if(!target){g.failed=true;return;}
  g.active={...target,restorePhase:phase&&g.kind==='world'?alignBandPhase(plan.sorted,ms):null,saved:plan.sorted.map(o=>[o,o.c.style.opacity]),signatures:plan.sorted.map(o=>surfaceSignature(o.c))};
  g.dirty=true;
 }
 function paint(g){
  const a=g.active;if(!a||!g.dirty)return;
  try{
   const delta=publishBand(a,g.revisions);
   for(const [k,n] of Object.entries(delta))g.counts[k]+=n;
   // The original source owns alpha hit tests and editor registration.
   // Suppress only its browser presentation, never the source canvas.
   for(const o of a.plan.sorted)if(o.c.style.opacity!=='0')o.c.style.opacity='0';
   g.dirty=false;
  }catch{rejectContext(g);}
 }
 for(const g of candidates)for(const o of g.members.filter(Boolean)){
  new MutationObserver(()=>{
   const a=g.active;
   if(a&&(o.c.hidden||surfaceSignature(o.c)!==a.signatures[a.plan.sorted.indexOf(o)]||o.c.style.opacity!=='0'))restore(g);
   else if(!a)g.needsPlan=true;
  }).observe(o.c,{attributes:true,attributeFilter:['style','class','hidden','width','height']});
  o.c.addEventListener('contextlost',()=>restore(g));
  o.c.addEventListener('contextrestored',()=>{g.needsPlan=true;g.dirty=true;});
 }
 // A new or z-changing native layer is a hard barrier even if currently
 // hidden. Watch direct children only; ignore frequent pointer position
 // and opacity mutations unless their actual stacking level changes.
 const nativeZ=new WeakMap(),nativeInline=new WeakMap();
 const zOf=el=>{const z=getComputedStyle(el).zIndex;return z==='auto'?0:Number(z);};
 function changedStacking(el,oldZ,newZ){
  if(oldZ===newZ)return;
  stacking=null;
  for(const g of candidates){
   const a=g.active;
   if(a&&!a.plan.sorted.some(o=>o.c===el)&&[oldZ,newZ].some(z=>Number.isFinite(z)&&z>=a.plan.zMin&&z<=a.plan.zMax))restore(g);
   if(!g.active)g.needsPlan=true;
  }
 }
 const nativeWatcher=new MutationObserver(changes=>{
  for(const m of changes){
   const el=m.target;
   if(el.parentElement!==stage||ownTarget(el))continue;
   const inlineZ=el.style.zIndex;
   if(m.attributeName==='style'&&nativeInline.get(el)===inlineZ)continue;
   const oldZ=nativeZ.get(el),newZ=zOf(el);
   nativeInline.set(el,inlineZ);nativeZ.set(el,newZ);changedStacking(el,oldZ,newZ);
  }
 });
 function watchNative(el,knownZ){
  if(el.nodeType!==1||ownTarget(el))return;
  const z=knownZ??zOf(el);nativeZ.set(el,z);nativeInline.set(el,el.style.zIndex);
  nativeWatcher.observe(el,{attributes:true,attributeFilter:['style','class']});
  if(knownZ===undefined)changedStacking(el,undefined,z);
 }
 // Attach observers only after the scene is ready; ordinary startup
 // stays on the original source presentation.
 let watching=false;
 function watchStage(){
  if(watching)return;watching=true;
  stacking=captureStacking(stage);
  for(const {el,z} of stacking)watchNative(el,z);
  new MutationObserver(changes=>{
   for(const m of changes){
    for(const el of m.removedNodes)if(el.nodeType===1&&!ownTarget(el))changedStacking(el,nativeZ.get(el),undefined);
    for(const el of m.addedNodes)watchNative(el);
   }
  }).observe(stage,{childList:true});
 }
 stage.addEventListener('layered-layout-change',invalidate);
 globalThis.addEventListener('resize',invalidate);
 let stageClass=[...stage.classList].filter(k=>k!=='player-active').sort().join(' ');
 new MutationObserver(()=>{
  const current=[...stage.classList].filter(k=>k!=='player-active').sort().join(' ');
  if(current===stageClass)return;stageClass=current;
  if(stage.classList.contains('layout-editing'))invalidate();
  else{
   // Ancestor classes can change a descendant's CSS stacking (chart
   // glass, editing). Recheck only on a meaningful class epoch.
   if(watching)for(const el of stage.children){
    if(ownTarget(el))continue;const oldZ=nativeZ.get(el),newZ=zOf(el);
    nativeZ.set(el,newZ);changedStacking(el,oldZ,newZ);
   }
   for(const g of candidates)if(!g.active)g.needsPlan=true;
  }
 }).observe(stage,{attributes:true,attributeFilter:['class']});
 function stats(kind){
  const list=candidates.filter(g=>g.kind===kind),active=list.filter(g=>g.active),sum=k=>list.reduce((n,g)=>n+g.counts[k],0);
  const pixels=active.reduce((n,g)=>n+g.active.plan.width*g.active.plan.height,0);
  const common={groups:active.length,members:active.reduce((n,g)=>n+g.active.plan.sorted.length,0),plans:sum('plans'),restores:sum('restores')};
  return kind==='same-box'?{...common,draws:sum('frames'),pixels}:{...common,targetPixels:pixels,frames:sum('frames'),sourceDraws:sum('sourceDraws'),replayDraws:sum('replayDraws'),cachePixels:active.reduce((n,g)=>n+(g.active.cache?.pixels??0),0),cachedPlans:active.reduce((n,g)=>n+(g.active.planner?.stats().cachedPlans??0),0),damagePixels:sum('damagePixels'),fullFallbacks:sum('fullFallbacks')};
 }
 stage.coherentPresentationStats=()=>stats('same-box');
 if(includeWorld)stage.worldBandStats=()=>stats('world');
 return {
  beforeHide(o){const g=byId.get(o.id);if(g)restore(g);},
  beforePaint(o){const g=byId.get(o.id);if(g){g.revisions.set(o.id,g.revisions.get(o.id)+1);g.dirty=true;}},
  update(ms=performance.now()){
   const ready=stage.dataset.scenePainted==='true',editing=stage.classList.contains('layout-editing');
   if(!ready||editing)return;
   if(!progressive||settledKitchen.has(stage.dataset.kitchenPresentation)){
    if(readyAt===null)readyAt=ms;
    watchStage();
   }
   let canPlan=readyAt!==null&&(!progressive||ms-readyAt>=150&&ms-lastPlan>=120);
   for(const g of candidates){
    if(canPlan&&!g.active&&g.needsPlan&&!g.failed){
     prepare(g,ms);lastPlan=ms;if(progressive)canPlan=false;
    }
    if(g.active)paint(g);
   }
   const same=String(candidates.filter(g=>g.active&&g.kind==='same-box').length);
   if(stage.dataset.coherentBands!==same)stage.dataset.coherentBands=same;
   if(includeWorld){
    const world=String(candidates.filter(g=>g.active&&g.kind==='world').length);
    if(stage.dataset.worldBands!==world)stage.dataset.worldBands=world;
   }
  }
 };
}
