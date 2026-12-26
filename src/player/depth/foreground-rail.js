import {canvas2D} from '../../engine/render/canvas-context.js';
import {isRegisteredVisual} from '../../engine/render/visual-paint-signal.js';
import {SCENE_WIDTH} from '../../engine/core/scene-space.js';
import {matchesStationaryPose,rememberStationaryPose} from './stationary-pose.js';

// Foreground rails retain their own source window independently of the
// object silhouette mask. Geometry, clipping, and the mounted lantern
// belong to this renderer; the caller supplies the current scene pose.
export function createForegroundRailWindow({stage,lookup,cursor,getLayout,getRails,getLast,requestFrame,physicalLayer,watchPaint,profiling}){
 const $=lookup,W=SCENE_WIDTH;
 let liveRails=false,railSkipped=0,railPasses=0;
 const watchedRails=new Set(),railCache={dirty:true};
 function trackRailSource(el){
 if(isRegisteredVisual(el)){watchedRails.add(el);if(watchPaint)return;}
 if(!watchPaint){liveRails=true;return;}
 if(el instanceof HTMLCanvasElement)liveRails=true;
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
 if(!liveRails&&matchesStationaryPose(watchPaint,railCache,x,y,s,shadowLayout)&&railCache.rails===activeRails&&railCache.hidden===railWindow.hidden){
  if(profiling)railSkipped++;
  return;
 }
 rememberStationaryPose(railCache,x,y,s,shadowLayout);railCache.rails=activeRails;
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

 function invalidate(){railCache.dirty=true}
 function onSourcePaint(canvas){
  const watched=watchedRails.has(canvas);
  if(watched)invalidate();
  return watched;
 }
 function profile(){return {liveRails,railSources:[...watchedRails].map(c=>c.id),railSkipped,railPasses}}
 return {railWindow,drawRailWindow,invalidate,onSourcePaint,profile,hasLiveRails:()=>liveRails};
}
