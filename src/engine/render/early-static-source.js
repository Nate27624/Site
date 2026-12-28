// A source may be assigned to an immutable viewport plate before the
// original authoring callback runs. The source remains the logical hit
// target, but fixed pixels are materialized only on demand or restoration.
import {createLazyEffectHitSurface,registerEffectHitSurface,drawStaticBody} from './static-effect-hit-surface.js';
import {canvas2D} from './canvas-context.js';
const pending=new WeakMap();

export function registerEarlyStaticSource(source,{body,fixed,onClaim,onFailure}){
 if(pending.has(source))throw Error('Early static source already owned');
 const record={body,fixed,onClaim,claimed:false,unregister:null};
 pending.set(source,record);
 if(fixed){
  try{
   const hit=createLazyEffectHitSurface({body,effect:source,createCanvas:()=>document.createElement('canvas'),
    context:canvas=>canvas2D(canvas,{willReadFrequently:true}),onError(error){onFailure?.(error);return source;}});
   record.unregister=registerEffectHitSurface(source,hit);
  }catch(error){pending.delete(source);throw error;}
 }
 return ()=>{
  if(pending.get(source)!==record)return;
  pending.delete(source);record.unregister?.();
  // The original fixed body (or split source that has not yet painted)
  // is available immediately if presentation ownership is interrupted.
  if(fixed||!record.claimed){
   if(source.width!==body.width||source.height!==body.height)return;
   const g=canvas2D(source);
   g.save();try{g.resetTransform();g.clearRect(0,0,source.width,source.height);drawStaticBody(g,body,0,0);}
   finally{g.restore();}
  }
 };
}
export function skipEarlyFixedBody(source){
 const r=pending.get(source);
 if(!r?.fixed)return false;
 if(!r.claimed){r.claimed=true;r.onClaim?.('fixed');}
 return true;
}
export function claimEarlySplitBody(source,controller){
 const r=pending.get(source);
 if(!r||r.fixed||r.claimed)return false;
 controller.activate(r.body,{deferPaint:true});r.claimed=true;r.onClaim?.('split',controller);
 return true;
}
