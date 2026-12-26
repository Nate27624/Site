import {canvas2D} from "../../engine/render/canvas-context.js";
import {runtimeOptions} from '../../app/runtime-options.js';
import {alphaPlaneMayBuild} from './alpha-plane-policy.js';
import {depthMaskRectangles} from "./mask-rectangles.js";
import {isRegisteredVisual,onVisualPaint} from "../../engine/render/visual-paint-signal.js";
import {SCENE_WIDTH,frontGap} from "../../engine/core/scene-space.js";

// Player silhouette masks and foreground rail windows are one explicit
// rendering subsystem. It owns its alpha caches and samples the current
// layout and pointer state via getters instead of mutating movement state.
export function createPlayerDepth({stage,lookup,cursor,maskSupported,stageRect,depthGroups,
 getLayout,getRails,getLast,getSeat,requestFrame,physicalLayer}) {
 const $=lookup,W=SCENE_WIDTH;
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
let liveDepth=false,liveRails=false;
const deferPlanes=runtimeOptions.depth==='watch-idle';
const watchPaint=runtimeOptions.depth==='watch'||deferPlanes;
let planeInputAt=-Infinity,planeReadyAt=null;
if(deferPlanes)for(const event of ['pointermove','pointerdown','keydown'])
 stage.addEventListener(event,()=>planeInputAt=performance.now(),{passive:true});
const compactMask=runtimeOptions.depthmask==='rect';
const watchedDepth=new Set(),watchedRails=new Set();
const depthCache={dirty:true},railCache={dirty:true};
const profiling=runtimeOptions.debug==='1';
let depthSkipped=0,railSkipped=0,depthPasses=0,railPasses=0;
// A paint from a watched rail does not also invalidate a separate object
// mask, and vice versa. Geometry/source visibility invalidate both.
function invalidate(){depthCache.dirty=railCache.dirty=true;}
stencil.addEventListener('contextrestored',()=>{depthCache.dirty=true;requestFrame()});
function unchanged(cache,x,y,s,layout){
 return watchPaint&&!cache.dirty&&cache.x===x&&cache.y===y&&cache.s===s&&cache.layout===layout;
}
function remember(cache,x,y,s,layout){
 cache.dirty=false;cache.x=x;cache.y=y;cache.s=s;cache.layout=layout;
}
if(profiling)stage.playerDepthProfile=()=>({liveDepth,liveRails,depthSources:[...watchedDepth].map(c=>c.id),railSources:[...watchedRails].map(c=>c.id),
 depthSkipped,railSkipped,depthPasses,railPasses});
if(watchPaint)onVisualPaint(canvas=>{
 const depth=watchedDepth.has(canvas),rail=watchedRails.has(canvas);
 if(depth)depthCache.dirty=true;
 if(rail)railCache.dirty=true;
 if(!cursor.hidden&&(depth||rail))requestFrame();
});
function trackDepthSource(el){
 if(isRegisteredVisual(el)){watchedDepth.add(el);if(watchPaint)return;}
 liveDepth=true;
}
function trackRailSource(el){
 if(isRegisteredVisual(el)){watchedRails.add(el);if(watchPaint)return;}
 if(!watchPaint){liveRails=true;return;}
 if(el instanceof HTMLCanvasElement)liveRails=true;
}
function clearDepth(){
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
const alphaPlanes=new WeakMap(),pendingPlanes=new Map();
const alphaBuffer=new Uint8Array(96*112);
let planeTask=false,builtPlanes=0,deferredPlanes=0;
if(runtimeOptions.debug==='1')stage.alphaPlaneStats=()=>({built:builtPlanes,deferred:deferredPlanes,pending:pendingPlanes.size});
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
  if(el instanceof HTMLImageElement&&el!==blossoms&&box&&el.complete&&el.naturalWidth)staticPlane(el,box,scale);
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
  warmPlanes();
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
 // The independently animated/unregistered bistro poses do not have
 // registered visual paint signals. Keep its original sampling path.
 const inKitchen=x<385+24/s&&x>140-24/s&&y>185&&y<380;
 const greenhouseExit=cursor.hasAttribute('data-greenhouse-exit'),beanbag=!!seat?.beanbag||cursor.hasAttribute('data-beanbag-pushoff'),
  deskMotion=cursor.hasAttribute('data-desk-motion');
 if(!inKitchen&&!liveDepth&&unchanged(depthCache,x,y,s,shadowLayout)&&
    depthCache.greenhouseExit===greenhouseExit&&depthCache.beanbag===beanbag&&depthCache.deskMotion===deskMotion){
  if(profiling)depthSkipped++;
  return;
 }
 remember(depthCache,x,y,s,shadowLayout);
 depthCache.greenhouseExit=greenhouseExit;depthCache.beanbag=beanbag;depthCache.deskMotion=deskMotion;
 if(profiling)depthPasses++;
 const left=x*s-23,top=y*s-44;
 let painted=false,fixed=false;
 liveDepth=false;watchedDepth.clear();
 function paint(el,box,gap){
  if(!el||el.hidden||!box||gap<=0)return;
  const [bx,by,w,h]=box;
  if(bx*s>=left+48||by*s>=top+56||(bx+w)*s<=left||(by+h)*s<=top)return;
  if(el===blossoms&&blossoms.swayCanvas)el=blossoms.swayCanvas;
  else if(el instanceof HTMLImageElement){
   if(!el.complete||!el.naturalWidth)return;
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
  ink.drawImage(el.depthSprite||el,bx,by,w,h);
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
  for(const id of ids)paint($('layered-'+id),shadowLayout[id],gap);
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
   paint(el,box,gap);
  }
 }
 finishDepth();
 function finishDepth(){
  if(fixed||painted)applyDepth(fixed,painted);
  else if(cursor.style.maskImage||cursor.hasAttribute('data-object-overlap'))clearDepth();
 }
}
// Keep the rails fully solid. Drawing a small window of the
// original layer preserves open spaces, editable transforms and lit rails.
const railWindow=document.createElement('canvas');
railWindow.width=96;railWindow.height=136;railWindow.hidden=true;
railWindow.setAttribute('aria-hidden','true');
railWindow.style.cssText='position:absolute;width:48px;height:68px;pointer-events:none;z-index:2147483647';
stage.append(railWindow);
const fg=canvas2D(railWindow);
railWindow.addEventListener('contextrestored',()=>{railCache.dirty=true;requestFrame()});
const landingFace=new Path2D('M0 149H18L21 152V159L17 162H21L29 164 40 167 43 166 51 168 56 172 69 175 76 171H190V236H0Z M30 173L44 177V182L31 185Z');
const stairReturn=new Path2D('M0 127H17V154L34 165 50 163V211H0Z');
function drawRailWindow(rect){
 const last=getLast(),shadowLayout=getLayout(),activeRails=getRails();
 const hideWindow=()=>{if(!railWindow.hidden)railWindow.hidden=true;railCache.hidden=true};
 if(!last||cursor.hidden){railCache.dirty=true;liveRails=false;watchedRails.clear();hideWindow();return}
 const {x,y}=last,s=rect.width/W;
 if(!liveRails&&unchanged(railCache,x,y,s,shadowLayout)&&railCache.rails===activeRails&&railCache.hidden===railWindow.hidden){
  if(profiling)railSkipped++;
  return;
 }
 remember(railCache,x,y,s,shadowLayout);railCache.rails=activeRails;
 if(profiling)railPasses++;
 liveRails=false;watchedRails.clear();
 // The library/observatory rear wall must never receive a foreground rail window.
 const rear=shadowLayout['observatory-rail']||[543,193,312,90];
 if(x>=rear[0]-24&&x<=rear[0]+rear[2]+24&&y>=rear[1]-30&&y<=rear[1]+rear[3]+70){hideWindow();return}
 const left=x*s-20,top=y*s-54;
 let painted=false;
 for(const r of activeRails){
  // The observatory balustrade is the rear sill, not a foreground fence.
  if(r.id==='observatory-rail')continue;
  const el=$('layered-'+r.id);
  if(!el||el.hidden||el.complete===false||!physicalLayer(r.id))continue;
  const inBack=r.segments.map(([a,b])=>{
   const dx=b[0]-a[0],f=Math.abs(dx)<.001?.5:Math.max(0,Math.min(1,(x-a[0])/dx));
   const side=Math.abs(x-a[0]-f*dx),gap=a[1]+(b[1]-a[1])*f-y;
   return side<r.width+11/s&&gap>0&&gap<r.height+14/s;
  });
  if(!inBack.some(Boolean))continue;
  trackRailSource(el);
  // Most cursor positions have nothing in front. Don't dirty a blank
  // canvas, or hide and re-show a visible layer on every animation frame.
  if(!painted){fg.resetTransform();fg.clearRect(0,0,96,136);painted=true}
  const [bx,by,w,h]=shadowLayout[r.id]||r.box;
  fg.save();fg.setTransform(2*s,0,0,2*s,-2*left,-2*top);
  fg.translate(bx+w/2,by+h/2);fg.rotate((shadowLayout.rotations?.[r.id]||0)*Math.PI/180);
  fg.translate(-w/2,-h/2);
  // In the pocket between two runs, only the near return is in front.
  if(r.id==='stair-rail-left'&&!inBack[0]){
   fg.scale(w/190,h/236);fg.clip(landingFace,'evenodd');fg.drawImage(el,0,0,190,236);
  }else if(r.id==='stair-rail-right'){
   fg.scale(w/150,h/211);
   if(!inBack[0])fg.clip(stairReturn);
   fg.drawImage(el,0,0,121,211,0,0,121,211);
  }else fg.drawImage(el,0,0,w,h);
  fg.restore();
  // A mounted lantern shares its post's depth, including above the beam.
  const lamp=stage.terraceSpans?.[r.id]?.lamp;
  if(lamp){
   const light=$('layered-'+lamp),bounds=shadowLayout[lamp];
   if(bounds&&physicalLayer(lamp)){
    trackRailSource(light);
    fg.save();fg.setTransform(2*s,0,0,2*s,-2*left,-2*top);
    fg.drawImage(light,...bounds);fg.restore();
   }
  }
 }
 if(painted){
  const px=left+'px',py=top+'px';
  if(railWindow.style.left!==px)railWindow.style.left=px;
  if(railWindow.style.top!==py)railWindow.style.top=py;
  if(railWindow.hidden)railWindow.hidden=false;railCache.hidden=false;
 }else hideWindow();
}
 return {clearDepth,drawObjectDepth,drawRailWindow,railWindow,invalidate,hasLiveDepth:()=>liveDepth,hasLiveRails:()=>liveRails};
}
