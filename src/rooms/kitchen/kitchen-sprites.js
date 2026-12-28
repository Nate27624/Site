import {installKitchenStaticPlates} from './kitchen-static-plates.js';
import {registerVisualSurface,notifyVisualPaint} from '../../engine/render/visual-paint-signal.js';
import {requestSceneFrame} from '../../engine/animation/frame-dispatcher.js';
import {runtimeOptions,requestedRuntimeOptions} from '../../app/runtime-options.js';
import {sceneV2Profile,permanentNativeStage} from '../../engine/render/scene-v2/profile.js';
// Canonical kitchen composition root; public lab imports remain compatible.
import {createKitchen,options} from "./kitchen-extraction.js";
import {animateKitchen} from "./kitchen-legacy-motion.js";
import {mountBistro,loadBistroMasonry} from "./kitchen-bistro.js";
import {rasterScale,yieldKitchen} from "./kitchen-art.js";
import {loadKitchenPresentationPack} from './kitchen-prepared-presentation.js';
import {canPresentKitchenImage,canInstallDecodedKitchenImage,shouldRetainGpuKitchen,shouldSettleGpuKitchenFallback} from "./kitchen-presentation-policy.js";
export {createKitchen,options,animateKitchen};
export function splitKitchenFilter(view){
 const room=view.querySelector('#arched-kitchen');
 const filter=room?.style.filter;
 const layers=room?[...room.children]:[];
 if(!filter||filter==='none'||!layers.length||!layers.every(c=>c instanceof HTMLCanvasElement&&!c.style.filter))return false;
 for(const c of layers)c.style.filter=filter;
 room.style.filter='none';room.dataset.filterPresentation='split';return true;
}
export async function initializeKitchen(){
 const im=document.getElementById('layered-kitchen'),panel=document.getElementById('kitchen-controls');
 if(!im||!panel||!document.documentElement.classList.contains('layered-home'))return;
 const kitchenMode=runtimeOptions.kitchen;
 const directPresentation=rasterScale===1&&runtimeOptions.kitchenPresent==='direct';
 const ownerStage=im.parentElement,earlyOption=runtimeOptions.kitchenPresent==='early-native-source';
 const earlyNative=rasterScale===1&&earlyOption&&permanentNativeStage(ownerStage);
 // Start the optional cache alongside the legacy rig rather than placing a
 // sequential asset request on the kitchen's critical startup path.
 const preparedMasonry=rasterScale===1&&runtimeOptions.kitchenMasonry==='baked'?loadBistroMasonry():null;
 const rig=await createKitchen({railMaterial:im.parentElement.landingRailMaterial,bakedOwner:kitchenMode==='owner',prepared:kitchenMode==='prepared',
  deferRetired:kitchenMode==='prepared'&&(runtimeOptions.kitchenRetired==='lazy'||earlyNative),directPrepared:directPresentation||earlyNative}),view=document.createElement('div');
 const lazy=!!rig.deferredStats;let bistroReady=!lazy;
 if(lazy)im.parentElement.kitchenDeferredStats=rig.deferredStats;
 const directCount=rig.directPreparedCount??0;
 if(earlyOption)ownerStage.kitchenEarlyPrepared={selected:earlyNative,decoded:directCount,expected:rig.directPreparedExpected??0,preparation:rig.preparation};
 im.parentElement.dataset.kitchenPreparation=rig.preparation;
 performance.mark('realm-kitchen-rig-ready');
 registerVisualSurface(rig.base);rig.base.dataset.visualSource='legacy-backing';
 rig.base.style.cssText='position:absolute;inset:0;width:100%;height:100%';
 view.append(rig.base);
 for(const p of rig.parts){
  p.sprite.dataset.kitchenPart=p.id;
  Object.assign(p.sprite.style,{position:'absolute',left:p.x/9+'%',top:p.y/7.3+'%',width:p.w/9+'%',height:p.h/7.3+'%',zIndex:p.z,transformOrigin:p.pivot[0]/p.w*100+'% '+p.pivot[1]/p.h*100+'%'});
  view.append(p.sprite);
 }
 view.id='kitchen-sprites';view.setAttribute('aria-hidden','true');view.hidden=true;
 im.after(view);
 function sync(){
  view.hidden=im.hidden||!bistroReady;
  Object.assign(view.style,{pointerEvents:'none',position:'absolute',left:im.style.left||'2.00893%',top:im.style.top||'0',width:im.style.width||'38.91369%',height:im.style.height||'56.08466%',transform:im.style.transform,zIndex:getComputedStyle(im).zIndex});
 }
 const select=panel.querySelector('select'),visible=panel.querySelector('input');
 options(select,rig.parts);select.value='chef-hat';
 function redraw(){
  for(const p of rig.parts){
   if(p.visible&&lazy)rig.materialize(p);
   p.sprite.hidden=!p.visible;
   p.sprite.style.opacity=p.alpha;
   p.sprite.style.translate=(100*p.dx/p.w)+'% '+(100*p.dy/p.h)+'%';
   p.sprite.style.rotate=p.angle+'rad';
  }
  visible.checked=rig.byId.get(select.value).visible;
  view.dispatchEvent(new Event('kitchen-visibility'));
 }
 select.onchange=()=>visible.checked=rig.byId.get(select.value).visible;
 visible.onchange=()=>{rig.byId.get(select.value).visible=visible.checked;redraw()};
 panel.querySelector('button').onclick=()=>{for(const p of rig.parts)p.visible=true;redraw()};
 redraw();sync();if(!lazy)im.style.opacity='0';
 new MutationObserver(sync).observe(im,{attributes:true,attributeFilter:['hidden','style']});
 panel.hidden=false;
 if(lazy)new MutationObserver(()=>{
  if(im.parentElement.classList.contains('layout-editing'))rig.materializeAll();
 }).observe(im.parentElement,{attributes:true,attributeFilter:['class']});
 // Animation hooks use radians and sprite-space pixels. Redraw only on changes.
 window.kitchenRig={...rig,root:view,redraw};
 window.dispatchEvent(new Event('kitchen-ready'));
 animateKitchen(window.kitchenRig);
 await yieldKitchen();
 await mountBistro({...window.kitchenRig,preparedMasonry});notifyVisualPaint(rig.base);
 if(lazy){bistroReady=true;sync();im.style.opacity='0';}
 // The authored kitchen grade is a bounded affine RGB transform. Test
 // whether grading individual stable surfaces lets the browser retain them
 // instead of recreating one large filtered offscreen room on every frame.
 // Keep this strictly opt-in until matched pixel and frame-time gates pass.
 if(rasterScale===1&&runtimeOptions.kitchenFilter==='split')splitKitchenFilter(view);
 performance.mark('realm-kitchen-ready');
 const stage=im.parentElement,presentationMode=runtimeOptions.kitchenPresent,canvasPresentation=presentationMode==='canvas';
 stage.dataset.kitchenReady='true';
 const markPresentation=state=>{stage.dataset.kitchenPresentation=state;performance.mark('realm-kitchen-presented');};
 const preferGpuCanvas=shouldRetainGpuKitchen({rasterScale,profile:sceneV2Profile(runtimeOptions.batch),requestedPresentation:earlyOption?null:requestedRuntimeOptions.kitchenPresent});
 if(earlyNative&&rig.directPreparedExpected>0&&directCount===rig.directPreparedExpected&&rig.parts.filter(p=>p.visible&&p.sprite instanceof HTMLCanvasElement).every(p=>p.id==='right-ivy')){
  // All immutable visible legacy parts already have their exact image.
  // Right ivy is an intentionally live, bistro-tapered source canvas.
  // No delayed CPU extraction/encoding round-trip after scene readiness.
  const total=rig.parts.filter(p=>p.visible).length;
  stage.dataset.kitchenPresentationSource='prepared-png-pack-early';
  stage.kitchenPresentationProgress={total,converted:directCount,skipped:total-directCount,packed:directCount,encoded:0,earlyDirect:directCount,native:total-directCount};
  markPresentation('settled');performance.mark('realm-kitchen-native-fallback-settled');
  if(runtimeOptions.debug==='kitchen-plates'||sceneV2Profile(runtimeOptions.batch)?.staticCandidate)installKitchenStaticPlates(stage,window.kitchenRig);
 }else if(directPresentation&&directCount>0){
  stage.dataset.kitchenPresentationSource='prepared-png-pack-direct';
  const total=rig.parts.filter(p=>p.visible).length;
  stage.kitchenPresentationProgress={total,converted:directCount,skipped:total-directCount,packed:directCount,encoded:0};
  markPresentation('direct');
 }else if(preferGpuCanvas){
  // The existing kitchen is already visibly mounted and its exact canvas
  // pixels can prime the retained atlas immediately. Do not first convert
  // these sources to images solely to hide them in the GPU presentation.
  stage.dataset.kitchenPresentationSource='retained-gpu-canvases';
  markPresentation('canvas');
  // A real lack/loss of acceleration restores original native visibility
  // immediately, then allows the original idle source conversion. A resize
  // or editor visit is not permanent failure and preserves the source graph.
  const settleFallback=()=>{
   if(!shouldSettleGpuKitchenFallback(stage.dataset.sceneV2,stage.sceneV2Stats?.().failure))return;
   observer.disconnect();stage.dataset.kitchenPresentation='settling';
   const markFallback=state=>{stage.dataset.kitchenPresentation=state;performance.mark('realm-kitchen-native-fallback-settled');};
   settleKitchenArtwork(window.kitchenRig,{defer:true}).then(complete=>markFallback(complete?'settled':'partial')).catch(()=>markFallback('fallback'));
  };
  const observer=new MutationObserver(settleFallback);observer.observe(stage,{attributes:true,attributeFilter:['data-scene-v2']});settleFallback();
 }else if(rasterScale===1&&!canvasPresentation){
  stage.dataset.kitchenPresentation='settling';
  settleKitchenArtwork(window.kitchenRig,{defer:presentationMode==='idle'||directPresentation||earlyOption}).then(complete=>markPresentation(complete?'settled':'partial')).catch(()=>markPresentation('fallback'));
 }else markPresentation('canvas');
}
// These older kitchen pieces already have fixed painted pixels: their
// movement is CSS only. Release their composited canvas backing stores
// once an identical decoded image is ready, one piece at a time.
async function settleKitchenArtwork({parts,root,preparation},{defer=false}={}){
 if(!root.isConnected||!('toBlob' in HTMLCanvasElement.prototype))return false;
 const stage=root.parentElement;
 let lastInput=-Infinity,complete=true;
 const track=()=>{lastInput=performance.now()};
 const inputEvents=['pointermove','pointerdown','keydown'];
 if(defer)for(const event of inputEvents)window.addEventListener(event,track,{passive:true});
 try{
 if(defer){
  // Do not encode legacy artwork while the original room is first loading.
  while(root.isConnected&&!document.hidden&&
    stage.dataset.scenePainted!=='true')
   await new Promise(resolve=>requestSceneFrame(resolve));
  if(!root.isConnected||document.hidden)return false;
 }
 const visible=parts.filter(p=>p.visible).sort((a,b)=>b.w*b.h-a.w*a.h);
 const progress=stage.kitchenPresentationProgress={total:visible.length,converted:0,skipped:0,packed:0,encoded:0};
 const prepared=defer&&preparation==='prepared-atlas'?await loadKitchenPresentationPack(parts):null;
 stage.dataset.kitchenPresentationSource=prepared?'prepared-png-pack':'native-encode';
 let packedAllowance=0;
 const quiet=()=>canInstallDecodedKitchenImage({silenceMs:performance.now()-lastInput,hidden:document.hidden,connected:root.isConnected});
 const idle=()=>new Promise(resolve=>{
  if(globalThis.requestIdleCallback)requestIdleCallback(resolve,{timeout:defer?1200:400});
  else setTimeout(()=>resolve({didTimeout:true,timeRemaining:()=>0}),defer?80:60);
 });
 async function opportunity(){
  do{
   const deadline=await idle();
   if(!root.isConnected)return false;
   if(!defer)return true;
   if(document.hidden)return false;
   const silence=performance.now()-lastInput;
   if(canPresentKitchenImage({idleMs:deadline.timeRemaining(),timedOut:deadline.didTimeout,silenceMs:silence}))return true;
  }while(root.isConnected);
  return false;
 }
 for(const p of visible){
  const packed=prepared?.blobFor(p);
  // Exact pre-encoded pieces do not need a native canvas readback. Give
  // at most three small asynchronous image swaps a quiet opportunity;
  // interrupt immediately on new input and fall back for modified art.
  if(!packed||packedAllowance===0||!quiet()){
   if(!await opportunity())return false;
   packedAllowance=packed?3:0;
  }
  if(packed)packedAllowance--;
  if(!root.isConnected)return false;
  const c=p.sprite;
  if(document.hidden){complete=false;progress.skipped++;if(defer)return false;continue;}
  if(c.hidden||!(c instanceof HTMLCanvasElement)){progress.skipped++;continue;}
  const blob=packed||await new Promise(resolve=>c.toBlob(resolve));
  if(!blob){complete=false;progress.skipped++;continue;}
  const image=new Image(),url=URL.createObjectURL(blob);
  image.src=url;
  try{await image.decode()}catch{URL.revokeObjectURL(url);complete=false;progress.skipped++;continue}
  if(defer){
   if(!root.isConnected||document.hidden){URL.revokeObjectURL(url);return false;}
   // Do not burn another idle deadline for a decoded, ready-to-display
   // image unless input resumed while its PNG was encoding/decoding.
   if(!quiet()){
    packedAllowance=0;
    if(!await opportunity()){URL.revokeObjectURL(url);return false;}
   }
  }
  if(p.sprite!==c||!c.isConnected||image.naturalWidth!==c.width||image.naturalHeight!==c.height){URL.revokeObjectURL(url);progress.skipped++;continue}
  image.width=c.width;image.height=c.height;image.alt='';image.draggable=false;
  image.dataset.kitchenPart=p.id;image.hidden=c.hidden;image.style.cssText=c.style.cssText;image.style.objectFit='fill';
  c.replaceWith(image);p.sprite=image;progress.converted++;if(packed)progress.packed++;else progress.encoded++;
  // Pending style restores still reference the old node for one tick.
  // A decoded blob no longer needs its object URL to stay renderable.
  URL.revokeObjectURL(url);c.width=c.height=0;
 }
 return complete;
 }finally{if(defer)for(const event of inputEvents)window.removeEventListener(event,track);}
}
