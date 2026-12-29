import {runtimeOptions} from '../../app/runtime-options.js';
import {isSceneV2,permanentNativePresentation,sceneV2Profile} from '../../engine/render/scene-v2/profile.js';
import {canvas2D} from "../../engine/render/canvas-context.js";
import {unionBoxes,planBistroRuns,artRotation,rotationEnvelope} from './bistro-composite-plan.js';
import {onVisualPaint} from '../../engine/render/visual-paint-signal.js';
import {planStaticPlanePass} from '../../engine/render/static-plane-dirty-plan.js';

// One logical-pixel presentation surface for the bistro. The independent
// source canvases retain their authoritative paint pixels and hit geometry.
// Immutable contiguous runs are cached once; moving sources retain their
// exact authored insertion order, rotation pivot and opacity. This remains
// an opt-in experiment until matched screenshots and frame pacing pass.
// Never put the coherent native presentation under an active/priming
// whole-scene renderer. An actual failure is terminal for the scene
// renderer; a temporary resize/editor fallback is not sufficient.
// Wait until legacy native artwork has completed settlement before
// adding a new animated composite, so installation cannot compete.
export const shouldUseNativeBistro=(mode,failure,kitchen)=>kitchen==='settled'&&permanentNativePresentation(mode,typeof failure==='string'?failure:null);
export function createBistroComposite({kitchen,stage,dynamic,rotating,fallbackOnly=isSceneV2(runtimeOptions.batch)}){
 const sources=[...kitchen.children];
 const noop={update(){}};
 if(!sources.length||sources.some(c=>!(c instanceof HTMLCanvasElement)||!Array.isArray(c.atlasBox)))return noop;
 // The final lantern spill is already a compositable CSS-opacity animation.
 // Keep that authored layer independent rather than clearing/recomposing
 // the entire bistro whenever its opacity changes. No extra backing store.
 const spill=sceneV2Profile(runtimeOptions.batch)?.bistroDamage&&sources.at(-1)?.dataset.kitchenPart==='lantern-spill'?sources.at(-1):null;
 const baseSources=spill?sources.slice(0,-1):sources;
 const originalVisibility=new Map(sources.map(c=>[c,c.style.visibility]));
 const changed=new Set(),keys=new Map();
 if(spill)onVisualPaint(c=>{if(surface&&dynamic.has(c)&&c!==spill)changed.add(c);});
 let commands=[],dirtyPixels=0,fullFrames=0,skippedFrames=0;
 const sourceKey=c=>[c.hidden,c.style.rotate,c.style.transformOrigin].join('|');
 let surface=null,ctx=null,runs=[],box=null,scaleX=1,scaleY=1,lastInput=-Infinity,failed=false,suspended=false;
 let copies=0,paints=0,retainedRuns=0,retainedMembers=0;
 const dims=()=>{const r=kitchen.getBoundingClientRect();return [r.width/488,r.height/388]};
 // An origin of exactly 0% is a valid pivot, unlike a missing declaration.
 function sourcePivot(c){
  const [x,y,w,h]=c.atlasBox,[u,v]=c.style.transformOrigin.split(' ').map(parseFloat);
  return [x+w*(Number.isFinite(u)?u:50)/100,y+h*(Number.isFinite(v)?v:50)/100];
 }
 function drawSource(g,c,ox,oy){
  const [x,y,w,h]=c.atlasBox;
  if(c.hidden)return;
  const angle=rotating.has(c)?parseFloat(c.style.rotate)||0:0;
  g.save();g.translate(-ox,-oy);
  if(angle){const [px,py]=sourcePivot(c);g.transform(...artRotation(angle,scaleX,scaleY,px,py));}
  if(c.dataset.kitchenPart==='lantern-spill')g.globalAlpha=Number(getComputedStyle(c).opacity)||0;
  g.drawImage(c,x,y,w,h);g.restore();copies++;
 }
 function makeCanvas(b){
  const c=document.createElement('canvas');c.width=b[2];c.height=b[3];return c;
 }
 function restore(){
  surface?.remove();surface=null;ctx=null;runs=[];commands=[];keys.clear();changed.clear();
  for(const c of sources){const old=originalVisibility.get(c);if(old)c.style.visibility=old;else c.style.removeProperty('visibility');}
  kitchen.dataset.bistroCompositeMembers='0';
 }
 function rebuild(){
  if(stage.classList.contains('layout-editing')||failed||suspended)return;
  [scaleX,scaleY]=dims();if(!(scaleX>0&&scaleY>0))return;
  if(sources.some(c=>!c.isConnected||c.parentElement!==kitchen)){failed=true;return;}
  // Unsupported CSS effects cannot silently change the authored art.
  for(const c of sources){
   const style=getComputedStyle(c);
   if(style.filter!=='none'||style.mixBlendMode!=='normal'||style.transform!=='none'||style.clipPath!=='none'||style.maskImage!=='none'||
      (!rotating.has(c)&&style.rotate!=='none'&&parseFloat(style.rotate)!==0)||
      (c.dataset.kitchenPart!=='lantern-spill'&&(style.animationName!=='none'||style.opacity!=='1'))){failed=true;return;}
  }
  box=unionBoxes(sources.map(c=>rotating.has(c)?rotationEnvelope(c.atlasBox,sourcePivot(c),scaleX,scaleY):c.atlasBox));
  if(box[2]*box[3]>500000||box[2]<=0||box[3]<=0){failed=true;return;}
  surface=makeCanvas(box);ctx=canvas2D(surface);
  if(!ctx){surface=null;failed=true;return;}
  const owned=surface;owned.addEventListener('contextlost',()=>{if(surface===owned){failed=true;restore();}},{once:true});
  surface.dataset.bistroComposite='true';surface.setAttribute('aria-hidden','true');
  Object.assign(surface.style,{position:'absolute',pointerEvents:'none',left:(box[0]-42)/488*100+'%',top:(box[1]-118)/388*100+'%',width:box[2]/488*100+'%',height:box[3]/388*100+'%'});
  runs=planBistroRuns(baseSources,dynamic).map(run=>{
   if(!run.retained)return run;
   const b=unionBoxes(run.sources.map(c=>c.atlasBox)),tile=makeCanvas(b),g=canvas2D(tile);
   for(const c of run.sources)drawSource(g,c,b[0],b[1]);
   return {...run,box:b,tile};
  });
  retainedRuns=runs.filter(r=>r.retained).length;retainedMembers=runs.filter(r=>r.retained).reduce((n,r)=>n+r.sources.length,0);
  if(spill){
   commands=runs.map(run=>{
    const source=run.sources[0],b=run.retained?run.box:rotating.has(source)?rotationEnvelope(source.atlasBox,sourcePivot(source),scaleX,scaleY):source.atlasBox;
    return {box:[b[0]-box[0],b[1]-box[1],b[2],b[3]]};
   });
   for(const c of baseSources)if(dynamic.has(c))keys.set(c,sourceKey(c));
  }
  render(true);
  if(spill)kitchen.insertBefore(surface,spill);else kitchen.append(surface);
  for(const c of baseSources)c.style.visibility='hidden';
  kitchen.dataset.bistroCompositeMembers=String(sources.length);
 }
 function drawRun(run){
  if(run.retained){ctx.drawImage(run.tile,run.box[0]-box[0],run.box[1]-box[1]);copies++;}
  else drawSource(ctx,run.sources[0],box[0],box[1]);
 }
 function render(full=false){
  if(!ctx)return;
  if(!spill||full){
   ctx.clearRect(0,0,surface.width,surface.height);
   for(const run of runs)drawRun(run);
   fullFrames++;dirtyPixels+=surface.width*surface.height;paints++;changed.clear();return;
  }
  // Dirty source notifications and authored transform/visibility changes
  // invalidate only their conservative logical-pixel envelopes. The same
  // existing composite and static run caches remain the only backing.
  for(const c of baseSources)if(dynamic.has(c)){
   const key=sourceKey(c);if(keys.get(c)!==key){keys.set(c,key);changed.add(c);}
  }
  if(!changed.size){skippedFrames++;return;}
  const dirty=runs.flatMap((run,i)=>!run.retained&&changed.has(run.sources[0])?[commands[i].box]:[]);
  changed.clear();
  const pass=planStaticPlanePass({width:surface.width,height:surface.height,commands,dirty,pad:2});
  if(!pass.rects.length){skippedFrames++;return;}
  ctx.save();
  try{
   ctx.beginPath();for(const b of pass.rects)ctx.rect(...b);ctx.clip();
   ctx.clearRect(0,0,surface.width,surface.height);
   for(const i of pass.indices)drawRun(runs[i]);
  }finally{ctx.restore();}
  dirtyPixels+=pass.pixels;if(pass.full)fullFrames++;paints++;
 }
 const permitted=()=>!fallbackOnly||stage.dataset.kitchenPresentation==='settled'&&shouldUseNativeBistro(stage.dataset.sceneV2,stage.sceneV2Stats?.().failure,stage.dataset.kitchenPresentation);
 let readyAt=null;
 function update(now){
  if(failed||suspended)return;
  if(stage.classList.contains('layout-editing')||!permitted()){if(surface)restore();readyAt=null;return;}
  if(surface){try{render()}catch{failed=true;restore();}return;}
  if(stage.dataset.scenePainted!=='true'||document.hidden)return;
  if(readyAt===null)readyAt=now;
  if(now>=readyAt+600&&now-lastInput>=350)try{rebuild()}catch{failed=true;restore();}
 }
 for(const event of ['pointermove','pointerdown','keydown'])window.addEventListener(event,()=>{lastInput=performance.now();},{passive:true});
 new ResizeObserver(()=>{if(surface){restore();readyAt=null;}}).observe(kitchen);
 stage.addEventListener('layered-layout-change',()=>{if(surface)restore();readyAt=null;});
 new MutationObserver(()=>{if(surface&&(stage.classList.contains('layout-editing')||!permitted())){restore();readyAt=null;}}).observe(stage,{attributes:true,attributeFilter:['class','data-scene-v2','data-kitchen-presentation']});
 kitchen.bistroCompositeStats=()=>({members:surface?sources.length:0,retainedRuns,retainedMembers,copies,paints,failed,box,damage:!!spill,splitSpill:!!spill,dirtyPixels,fullFrames,skippedFrames});
 if(spill){
  // Explicit offline diagnostic only: compare partial backing pixels against
  // a same-pose full replay, then compare the CSS spill to flat presentation.
  kitchen.bistroDamagePixelProof=()=>{
   const before=ctx.getImageData(0,0,surface.width,surface.height).data;
   render(true);
   const after=ctx.getImageData(0,0,surface.width,surface.height).data;
   let changed=0,max=0;for(let i=0;i<before.length;i++){const v=Math.abs(before[i]-after[i]);if(v)changed++;max=Math.max(max,v);}
   return {changed,max,channels:before.length};
  };
  kitchen.bistroDamageFlatProof=()=>{
   if(!surface)throw Error('Bistro not active');render(true);drawSource(ctx,spill,box[0],box[1]);spill.style.visibility='hidden';
  };
 }
 kitchen.bistroCompositeInspectNative=()=>{suspended=true;restore();};
 return {update};
}
