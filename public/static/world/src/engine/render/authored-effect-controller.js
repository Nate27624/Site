import {claimEarlySplitBody} from './early-static-source.js';
import {createLazyEffectHitSurface,registerEffectHitSurface} from './static-effect-hit-surface.js';
// A room owns authored state, time and the original source canvas; the
// presentation owner can request effect-only painting after its static
// assets are decoded and registered. The switch and restore are synchronous
// with the presentation swap so no intermediate body-less frame is shown.
export function createAuthoredEffectController({source,repaint,createCanvas,context,notify=()=>{},onFailure=()=>{}}){
 let active=false,hit=null,unregister=null;
 function restore(){
  if(!active)return;
  active=false;unregister?.();unregister=null;hit=null;
  repaint('both');notify(source);
 }
 function activate(body,{deferPaint=false}={}){
  if(active)return;
  const w=body?.naturalWidth??body?.width,h=body?.naturalHeight??body?.height;
  if(w!==source.width||h!==source.height)throw Error('Static body registration mismatch');
  active=true;
  try{
   hit=createLazyEffectHitSurface({body,effect:source,createCanvas,context,onError(error){restore();onFailure(error);return source;}});
   unregister=registerEffectHitSurface(source,hit);
   if(!deferPaint){repaint('effect');hit.invalidate();notify(source);}
  }catch(error){
   if(deferPaint){active=false;unregister?.();unregister=null;hit=null;}else restore();
   onFailure(error);throw error;
  }
 }
 const controller={activate,restore,isActive:()=>active,phase:()=>active?'effect':'both',painted(){hit?.invalidate();}};
 // Early ownership claims before the first authored callback. The
 // first render establishes its pose and transform, then paints effect.
 try{claimEarlySplitBody(source,controller);}catch{}
 return controller;
}
