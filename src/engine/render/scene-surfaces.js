import {attachRetainedRoomMotion} from './scene-v2/direct-motion.js';
import {canvas2D} from "./canvas-context.js";
import {hostCropStyle,rocketExhaustCrop} from './host-crop.js';
import {registerVisualSurface} from './visual-paint-signal.js';
import {roomForVisual} from '../scene/room-catalog.js';
import {createPondHostSurfaces} from '../../rooms/pond/pond-host-surfaces.js';

// Register independent authored visuals and their source surfaces in one place.
// The primary source remains available for hit testing, editing and paint.
// Hosted visuals explicitly inherit placement from their parent; room-specific
// multi-surface layout is delegated to the room, not mixed with registration.
export function createSceneSurfaceRegistry({stage,lookup,visuals,defaults,toggle,compactRaster,
 splitPond,cropFallBody,lazyContext,holdSurface,requestRepaint,effects,directComposites=false}){
 return function sprite(id,label,box,draw,host=null,{dirtyRect=null,dirtyRegions=null,retainedMotion=null}={}){
  const c=document.createElement('canvas'),[, ,w,h]=box;
  registerVisualSurface(c);
  const density=host==='koi-pond'||compactRaster?1:2;
  const hostCrop=id==='thruster'&&compactRaster&&effects==='rocket-crop'?rocketExhaustCrop:null;
  c.width=(hostCrop?.[2]??w)*density;c.height=(hostCrop?.[3]??h)*density;
  c.setAttribute('aria-hidden','true');
  if(hostCrop)c.dataset.hostCrop=hostCrop.join(' ');
  c.style.cssText='position:absolute;pointer-events:none';holdSurface(c);
  const parent=host&&lookup('layered-'+host);
  let enabled,pond;
  if(parent){
   parent.after(c);
   if(id==='water')pond=createPondHostSurfaces({stage,c,parent,w,h,splitPond,cropFallBody,holdSurface,requestRepaint});
   function follow(){
    for(const k of ['left','top','width','height','transform','transformOrigin','zIndex'])c.style[k]=parent.style[k];
    if(hostCrop)Object.assign(c.style,hostCropStyle(parent.style,w,h,hostCrop));
    pond?.follow();
   }
   if(host==='koi-pond'){c.id='layered-spillway';window.addEventListener('resize',follow)}
   new MutationObserver(follow).observe(parent,{attributes:true,attributeFilter:['style']});follow();
  }else{
   defaults[id]=box;c.id='layered-'+id;c.className='realm-sprite';stage.append(c);
   enabled=toggle(id,label);
  }
  // Create on first use when the startup policy requests lazy contexts.
  let context=lazyContext?null:canvas2D(c);
  const visual=visuals.register({id,label,bounds:box,host,room:roomForVisual(id)},{c,w,h,density,enabled,parent,draw,at:-100,paintDirtyRect:hostCrop?null:dirtyRect?.map(value=>value*density)??null,
   paintDirtyRegions:!hostCrop&&dirtyRegions?(t,a)=>dirtyRegions(t,a)?.map(rect=>rect.map(value=>value*density))??null:null,
   get ctx(){return context??=canvas2D(c);},hostCrop,fallBody:pond?.fallBody,fallFlow:pond?.fallFlow,
   fallCrest:pond?.fallCrest,pondSurface:pond?.pondSurface,pondFlight:pond?.pondFlight,cropFallBody,
   presentationSurfaces:[c,...(pond?.surfaces||[])],syncPresentation:pond?.syncPresentation,
   preservePrimary:pond?.preservePrimary,get fallDepth(){return pond?.fallDepth}});
  if(pond?.pondSurface)c.addEventListener('contextrestored',()=>{visual.bankPainted=false;visual.painted=NaN;visual.next=0;requestRepaint();});
  if(directComposites&&retainedMotion)try{visual.retainedMotion=attachRetainedRoomMotion(visual,retainedMotion);}catch(error){console.warn('Using native room motion',id,error);}
 };
}
