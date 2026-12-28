import {loadPreparedDepthAlpha,hasPreparedDepthAlpha,preparedDepthAlpha,prepareDepthResampler,samplePreparedAlpha,compositePreparedDepth} from './prepared-depth-alpha.js';
import {visualHitSurface} from '../../engine/render/static-effect-hit-surface.js';
import {canvas2D} from "../../engine/render/canvas-context.js";
import {runtimeOptions} from '../../app/runtime-options.js';
import {sceneV2Profile} from '../../engine/render/scene-v2/profile.js';
import {sceneInputPriority} from '../../engine/render/scene-v2/input-budget.js';
import {alphaPlaneMayBuild} from './alpha-plane-policy.js';
import {depthMaskRectangles} from "./mask-rectangles.js";
import {isRegisteredVisual,onVisualPaint} from "../../engine/render/visual-paint-signal.js";
import {SCENE_WIDTH,frontGap} from "../../engine/core/scene-space.js";
import {createForegroundRailWindow} from "./foreground-rail.js";
import {matchesStationaryPose,rememberStationaryPose} from "./stationary-pose.js";

// Player silhouette masks and foreground rail windows are one explicit
// rendering subsystem. It owns its alpha caches and samples the current
// layout and pointer state via getters instead of mutating movement state.
export function createPlayerDepth({stage,lookup,cursor,maskSupported,stageRect,depthGroups,
 getLayout,getRails,getLast,getSeat,requestFrame,physicalLayer}) {
 const $=lookup,W=SCENE_WIDTH,fastProfile=sceneV2Profile(runtimeOptions.batch);
// Mask the pointer itself, so a moving branch can pass across its face
// without copying any floor, glow or furniture back over the scene.
// Sample only 48 x 56 CSS pixels, including the hat, tip and hover ring.
// Read the same frame displayed on the stage, including while the pointer is still.
const blossoms=$('layered-blossom-tree');
blossoms.addEventListener('sway-frame',()=>{
 const last=getLast(),shadowLayout=getLayout();
 if(!last||cursor.hidden)return;
 const box=shadowLayout['blossom-tree'];
 if(!box)return;
 const [x,y,w,h]=box,pad=56*W/(stageRect().width||W);
 if(last.x>=x-pad&&last.x<=x+w+pad&&last.y>=y-pad&&last.y<=y+h+pad){depthCache.dirty=true;requestFrame();}
});
const stencil=document.createElement('canvas');
stencil.width=96;stencil.height=112;
const ink=canvas2D(stencil,{willReadFrequently:true});
const maskDefs=document.createElementNS('http://www.w3.org/2000/svg','svg');
maskDefs.setAttribute('aria-hidden','true');
maskDefs.style.cssText='position:absolute;width:0;height:0;pointer-events:none';
maskDefs.innerHTML=`<defs>
 <mask id="pointer-depth" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x="-9" y="-12" width="48" height="56" mask-type="luminance">
  <rect x="-9" y="-12" width="48" height="56" fill="white"/>
  <g transform="translate(-9 -12) scale(.5)" fill="black">
   <path opacity=".20"/><path opacity=".43"/><path opacity=".62"/>
  </g>
 </mask>
</defs>`;
stage.append(maskDefs);
const maskPaths=[...maskDefs.querySelectorAll('path')];
let liveDepth=false;
const offlineAlpha=runtimeOptions.depth==='offline-alpha';
let preparedDepthEnabled=offlineAlpha;
const deferPlanes=runtimeOptions.depth==='watch-idle'||offlineAlpha;
const watchPaint=runtimeOptions.depth==='watch'||deferPlanes;
let planeInputAt=-Infinity,planeReadyAt=null;
if(deferPlanes)for(const event of ['pointermove','pointerdown','keydown'])
 stage.addEventListener(event,()=>planeInputAt=performance.now(),{passive:true});
const compactMask=runtimeOptions.depthmask==='rect';
const watchedDepth=new Set();
const depthCache={dirty:true};
const profiling=runtimeOptions.debug==='1';
let depthSkipped=0,depthPasses=0,fastDepthFrames=0,wasFastDepth=false,fastRestoreTimer=null;
// A paint from a watched rail does not also invalidate a separate object
// mask, and vice versa. Geometry/source visibility invalidate both.
function invalidate(){depthCache.dirty=true;rail.invalidate();}
stencil.addEventListener('contextrestored',()=>{depthCache.dirty=true;requestFrame()});
function trackDepthSource(el){
 if(isRegisteredVisual(el)){watchedDepth.add(el);if(watchPaint)return;}
 liveDepth=true;
}
function clearDepth(){
 if(fastRestoreTimer!==null){clearTimeout(fastRestoreTimer);fastRestoreTimer=null;}wasFastDepth=false;
 invalidate();
 liveDepth=false;watchedDepth.clear();
 if(cursor.style.maskImage||cursor.style.webkitMaskImage){
  cursor.style.maskImage='';cursor.style.webkitMaskImage='';
 }
 delete cursor.dataset.objectOverlap;
}
// Ignore soft shadow pixels. Three strengths preserve anti-aliased edges
// and leave a dim locator when the entire arrow is behind a solid sprite.
// Sample fixed artwork once at stencil resolution. Build one image per idle
// callback, falling back to normal drawing until its alpha plane is ready.
const alphaPlanes=new WeakMap(),pendingPlanes=new Map(),preparedResamplers=new WeakMap();
let preparedSamples=0,preparedMaps=0,packReady=false;
const alphaBuffer=new Uint8Array(96*112);
let planeTask=false,builtPlanes=0,deferredPlanes=0;
if(runtimeOptions.debug==='1')stage.alphaPlaneStats=()=>({built:builtPlanes,deferred:deferredPlanes,pending:pendingPlanes.size,preparedSamples,preparedMaps,packReady});
function buildPlane(deadline){
 planeTask=false;
 if(document.hidden)return;
 if(!alphaPlaneMayBuild({enabled:deferPlanes,
   sceneReady:planeReadyAt!==null&&performance.now()-planeReadyAt>=350,
   inputSilence:performance.now()-planeInputAt,idleTime:deadline?.timeRemaining?.()??0,
   timedOut:deadline?.didTimeout??true})){
  if(pendingPlanes.size){deferredPlanes++;planeTask=true;setTimeout(()=>{planeTask=false;schedulePlane()},300);}
  return;
 }
 const item=pendingPlanes.entries().next().value;
 if(!item)return;
 const [el,{src,w,h}]=item;
 pendingPlanes.delete(el);
 if(el.complete&&el.naturalWidth&&el.src===src){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const ctx=canvas2D(c,{willReadFrequently:true});
  ctx.drawImage(el,0,0,w,h);
  const data=ctx.getImageData(0,0,w,h).data,alpha=new Uint8Array(w*h);
  for(let i=0;i<alpha.length;i++)alpha[i]=data[4*i+3];
  alphaPlanes.set(el,{src,w,h,alpha});builtPlanes++;depthCache.dirty=true;
  c.width=c.height=0;
 }
 schedulePlane();
}
function schedulePlane(){
 if(planeTask||!pendingPlanes.size||document.hidden)return;
 planeTask=true;
 if(window.requestIdleCallback)requestIdleCallback(buildPlane,{timeout:1200});
 else setTimeout(buildPlane,40);
}
function staticPlane(el,box,s){
 const w=Math.round(2*s*box[2]),h=Math.round(2*s*box[3]),src=el.src;
 if(!src||w<1||h<1||w*h>1200000)return null;
 const cached=alphaPlanes.get(el);
 if(cached&&cached.src===src&&cached.w===w&&cached.h===h)return cached;
 pendingPlanes.set(el,{src,w,h});schedulePlane();return null;
}
function warmPlanes(){
 const shadowLayout=getLayout();
 const scale=stageRect().width/W;
 for(const {ids} of depthGroups)for(const id of ids){
  const el=$('layered-'+id),box=shadowLayout[id];
  if(el instanceof HTMLImageElement&&el!==blossoms&&box&&el.complete&&el.naturalWidth){
   if(offlineAlpha&&hasPreparedDepthAlpha(id,el))pendingPlanes.delete(el);else staticPlane(el,box,scale);
  }
 }
}
if(deferPlanes){
 // Window load can precede asynchronously installed furniture. Wait for
 // actual scene and kitchen presentation readiness; never warm in the
 // initial paint frame or in response to ongoing input.
 const ready=()=>{
  if(stage.dataset.scenePainted!=='true'||stage.dataset.furnitureReady!=='true'||
     !['settled','partial','fallback','canvas','direct'].includes(stage.dataset.kitchenPresentation))return;
  planeReadyAt=performance.now();
  observer.disconnect();
  if(!fastProfile?.fastDepth){
   if(offlineAlpha)loadPreparedDepthAlpha().then(ok=>{packReady=ok;warmPlanes();});else warmPlanes();
  }
 };
 const observer=new MutationObserver(ready);
 observer.observe(stage,{attributes:true,attributeFilter:['data-scene-painted','data-furniture-ready','data-kitchen-presentation']});
 ready();
}else window.addEventListener('load',warmPlanes,{once:true});
document.addEventListener('visibilitychange',schedulePlane);
function addPlane({alpha,w,h},x,y,opacity){
 const x0=Math.max(0,x),x1=Math.min(96,x+w),y1=Math.min(112,y+h);
 for(let j=Math.max(0,y);j<y1;j++){
  let src=(j-y)*w+x0-x,dst=j*96+x0;
  for(let i=x0;i<x1;i++,src++,dst++){
   const a=alpha[src]*opacity;
   alphaBuffer[dst]=Math.round(a+alphaBuffer[dst]*(1-a/255));
  }
 }
}
function applyDepth(fixed,dynamic){
 const {width:w,height:h}=stencil;
 const pixels=dynamic?ink.getImageData(0,0,w,h).data:null;
 let lines=['','','',''],covered=0;
 if(compactMask){({lines,covered}=depthMaskRectangles(w,h,fixed?alphaBuffer:null,pixels));}
 else for(let j=0;j<h;j++){
  let start=0,level=0;
  for(let i=0;i<=w;i++){
   const offset=j*w+i;
   const live=pixels&&i<w?pixels[offset*4+3]:0;
   const alpha=fixed&&i<w?live+alphaBuffer[offset]*(1-live/255):live;
   const k=alpha<78?0:alpha<139?1:alpha<206?2:3;
   if(k&&(i-48)**2+(j-52)**2<529)covered+=k;
   if(level===k)continue;
   if(level)lines[level]+='M'+start+' '+j+'h'+(i-start)+'v1H'+start+'Z';
   start=i;level=k;
  }
 }
 if(!lines[1]&&!lines[2]&&!lines[3]){
  cursor.style.maskImage='';cursor.style.webkitMaskImage='';
 }else{
  maskPaths.forEach((p,i)=>{if(p.getAttribute('d')!==lines[i+1])p.setAttribute('d',lines[i+1])});
  const url='url("#pointer-depth")';
  if(cursor.style.webkitMaskImage!==url)cursor.style.webkitMaskImage=url;
  if(cursor.style.maskImage!==url)cursor.style.maskImage=url;
 }
 // Give the exposed portion a subtle fade only on a substantial overlap.
 cursor.toggleAttribute('data-object-overlap',covered>600);
}
let bistro=null,kitchenParts=[];
function drawObjectDepth(rect){
 const last=getLast(),seat=getSeat(),shadowLayout=getLayout();
 if(!last||cursor.hidden||!maskSupported||cursor.dataset.greenhouseExit==='seat'){clearDepth();return}
 const {x,y}=last,s=rect.width/W;
 if(!s){clearDepth();return}
 const priority=sceneInputPriority(stage,fastProfile);
 if(fastProfile?.fastDepth&&priority.holdAmbient&&(!priority.acting||priority.moving)&&!seat&&!cursor.dataset.loungeDrink){
  // During free cursor motion avoid reading dynamic source pixels back
  // across canvas contexts. Retain the solid foreground rail window,
  // and use a geometry-based soft overlap until the cursor settles.
  if(!wasFastDepth){
   cursor.style.maskImage='';cursor.style.webkitMaskImage='';
   watchedDepth.clear();liveDepth=false;wasFastDepth=true;
  }
  depthCache.dirty=true;fastDepthFrames++;
  let overlap=false;
  for(const {ids,front} of depthGroups){
   const box=shadowLayout[ids[0]];if(!box)continue;
   const [bx,by,w,h]=box,pad=12/s;
   if(x>=bx-pad&&x<=bx+w+pad&&y>=by-pad&&y<=by+h+pad&&frontGap(box,front,x,y)>3/s){overlap=true;break;}
  }
  cursor.toggleAttribute('data-object-overlap',overlap);
  if(fastRestoreTimer!==null)clearTimeout(fastRestoreTimer);
  fastRestoreTimer=setTimeout(()=>{fastRestoreTimer=null;requestFrame();},Math.max(220,priority.holdRemaining+50));return;
 }
 if(wasFastDepth){wasFastDepth=false;depthCache.dirty=true;if(fastRestoreTimer!==null){clearTimeout(fastRestoreTimer);fastRestoreTimer=null;}}
 // The independently animated/unregistered bistro poses do not have
 // registered visual paint signals. Keep its original sampling path.
 const inKitchen=x<385+24/s&&x>140-24/s&&y>185&&y<380;
 const greenhouseExit=cursor.hasAttribute('data-greenhouse-exit'),beanbag=!!seat?.beanbag||cursor.hasAttribute('data-beanbag-pushoff'),
  deskMotion=cursor.hasAttribute('data-desk-motion');
 if(!inKitchen&&!liveDepth&&matchesStationaryPose(watchPaint,depthCache,x,y,s,shadowLayout)&&
    depthCache.greenhouseExit===greenhouseExit&&depthCache.beanbag===beanbag&&depthCache.deskMotion===deskMotion){
  if(profiling)depthSkipped++;
  return;
 }
 rememberStationaryPose(depthCache,x,y,s,shadowLayout);
 depthCache.greenhouseExit=greenhouseExit;depthCache.beanbag=beanbag;depthCache.deskMotion=deskMotion;
 if(profiling)depthPasses++;
 const left=x*s-23,top=y*s-44;
 let painted=false,fixed=false;
 liveDepth=false;watchedDepth.clear();
 // Geometry rejection needs no DOM lookup. Use the identical stencil
 // intersection before resolving a source; the bistro uses it too.
 function overlapsMask(box){
  if(!box)return false;
  const [bx,by,w,h]=box;
  return !(bx*s>=left+48||by*s>=top+56||(bx+w)*s<=left||(by+h)*s<=top);
 }
 function paint(el,box,gap){
  if(!el||el.hidden)return;
  const [bx,by,w,h]=box;
  if(el===blossoms&&blossoms.swayCanvas){blossoms.ensureSwayFrame?.();el=blossoms.swayCanvas;}
  else if(el instanceof HTMLImageElement){
   if(!el.complete||!el.naturalWidth)return;
   if(preparedDepthEnabled){
    const id=el.id.replace(/^layered-/,''),original=preparedDepthAlpha(id,el);
    if(original){
     const w=Math.round(2*s*box[2]),h=Math.round(2*s*box[3]);
     if(w>0&&h>0&&w*h<=1200000){
      let entry=preparedResamplers.get(el);
      if(!entry||entry.src!==el.src||entry.plane.width!==w||entry.plane.height!==h){
       entry={src:el.src,plane:prepareDepthResampler(original,w,h)};preparedResamplers.set(el,entry);preparedMaps++;
      }
      pendingPlanes.delete(el);
      if(!fixed)alphaBuffer.fill(0);fixed=true;preparedSamples++;
      compositePreparedDepth(entry.plane,alphaBuffer,96,112,Math.round(2*(bx*s-left)),Math.round(2*(by*s-top)),Math.min(1,gap*s/8));return;
     }
    }
   }
   const plane=staticPlane(el,box,s);
   if(plane){
    if(!fixed)alphaBuffer.fill(0);
    fixed=true;
    addPlane(plane,Math.round(2*(bx*s-left)),Math.round(2*(by*s-top)),Math.min(1,gap*s/8));
    return;
   }
  }else if(el instanceof HTMLCanvasElement)trackDepthSource(el);
  else return;
  if(!painted){
   ink.resetTransform();ink.clearRect(0,0,96,112);
   ink.setTransform(2*s,0,0,2*s,-2*left,-2*top);
   painted=true;
  }
  ink.globalAlpha=Math.min(1,gap*s/8);
  ink.drawImage(el.depthSprite||visualHitSurface(el),bx,by,w,h);
 }
 for(const {ids,front} of depthGroups){
  // A seated departure moves out from the cushion, not through its backrest.
  if(greenhouseExit&&ids[0]==='reading-chair')continue;
  if(ids[0]==='lounge-beanbag'&&beanbag)continue;
  // The desk mesh supplies its own current foreground surfaces. Never mask
  // the rider or the push-off using the (now invisible) old chair silhouette.
  if(deskMotion&&ids[0]==='desk-chair')continue;
  const base=shadowLayout[ids[0]];
  if(!base)continue;
  const gap=frontGap(base,front,x,y);
  if(gap<=0)continue;
  for(const id of ids){
   const box=shadowLayout[id];
   if(overlapsMask(box))paint($('layered-'+id),box,gap);
  }
 }
 // The island and stools live inside the independently scaled bistro.
 if(inKitchen){
  const room=$('arched-kitchen');
  if(!room||room.parentElement.hidden)return finishDepth();
  if(room!==bistro){
   bistro=room;
   kitchenParts=room.querySelectorAll(':is([data-kitchen-part^="cherry-stool-"],[data-kitchen-part="walnut-island"],[data-kitchen-part="fruit-bowl"],[data-kitchen-part="cookie-tray"],[data-kitchen-part="pastry-chef"],[data-kitchen-part="tangerine"])');
  }
  const kitchen=shadowLayout.kitchen;
  for(const el of kitchenParts){
   const id=el.dataset.kitchenPart,stool=id.startsWith('cherry-stool-');
   let box;
   // Static bistro geometry is authored in the kitchen atlas. A moving
   // stool or rotated kitchen still needs its current screen rectangle.
   if(kitchen&&el.atlasBox&&!shadowLayout.rotations?.kitchen&&!parseFloat(el.style.rotate)){
    const [x0,y0,w,h]=el.atlasBox,[kx,ky,kw,kh]=kitchen;
    box=[kx+(9+x0*.744-27)*kw/523,ky+(14+y0*.714)*kh/424,w*.744*kw/523,h*.714*kh/424];
   }else{
    const r=el.getBoundingClientRect();
    if(!r.width)continue;
    box=[(r.left-rect.left)/s,(r.top-rect.top)/s,r.width/s,r.height/s];
   }
   const gap=stool?frontGap(box,100*(5+66*.92)/78,x,y):frontGap([159,275,210,96],[[0,76],[29,98],[100,64]],x,y);
   if(!(gap<=0)&&overlapsMask(box))paint(el,box,gap);
  }
 }
 finishDepth();
 function finishDepth(){
  if(fixed||painted)applyDepth(fixed,painted);
  else if(cursor.style.maskImage||cursor.hasAttribute('data-object-overlap'))clearDepth();
 }
}
const rail=createForegroundRailWindow({stage,lookup,cursor,getLayout,getRails,getLast,
 requestFrame,physicalLayer,watchPaint,profiling});
if(offlineAlpha&&profiling)stage.preparedDepthAlphaProof=()=>{
 const layout=getLayout(),scale=stageRect().width/W,rows=[];
 for(const id of ['sofa','coffee-table','workstation','desk-monitors','desk-chair','potted-plant']){
  const el=$('layered-'+id),box=layout[id],source=el&&preparedDepthAlpha(id,el);if(!source||!box)continue;
  const w=Math.round(2*scale*box[2]),h=Math.round(2*scale*box[3]);if(!(w>0&&h>0))continue;
  const plane=prepareDepthResampler(source,w,h),c=document.createElement('canvas');c.width=w;c.height=h;const g=canvas2D(c,{willReadFrequently:true});g.drawImage(el,0,0,w,h);
  const rgba=g.getImageData(0,0,w,h).data;let total=0,maximum=0,changed=0,big=0,levelChanged=0,levelBig=0;
  const level=a=>a<78?0:a<139?1:a<206?2:3;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const a=samplePreparedAlpha(plane,x,y),b=rgba[(y*w+x)*4+3],d=Math.abs(a-b);
   total+=d;maximum=Math.max(maximum,d);if(d)changed++;if(d>10)big++;
   for(const opacity of [.4,.7,1]){const l=Math.abs(level(a*opacity)-level(b*opacity));if(l)levelChanged++;if(l>1)levelBig++;}
  }
  c.width=c.height=0;rows.push({id,w,h,mean:total/(w*h),maximum,changed:changed/(w*h),big:big/(w*h),levelChanged:levelChanged/(3*w*h),levelBig});
 }return rows;
};
if(offlineAlpha&&profiling)stage.preparedDepthMaskProof=()=>{
 if(cursor.hidden||!getLast())return null;
 function pixels(){
  const out=new Uint8Array(96*112);
  if(!cursor.style.maskImage)return out;
  maskPaths.forEach((p,i)=>{
   const path=p.getAttribute('d')??'';
   for(const m of path.matchAll(/M(\d+) (\d+)h(\d+)v(\d+)H\d+Z/g)){
    const [x,y,w,h]=m.slice(1).map(Number);
    for(let j=y;j<y+h;j++)out.fill(i+1,j*96+x,j*96+x+w);
   }
  });return out;
 }
 preparedDepthEnabled=true;depthCache.dirty=true;drawObjectDepth(stageRect());const a=pixels(),overlap=cursor.hasAttribute('data-object-overlap');
 preparedDepthEnabled=false;depthCache.dirty=true;drawObjectDepth(stageRect());const b=pixels(),referenceOverlap=cursor.hasAttribute('data-object-overlap');
 preparedDepthEnabled=true;depthCache.dirty=true;drawObjectDepth(stageRect());
 let changed=0,large=0,covered=0;for(let i=0;i<a.length;i++){if(a[i]||b[i])covered++;const d=Math.abs(a[i]-b[i]);if(d)changed++;if(d>1)large++;}
 return {changed,large,covered,overlap,referenceOverlap};
};
if(profiling)stage.playerDepthProfile=()=>({liveDepth,depthSources:[...watchedDepth].map(c=>c.id),
 depthSkipped,depthPasses,fastDepthFrames,...rail.profile()});
if(watchPaint)onVisualPaint(canvas=>{
 const depth=watchedDepth.has(canvas),railPaint=rail.onSourcePaint(canvas);
 if(depth)depthCache.dirty=true;
 if(!cursor.hidden&&(depth||railPaint))requestFrame();
});
return {clearDepth,drawObjectDepth,drawRailWindow:rail.drawRailWindow,railWindow:rail.railWindow,
 invalidate,hasLiveDepth:()=>liveDepth,hasLiveRails:rail.hasLiveRails};
}
