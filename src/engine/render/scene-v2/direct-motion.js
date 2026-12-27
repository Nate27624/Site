import {registerVisualComposite} from '../visual-paint-signal.js';
// Optional room-owned animation descriptor. The native painter is still
// the fallback and is restored with the latest simulation time before
// revealing a previously GPU-owned surface.
const roomMotions=new WeakMap();
export const retainedRoomMotionFor=canvas=>roomMotions.get(canvas)??null;
export function attachRetainedRoomMotion(visual,makeMotion){
 if(typeof makeMotion!=='function')return null;
 const descriptor=makeMotion({density:visual.density,width:visual.w,height:visual.h});
 if(!descriptor||(!descriptor.parts?.length&&typeof descriptor.parts!=='function')||typeof descriptor.frame!=='function')return null;
 let partsFailed=false;
 const parts=()=>{if(partsFailed)return null;try{return typeof descriptor.parts==='function'?descriptor.parts():descriptor.parts;}catch(error){partsFailed=true;console.warn('Retained texture preparation fell back to native',error);return null;}};
 let active=false,frame=descriptor.frame(0,100),time=0,age=100,restore=null,directFrames=0,nativeFrames=0;
 const controller={get active(){return active;},get time(){return time;},get age(){return age;},get restore(){return restore;},
  set restore(fn){restore=fn;},update(t,a){time=t;age=a;frame=descriptor.frame(t,a);},markDirect(){directFrames++;},markNative(){nativeFrames++;},
  stats:()=>({active,directFrames,nativeFrames,time,age,parts:parts()?.length??0,pose:descriptor.inspect?.(frame)??null})};
 registerVisualComposite(visual.c,{parts,frame:()=>frame,revision:()=>descriptor.revision?.(),setActive(next){
  if(active===next)return;active=next;if(!active&&!visual.c.hidden)restore?.();
 }});
 roomMotions.set(visual.c,controller);visual.c.retainedMotionStats=controller.stats;
 return controller;
}
