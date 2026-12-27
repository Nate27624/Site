import {onVisualPaint,registerVisualSurface,notifyVisualPaint} from '../../engine/render/visual-paint-signal.js';
import {planStaticPlanePass} from '../../engine/render/static-plane-dirty-plan.js';
import {runtimeOptions} from '../../app/runtime-options.js';
import {isSceneV2} from '../../engine/render/scene-v2/profile.js';
import {canvas2D} from "../../engine/render/canvas-context.js";
import {unionBoxes,planBistroRuns,artRotation,rotationEnvelope} from './bistro-composite-plan.js';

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
export const shouldUseNativeBistro=(mode,failure,kitchen)=>mode==='native-fallback'&&kitchen==='settled'&&typeof failure==='string'&&failure.length>0;
export function createBistroComposite({kitchen,stage,dynamic,rotating,fallbackOnly=isSceneV2(runtimeOptions.batch)}){
 const all=[...kitchen.children],dirtyMode=["bistro-dirty","bistro-dirty-static-lighting"].includes(runtimeOptions.measure);
 // The spill is last in the authored order. Preserve its independent CSS
 // opacity animation instead of repainting the full kitchen beneath it.
 const spill=dirtyMode&&all.at(-1)?.dataset.kitchenPart==="lantern-spill"?all.at(-1):null;
 const sources=spill?all.slice(0,-1):all;
 const noop={update(){}};
 if(!sources.length||sources.some(c=>!(c instanceof HTMLCanvasElement)||!Array.isArray(c.atlasBox)))return noop;
 const originalVisibility=new Map(sources.map(c=>[c,c.style.visibility]));
 let surface=null,ctx=null,runs=[],box=null,scaleX=1,scaleY=1,lastInput=-Infinity,failed=false,suspended=false;
 let copies=0,paints=0,retainedRuns=0,retainedMembers=0,dirtyPixels=0,fullFrames=0,skips=0;
 const changed=new Set(),angles=new Map(),hiddenState=new Map();
 if(dirtyMode)onVisualPaint(el=>{if(surface&&sources.includes(el))changed.add(el);});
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
  surface?.remove();surface=null;ctx=null;runs=[];changed.clear();angles.clear();hiddenState.clear();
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
  if(dirtyMode)registerVisualSurface(surface);
  surface.dataset.bistroComposite='true';surface.setAttribute('aria-hidden','true');
  Object.assign(surface.style,{position:'absolute',pointerEvents:'none',left:(box[0]-42)/488*100+'%',top:(box[1]-118)/388*100+'%',width:box[2]/488*100+'%',height:box[3]/388*100+'%'});
  runs=planBistroRuns(sources,dynamic).map(run=>{
   if(!run.retained){const c=run.sources[0],b=rotating.has(c)?rotationEnvelope(c.atlasBox,sourcePivot(c),scaleX,scaleY):c.atlasBox;return {...run,box:b};}
   const b=unionBoxes(run.sources.map(c=>c.atlasBox)),tile=makeCanvas(b),g=canvas2D(tile);
   for(const c of run.sources)drawSource(g,c,b[0],b[1]);
   return {...run,box:b,tile};
  });
  retainedRuns=runs.filter(r=>r.retained).length;retainedMembers=runs.filter(r=>r.retained).reduce((n,r)=>n+r.sources.length,0);
  render();if(spill)spill.before(surface);else kitchen.append(surface);
  for(const c of sources){angles.set(c,c.style.rotate);hiddenState.set(c,c.hidden);}
  changed.clear();
  for(const c of sources)c.style.visibility='hidden';
  kitchen.dataset.bistroCompositeMembers=String(sources.length);
 }
 function render(dirty=null){
  if(!ctx)return;
  let indices=runs.map((_,i)=>i),plan=null;
  if(dirtyMode){
   const commands=runs.map(run=>({box:[run.box[0]-box[0],run.box[1]-box[1],run.box[2],run.box[3]]}));
   plan=planStaticPlanePass({width:surface.width,height:surface.height,commands,dirty});
   if(!plan.rects.length){skips++;return;}
   indices=plan.indices;
   ctx.save();ctx.beginPath();for(const r of plan.rects)ctx.rect(...r);ctx.clip();
  }
  ctx.clearRect(0,0,surface.width,surface.height);
  for(const i of indices){const run=runs[i];
   if(run.retained){ctx.drawImage(run.tile,run.box[0]-box[0],run.box[1]-box[1]);copies++;}
   else drawSource(ctx,run.sources[0],box[0],box[1]);
  }
  if(plan){ctx.restore();dirtyPixels+=plan.pixels;if(plan.full)fullFrames++;notifyVisualPaint(surface,plan.rects);}
  paints++;
 }
 function updateDirty(){
  for(const c of sources){
   if(rotating.has(c)&&angles.get(c)!==c.style.rotate){angles.set(c,c.style.rotate);changed.add(c);}
   if(hiddenState.get(c)!==c.hidden){hiddenState.set(c,c.hidden);changed.add(c);}
  }
  if(!changed.size){skips++;return;}
  if([...changed].some(c=>!dynamic.has(c))){failed=true;restore();return;}
  const dirty=[...changed].map(c=>{const b=rotating.has(c)?rotationEnvelope(c.atlasBox,sourcePivot(c),scaleX,scaleY):c.atlasBox;return [b[0]-box[0],b[1]-box[1],b[2],b[3]]});
  changed.clear();render(dirty);
 }
 const permitted=()=>!fallbackOnly||stage.dataset.kitchenPresentation==='settled'&&shouldUseNativeBistro(stage.dataset.sceneV2,stage.sceneV2Stats?.().failure,stage.dataset.kitchenPresentation);
 let readyAt=null;
 function update(now){
  if(failed||suspended)return;
  if(stage.classList.contains('layout-editing')||!permitted()){if(surface)restore();readyAt=null;return;}
  if(surface){try{if(dirtyMode)updateDirty();else render()}catch{failed=true;restore();}return;}
  if(stage.dataset.scenePainted!=='true'||document.hidden)return;
  if(readyAt===null)readyAt=now;
  if(now>=readyAt+600&&now-lastInput>=350)try{rebuild()}catch{failed=true;restore();}
 }
 for(const event of ['pointermove','pointerdown','keydown'])window.addEventListener(event,()=>{lastInput=performance.now();},{passive:true});
 new ResizeObserver(()=>{if(surface){restore();readyAt=null;}}).observe(kitchen);
 stage.addEventListener('layered-layout-change',()=>{if(surface)restore();readyAt=null;});
 new MutationObserver(()=>{if(surface&&(stage.classList.contains('layout-editing')||!permitted())){restore();readyAt=null;}}).observe(stage,{attributes:true,attributeFilter:['class','data-scene-v2','data-kitchen-presentation']});
 kitchen.bistroCompositeStats=()=>({members:surface?sources.length:0,retainedRuns,retainedMembers,copies,paints,failed,box,dirtyMode,dirtyPixels,fullFrames,skips,nativeSpill:!!spill});
 if(dirtyMode)kitchen.bistroCompositeFullPaintProof=()=>render(null);
 kitchen.bistroCompositeInspectNative=()=>{suspended=true;restore();};
 return {update};
}
