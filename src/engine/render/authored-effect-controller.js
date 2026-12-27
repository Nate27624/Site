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
 function activate(body){
  if(active)return;
  const w=body?.naturalWidth??body?.width,h=body?.naturalHeight??body?.height;
  if(w!==source.width||h!==source.height)throw Error('Static body registration mismatch');
  active=true;
  try{
   hit=createLazyEffectHitSurface({body,effect:source,createCanvas,context,onError(error){restore();onFailure(error);return source;}});
   unregister=registerEffectHitSurface(source,hit);
   repaint('effect');hit.invalidate();notify(source);
  }catch(error){
   restore();onFailure(error);throw error;
  }
 }
 return {activate,restore,isActive:()=>active,phase:()=>active?'effect':'both',painted(){hit?.invalidate();}};
}
