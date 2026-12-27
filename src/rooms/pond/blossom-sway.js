import {requestSceneFrame,cancelSceneFrame} from '../../engine/animation/frame-dispatcher.js';
import {registerVisualSurface,notifyVisualPaint,registerVisualComposite,notifyVisualCompositeTransform} from '../../engine/render/visual-paint-signal.js';
import {runtimeOptions} from '../../app/runtime-options.js';
import {sceneV2Profile} from '../../engine/render/scene-v2/profile.js';
import {sceneInputPriority} from '../../engine/render/scene-v2/input-budget.js';
import {canvas2D} from "../../engine/render/canvas-context.js";
import {assetUrl} from "../../app/asset-url.js";
import {paintBlossomFrame,createBlossomCompositeParts} from "./blossom-composite.js";
export function mountBlossomSway({stage,lookup,reducedMotion}){
// Blossom clusters pivot at their own branch joints. Keep the original
// image element so editor bounds, occlusion and shadow sampling stay aligned.
const $=lookup,profile=sceneV2Profile(runtimeOptions.batch);
const tree=$('layered-blossom-tree'),treeMotion=$('layered-tree-sway-toggle');
const swayFrameCount=108,swayFrameMs=1000/15;
const sway=document.createElement('canvas'),brush=canvas2D(sway);
sway.id='layered-blossom-sway';registerVisualSurface(sway);sway.width=260;sway.height=241;sway.hidden=true;
sway.setAttribute('aria-hidden','true');
tree.after(sway);
let treeTimer=null,treeStep=0,treeStart=0,branches=null,loading=false,compositeParts=null,directActive=false,paintedStep=-1,nativePaints=0;
if(profile?.directComposites){
 registerVisualComposite(sway,{parts:()=>compositeParts,frame:()=>treeStep,setActive(active){
  if(directActive===active)return;directActive=active;
  // Reveal a fully current native source atomically on fallback.
  if(!active&&!sway.hidden)ensureSwayFrame();
 }});
 tree.ensureSwayFrame=ensureSwayFrame;
 tree.retainedSwayStats=()=>({directActive,nativePaints,pose:treeStep,paintedStep});
}
sway.addEventListener('contextrestored',()=>{paintedStep=-1;if(!sway.hidden&&!directActive)ensureSwayFrame();});
const sheet=new Image();
function alignTree(){
 // Editor placement and depth ordering remain owned by the original image.
 sway.style.cssText=tree.style.cssText;
 Object.assign(sway.style,{position:'absolute',pointerEvents:'none',visibility:'visible'});
}
function ensureSwayFrame(){
 if(!branches||paintedStep===treeStep)return;
 paintBlossomFrame(brush,sheet,branches,treeStep);paintedStep=treeStep;nativePaints++;
}
function showTreeFrame(index){
 if(!directActive)ensureSwayFrame();
 tree.dataset.swayFrame=String(index);
 tree.dispatchEvent(new Event('sway-frame'));
 if(directActive)notifyVisualCompositeTransform(sway);else notifyVisualPaint(sway);
}
function syncTreeSway(){
 const active=treeMotion.checked&&!reducedMotion.matches&&!tree.hidden&&!document.hidden&&!stage.classList.contains('layout-editing');
 if(!active){
  if(treeTimer!==null){
   cancelSceneFrame(treeTimer);treeTimer=null;sway.hidden=true;
   tree.style.removeProperty('visibility');tree.swayCanvas=null;
   tree.dispatchEvent(new Event('sway-frame'));
  }
  tree.dataset.swayPlaying='false';return;
 }
 if(!branches){prepareTreeSway();return}
 if(treeTimer!==null)return;
 alignTree();tree.style.visibility='hidden';sway.hidden=false;tree.swayCanvas=sway;
 showTreeFrame(treeStep);tree.dataset.swayPlaying='true';
 treeStart=performance.now()-treeStep*swayFrameMs;
 let lastTick=performance.now(),lastPaint=lastTick;
 function tick(now){
  const priority=sceneInputPriority(stage,profile,now);
  if(priority.holdAmbient&&!profile?.ambientContinuity){treeStart+=Math.max(0,now-lastTick);lastTick=now;treeTimer=requestSceneFrame(tick);return;}
  lastTick=now;
  const step=Math.floor(Math.max(0,now-treeStart)/swayFrameMs)%swayFrameCount;
  const period=profile?.ambientContinuity&&priority.holdAmbient?180:swayFrameMs;
  if(step!==treeStep&&(!profile?.ambientContinuity||!priority.holdAmbient||now-lastPaint>=period-.4)){treeStep=step;lastPaint=now;showTreeFrame(step)}
  treeTimer=requestSceneFrame(tick);
 }
 treeTimer=requestSceneFrame(tick);
}
async function prepareTreeSway(){
 if(loading)return;
 loading=true;
 try{
  sheet.src=assetUrl('layered/blossom-branches.png','1');
  const [data]=await Promise.all([fetch(assetUrl('layered/blossom-motion.json','1')).then(r=>r.json()),sheet.decode()]);
  if(sheet.naturalWidth!==1040||sheet.naturalHeight!==964||data.length!==12||!data.every(b=>b[2].length===108))throw Error('Invalid blossom atlas');
  branches=data;
  if(profile?.directComposites)try{compositeParts=createBlossomCompositeParts(sheet,branches);}catch(error){console.warn('Using native blossom texture',error);}
  tree.dataset.swayFrameCount=String(swayFrameCount);tree.dataset.swayReady='true';
 }catch(e){tree.dataset.swayReady='false';console.warn('Using still blossom tree',e);return}
 finally{loading=false}
 syncTreeSway();
}
new MutationObserver(alignTree).observe(tree,{attributes:true,attributeFilter:['style']});
new MutationObserver(syncTreeSway).observe(tree,{attributes:true,attributeFilter:['hidden']});
new MutationObserver(syncTreeSway).observe(stage,{attributes:true,attributeFilter:['class']});
treeMotion.addEventListener('input',syncTreeSway);
reducedMotion.addEventListener('change',syncTreeSway);
document.addEventListener('visibilitychange',syncTreeSway);
syncTreeSway();
}
