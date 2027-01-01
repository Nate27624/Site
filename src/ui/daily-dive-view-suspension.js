// Optional source-only owner-local suspension, never selected by default.
// No CSS phase is synthesized: callers must defer while authored animations
// or transitions are active. Real top-layer/inert/focus/hover behavior is HOLD.
const events=["pointerenter","pointerleave","pointermove","pointerdown","pointerup","pointercancel","click","auxclick","dblclick","keydown","keyup","keypress","cancel","submit","contextmenu","dragstart","wheel","touchstart","touchmove","touchend","focusin","focusout","focus","blur","animationend","transitionend"];
const stop=e=>{e.preventDefault?.();e.stopImmediatePropagation?.();e.stopPropagation?.();};
const actionKeys=new Set(["Enter"," ","Spacebar","Escape"]);
const target=e=>{const a=e.composedPath?.()[0]??e.target;return a?.closest?.("a,button,.tail")??a;};
export function createDailyDiveViewSuspension({host,shadow,menu,trigger,tail,queueFrame,cancelFrame,ports}){
 let epoch=-1,ticket=null,ticketOpen=false,locked=false,failed=false,disposed=false,laidOut=false,openAtLock=false,
  inertSaved=null,focusSaved=null,fresh=false,strict=false,pointer=null,key=null,blocked=0,staleCallbacks=0;
 const tasks=new Map(),observed=new WeakSet(),listen={capture:true,passive:false},targets=[host,shadow,menu,trigger,tail];
 const allows=()=>!locked&&!failed&&!disposed;
 // The callback token remains invalid even if the browser already queued it
 // before cancelAnimationFrame/clearTimeout/cancelIdleCallback.
 function schedule(scheduleNative,cancelNative,fn){
  if(!allows())return 0;
  const token={};const callback=(...args)=>{
   if(!tasks.has(token)||!allows()){staleCallbacks++;return;}
   tasks.delete(token);ticket=null;fn(...args);
  };
  const native=scheduleNative(callback);tasks.set(token,()=>cancelNative(native));return token;
 }
 function cancel(token){const cleanup=tasks.get(token);if(cleanup){tasks.delete(token);cleanup();}}
 function cancelAll(){for(const token of [...tasks.keys()])cancel(token);}
 function timer(fn,delay){return schedule(cb=>setTimeout(cb,delay),id=>clearTimeout(id),fn);}
 function frame(fn){return schedule(queueFrame,cancelFrame,fn);}
 function idle(fn,options){if(typeof requestIdleCallback!=="function"||typeof cancelIdleCallback!=="function")return 0;return schedule(cb=>requestIdleCallback(cb,options),id=>cancelIdleCallback(id),fn);}
 function clearActivation(){pointer=key=null;}
 function capture(e){
  if(disposed||observed.has(e))return;observed.add(e);
  const t=e.type,a=target(e),trusted=e.isTrusted===true;
  if(!allows()){blocked++;stop(e);return;}
  ticket=null;
  if(!strict)return;
  if(t==="animationend"||t==="transitionend")return;
  if(t==="pointermove"){if(!trusted){blocked++;stop(e);return;}fresh=true;return;}
  // New layout can dispatch pointerenter/leave, focus and blur without user
  // action. No hover action until a real subsequent pointer movement.
  if((t==="pointerenter"||t==="pointerleave")&&(!fresh||!trusted)){blocked++;stop(e);return;}
  if(t==="pointerdown"){pointer=trusted?{epoch,a,id:e.pointerId,button:e.button,up:false}:null;key=null;if(!trusted){blocked++;stop(e);}return;}
  if(t==="pointerup"){if(!trusted||!pointer||pointer.epoch!==epoch||pointer.a!==a||pointer.id!==e.pointerId||pointer.button!==e.button)pointer=null;else pointer.up=true;return;}
  if(t==="pointercancel"){pointer=null;return;}
  if(t==="pointerleave"){if(pointer&&pointer.a===a&&!a?.contains?.(e.relatedTarget))pointer=null;return;}
  if(t==="keydown"){key=trusted&&actionKeys.has(e.key)?{epoch,a,name:e.key}:null;if(!trusted){blocked++;stop(e);}return;}
  if((t==="keyup"||t==="keypress")&&actionKeys.has(e.key)&&(!trusted||key?.epoch!==epoch||key.name!==e.key||key.a!==a)){blocked++;stop(e);return;}
  if(t==="click"||t==="auxclick"){
   const p=pointer,k=key;clearActivation();
   const physical=trusted&&p?.up&&p.epoch===epoch&&p.a===a&&p.button===(t==="click"?0:e.button)&&(e.pointerId===undefined||p.id===e.pointerId);
   const keyboard=t==="click"&&trusted&&e.detail===0&&k?.epoch===epoch&&k.a===a&&k.name!=="Escape";
   if(!physical&&!keyboard){blocked++;stop(e);}return;
  }
  if(t==="cancel"){const k=key;key=null;if(!trusted||k?.epoch!==epoch||k.name!=="Escape"){blocked++;stop(e);}return;}
  if(t==="submit"||t==="dblclick"){blocked++;stop(e);}
 }
 for(const el of targets)for(const t of events)el.addEventListener(t,capture,listen);
 const inertTargets=[host,menu,trigger,tail];
 function idleCss(){
  // getAnimations({subtree:true}) must include real owner descendants. The
  // opening/receding/backdrop phases have additional explicit source guards.
  if(![menu,trigger,tail].every(el=>typeof el.getAnimations==="function"))return false;
  try{return [menu,trigger,tail].every(el=>el.getAnimations({subtree:true}).every(a=>!a.pending&&(a.playState==="finished"||a.playState==="idle")));}catch{return false;}
 }
 function quiesceCommitted(next){
  if(!allows()||!Number.isSafeInteger(next)||next<=epoch||!inertTargets.every(el=>"inert" in el))return false;
  ticket=null;
  // Accepted link close runs once under old authority. It must not hold
  // while waiting on a zero-delay timer or replay anchor navigation.
  if(!ports.settleAccepted()||!ports.stable()||!idleCss())return false;
  ticket=next;ticketOpen=!!menu.open;return true;
 }
 function suspendView(next){
  if(!allows()||next!==ticket||!!menu.open!==ticketOpen||!ports.stable()||!idleCss())return false;
  epoch=next;ticket=null;locked=true;laidOut=false;openAtLock=!!menu.open;fresh=false;clearActivation();
  focusSaved=shadow.activeElement;inertSaved=inertTargets.map(el=>[el,el.inert]);cancelAll();
  for(const [el] of inertSaved)el.inert=true;
  try{ports.suspend();}catch{failed=true;return false;}
  if(!!menu.open!==openAtLock){failed=true;return false;}return true;
 }
 function layoutLocked(next){
  if(!locked||failed||next!==epoch||laidOut)return false;
  if(!!menu.open!==openAtLock){failed=true;return false;}
  try{ports.layout();laidOut=true;return true;}catch{failed=true;return false;}
 }
 function resumeAfterGuard(next){
  if(!locked||failed||next!==epoch||!laidOut)return false;
  if(!!menu.open!==openAtLock){failed=true;return false;}
  for(const [el,value] of inertSaved)el.inert=value;
  // Suppress focus-driven guide or close side effects until restore finishes.
  if(focusSaved?.isConnected&&!focusSaved.disabled&&(!openAtLock||menu.contains(focusSaved)))focusSaved.focus({preventScroll:true});
  if(!!menu.open!==openAtLock){failed=true;for(const [el] of inertSaved)el.inert=true;return false;}
  locked=false;strict=true;fresh=false;clearActivation();
  try{ports.resume();return true;}catch{locked=true;failed=true;cancelAll();for(const [el] of inertSaved)el.inert=true;return false;}
 }
 function failLocked(next){if(locked&&epoch===next){failed=true;cancelAll();return true;}return false;}
 function unexpectedClose(){if(locked&&openAtLock&&!menu.open){failed=true;cancelAll();return true;}return false;}
 function dispose(){disposed=true;cancelAll();for(const el of targets)for(const t of events)el.removeEventListener(t,capture,listen);clearActivation();}
 return Object.freeze({timer,frame,idle,cancel,allows,freshMotion:()=>!strict||fresh,quiesceCommitted,suspendView,layoutLocked,resumeAfterGuard,failLocked,unexpectedClose,dispose,
  snapshot:()=>Object.freeze({epoch,locked,failed,laidOut,strict,fresh,openAtLock,pending:tasks.size,blocked,staleCallbacks})});
}
