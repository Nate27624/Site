import {requestSceneFrame} from '../../engine/animation/frame-dispatcher.js';
import {runtimeOptions} from '../../app/runtime-options.js';
import {sceneV2Profile} from '../../engine/render/scene-v2/profile.js';
import {registerVisualSurface} from '../../engine/render/visual-paint-signal.js';
import {waterfallGeometry} from './waterfall-geometry.js';

// The pond owns its extra presentation surfaces. The scene registry owns the
// primary visual, and invokes this adapter only when the host layout changes.
// Preserve authored offsets, z-order, pivot and the resize/repaint contract.
export function createPondHostSurfaces({stage,c,parent,w,h,splitPond,cropFallBody,holdSurface,requestRepaint}){
 let fallBody,fallFlow,fallCrest,fallDepth,pondSurface,pondFlight;
   const v2Profile=sceneV2Profile(runtimeOptions.batch);
   const fullScene=v2Profile?.scope==='full'&&!v2Profile.nativeFlow;
   fallBody=document.createElement('canvas');fallFlow=document.createElement(fullScene?'canvas':'div');fallCrest=document.createElement('canvas');
   if(splitPond){
    // All swimming, ripples and lily occlusion are clipped to this smaller
    // crop. The full-bank canvas remains the original static hit-space.
    pondSurface=document.createElement('canvas');pondSurface.id='layered-pond-surface';
    pondSurface.width=470;pondSurface.height=130;
    pondFlight=document.createElement('canvas');pondFlight.id='layered-pond-flight';
    pondFlight.width=w;pondFlight.height=h;pondFlight.hidden=true;
    for(const layer of [pondSurface,pondFlight]){layer.setAttribute('aria-hidden','true');layer.style.cssText='position:absolute;pointer-events:none';holdSurface(layer);}
   }
   fallCrest.width=240;fallCrest.height=140;
   for(const layer of [fallBody,fallFlow,fallCrest]){layer.setAttribute('aria-hidden','true');layer.style.cssText='position:absolute;pointer-events:none';holdSurface(layer);}
   fallBody.width=cropFallBody?225:w;
   if(fullScene)fallFlow.width=225;
   for(const name of ['veils','streaks']){
    if(!fullScene){const layer=document.createElement('span');layer.className='waterfall-'+name;fallFlow.append(layer);}
   }
   fallBody.id='layered-water-body';fallFlow.id='layered-water-flow';fallCrest.id='layered-water-crest';c.after(...(pondSurface?[pondSurface,pondFlight]:[]),fallBody,fallFlow,fallCrest);
   for(const layer of [pondSurface,pondFlight,fallBody,fallCrest,fullScene?fallFlow:null].filter(Boolean))registerVisualSurface(layer);
 function follow(){
    // Keep the lip fixed to pond space, and size the fall to the visible viewport.
    const layout=getComputedStyle(parent),view=stage.getBoundingClientRect();
    const {scale,depth}=waterfallGeometry({stageTop:view.top,stageHeight:view.height,viewportHeight:innerHeight,
     hostTop:layout.top==='auto'?parent.style.top:layout.top,hostHeight:layout.height==='auto'?parent.style.height:layout.height,minDepth:h});
    fallDepth=depth;
    c.style.height=parseFloat(parent.style.height)*h/320+'%';
    c.style.transformOrigin='50% '+160/h*100+'%';
    for(const layer of [fallBody,fallFlow]){
     for(const k of ['left','top','width','transform','zIndex'])layer.style[k]=parent.style[k];
     layer.style.height=parseFloat(parent.style.height)*depth/320+'%';
     layer.style.transformOrigin='50% '+160/depth*100+'%';
    }
    // Clip a narrow ribbon strip to the same curved crest as the static
    // sheet. Each child slides exactly one tile before it wraps.
    const width=parseFloat(parent.style.width);
    const ph=parseFloat(parent.style.height);
    if(cropFallBody){
     // Cascade art occupies only x=33..258 and y=77..depth. Preserve
     // its full-layer pivot when displaying that exact smaller rectangle.
     Object.assign(fallBody.style,{left:'calc('+parent.style.left+' + '+(width*33/560)+'%)',
      top:'calc('+parent.style.top+' + '+(ph*77/320)+'%)',width:(width*225/560)+'%',
      height:(ph*(depth-77)/320)+'%',transformOrigin:(247/225*100)+'% '+(83/(depth-77)*100)+'%'});
    }
    if(pondSurface){
     for(const k of ['transform','zIndex'])pondSurface.style[k]=parent.style[k];
     pondSurface.style.left='calc('+parent.style.left+' + '+(width*60/560)+'%)';
     pondSurface.style.top='calc('+parent.style.top+' + '+(ph*60/320)+'%)';
     pondSurface.style.width=(width*470/560)+'%';
     pondSurface.style.height=(ph*130/320)+'%';
     pondSurface.style.transformOrigin=(220/470*100)+'% '+(100/130*100)+'%';
     for(const k of ['left','top','width','height','transform','transformOrigin','zIndex'])pondFlight.style[k]=c.style[k];
    }
    fallFlow.style.left='calc('+parent.style.left+' + '+(width*33/560)+'%)';
    fallFlow.style.width=(width*225/560)+'%';
    fallFlow.style.transformOrigin=(247/225*100)+'% '+(160/depth*100)+'%';
    if(fullScene){if(fallFlow.height!==depth)fallFlow.height=depth;}else{
    fallFlow.style.clipPath='polygon(2.65% '+80/depth*100+'%, 25% '+98/depth*100+'%, 50% '+119/depth*100+'%, 75% '+140/depth*100+'%, 96.9% '+160/depth*100+'%, 95.55% 100%, 2.65% 100%)';
    fallFlow.style.setProperty('--fall-veil-step',186*(scale||1)+'px');
    fallFlow.style.setProperty('--fall-streak-step',142*(scale||1)+'px');
    // Start the falling texture gently below the sloping edge. The curved
    // streaks on the small crest canvas bridge the pond and this feather.
    const feather=150*(scale||1),blend=29*(scale||1);
    fallFlow.style.maskImage='linear-gradient(200deg, transparent '+feather+'px, #000 '+(feather+blend)+'px)';
    }
    for(const k of ['transform','zIndex'])fallCrest.style[k]=parent.style[k];
    fallCrest.style.left='calc('+parent.style.left+' + '+(width*29/560)+'%)';
    fallCrest.style.top='calc('+parent.style.top+' + '+(ph*65/320)+'%)';
    fallCrest.style.width=(width*240/560)+'%';
    fallCrest.style.height=(ph*140/320)+'%';
    fallCrest.style.transformOrigin=(251/240*100)+'% '+(95/140*100)+'%';
    // Keep showing the previous sheet while a resize settles. The next
    // water paint swaps the resized surface in one pass, with no blank frame.
    if(fallBody.height!==(cropFallBody?depth-77:depth))requestSceneFrame(requestRepaint);
 }
 function syncPresentation(hidden,freeze){
  if(pondSurface){
   if(pondSurface.hidden!==hidden)pondSurface.hidden=hidden;
   if(hidden&&!pondFlight.hidden)pondFlight.hidden=true;
  }
  if(fallBody.hidden!==hidden)fallBody.hidden=hidden;
  if(fallFlow.hidden!==hidden)fallFlow.hidden=hidden;
  if(fallCrest.hidden!==hidden)fallCrest.hidden=hidden;
  const state=freeze?'paused':'running';
  if(fallFlow.dataset.motion!==state)fallFlow.dataset.motion=state;
 }
 return {follow,fallBody,fallFlow,fallCrest,pondSurface,pondFlight,
  surfaces:[pondSurface,pondFlight,fallBody,fallFlow,fallCrest].filter(Boolean),syncPresentation,
  preservePrimary:o=>!!(pondSurface&&o.bankPainted),get fallDepth(){return fallDepth}};
}
