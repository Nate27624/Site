import {createModalIncarnationWatch} from "./modal-incarnation-watch.js";
import {startViewPointer,finishViewPointer,leaveViewPointer,moveViewPointer,consumeViewPointer} from "./view-pointer-epoch.js";
// Optional source-only owner-local suspension, never selected by default.
// No CSS phase is synthesized: callers must defer while authored animations
// or transitions are active. Real top-layer/inert/focus/hover behavior is HOLD.
const events=["pointerenter","pointerleave","pointermove","pointerdown","pointerup","pointercancel","click","auxclick","dblclick","keydown","keyup","keypress","cancel","submit","contextmenu","dragstart","wheel","touchstart","touchmove","touchend","focusin","focusout","focus","blur","animationend","transitionend"];
const stop=e=>{e.preventDefault?.();e.stopImmediatePropagation?.();e.stopPropagation?.();};
const actionKeys=new Set(["Enter"," ","Spacebar","Escape"]);
const target=e=>{const a=e.composedPath?.()[0]??e.target;return a?.closest?.("a,button,.tail")??a;};
export function createDailyDiveViewSuspension({host,shadow,menu,trigger,tail,queueFrame,cancelFrame,ports,authorizeRelease=null,hostInputAllowed=null,hostEventAllowed=null,hostFreshInputAllowed=null,hostInputFloor=null,onReadinessChange=null,onTerminalHold=null}){
 let epoch=-1,ticket=null,ticketOpen=false,locked=false,failed=false,disposed=false,laidOut=false,openAtLock=false,
  inertSaved=null,focusSaved=null,fresh=false,strict=false,guardAt=-Infinity,pointer=null,key=null,blocked=0,staleCallbacks=0;
 let holdNotified=false;
 const incarnation=createModalIncarnationWatch(menu,()=>{retainLocked();});
 function notifyReadiness(){if(!disposed&&typeof onReadinessChange==="function")onReadinessChange();}
 function notifyHold(){if(!holdNotified){holdNotified=true;onTerminalHold?.();}}
 let releaseDecorations=null;
 let prepared=null,preparedFocus=null,preparedReady=false,preparedCommitted=false,preparedReleased=false,guideStarted=false,preparedAt=-Infinity;
 const tasks=new Map(),observed=new WeakSet(),listen={capture:true,passive:false},targets=[host,shadow,menu,trigger,tail];
 const allows=()=>!locked&&!failed&&!disposed;
 const hostAllows=()=>{try{return !hostInputAllowed||hostInputAllowed()===true;}catch{return false;}};
 const allowsInput=()=>allows()&&hostAllows();
 const hostEventValid=()=>{try{return !hostEventAllowed||hostEventAllowed()===true;}catch{return false;}};
 const hostFresh=()=>{try{return !hostFreshInputAllowed||hostFreshInputAllowed()===true;}catch{return false;}};
 function freshEvent(e){
  if(!strict)return e.isTrusted===true;
  let floor=guardAt;try{if(typeof authorizeRelease==="function"){if(typeof hostInputFloor!=="function")return false;floor=hostInputFloor(epoch);}}catch{return false;}
  return Number.isFinite(floor)&&floor>=guardAt&&e.isTrusted===true&&Number.isFinite(e.timeStamp)&&e.timeStamp>floor&&e.timeStamp<=performance.now();
 }
 // The callback token remains invalid even if the browser already queued it
 // before cancelAnimationFrame/clearTimeout/cancelIdleCallback.
 function schedule(scheduleNative,cancelNative,fn,signal=false){
  if(!allows())return 0;
  const token={};const callback=(...args)=>{
   if(!tasks.has(token)||!allows()){staleCallbacks++;return;}
   if(!hostAllows()){staleCallbacks++;holdFailed(epoch);return;} // a shared frame must not execute during host interlock
   tasks.delete(token);ticket=null;try{fn(...args);}finally{if(signal)notifyReadiness();}
  };
  const native=scheduleNative(callback);tasks.set(token,()=>cancelNative(native));return token;
 }
 function cancel(token){const cleanup=tasks.get(token);if(cleanup){tasks.delete(token);cleanup();}}
 function cancelAll(){for(const token of [...tasks.keys()])cancel(token);}
 function timer(fn,delay){return schedule(cb=>setTimeout(cb,delay),id=>clearTimeout(id),fn,true);}
 function frame(fn){return schedule(queueFrame,cancelFrame,fn);}
 function idle(fn,options){if(typeof requestIdleCallback!=="function"||typeof cancelIdleCallback!=="function")return 0;return schedule(cb=>requestIdleCallback(cb,options),id=>cancelIdleCallback(id),fn,true);}
 function clearActivation(){pointer=key=null;}
 function clearPrepared(){releaseDecorations=null;prepared=preparedFocus=null;preparedReady=preparedCommitted=preparedReleased=guideStarted=false;preparedAt=-Infinity;}
 function freshWorldMotion(e){return allowsInput()&&(!strict||e?.type==="pointermove"&&freshEvent(e)&&Number.isFinite(e.movementX)&&Number.isFinite(e.movementY)&&!!(e.movementX||e.movementY));}
 function retainLocked(){locked=true;failed=true;cancelAll();clearActivation();for(const [el] of inertSaved??[])try{el.inert=true;}catch{}notifyHold();return false;}
 function sameModal(){if(!incarnation.clean()||!!menu.open!==openAtLock)return retainLocked();return !failed;}
 function capture(e){
  if(disposed||observed.has(e))return;observed.add(e);
  const t=e.type,a=target(e),trusted=freshEvent(e);
  if((t==="animationend"||t==="transitionend")&&onReadinessChange)queueMicrotask(notifyReadiness);
  if(!allowsInput()||!hostEventValid()){blocked++;stop(e);return;}
  // During a host defer, let only original already-running authored CSS
  // completions reach their existing phase checks. New hover/guide/link/
  // keyboard/focus actions cannot create timers, frames, or open a modal.
  if(!hostFresh()&&!(e.isTrusted===true&&(t==="animationend"||t==="transitionend"))){clearActivation();blocked++;stop(e);return;}
  ticket=null;
  if(!strict)return;
  if(t==="animationend"||t==="transitionend")return;
  if(!trusted&&["focus","blur","focusin","focusout","wheel","touchstart","touchmove","touchend","contextmenu","dragstart"].includes(t)){blocked++;stop(e);return;}
  if(t==="pointermove"){pointer=trusted?moveViewPointer(pointer,a,e):null;if(!trusted||!Number.isFinite(e.movementX)||!Number.isFinite(e.movementY)||!(e.movementX||e.movementY)){blocked++;stop(e);return;}fresh=true;return;}
  // New layout can dispatch pointerenter/leave, focus and blur without user
  // action. No hover action until a real subsequent pointer movement.
  if((t==="pointerenter"||t==="pointerleave")&&(!fresh||!trusted)){if(t==="pointerleave")pointer=trusted?leaveViewPointer(pointer,a,e):null;blocked++;stop(e);return;}
  if(t==="pointerdown"){pointer=trusted?startViewPointer(epoch,a,e):null;key=null;if(!trusted){blocked++;stop(e);}return;}
  if(t==="pointerup"){pointer=trusted?finishViewPointer(pointer,epoch,a,e):null;if(!trusted){blocked++;stop(e);}return;}
  if(t==="pointercancel"){pointer=null;return;}
  if(t==="pointerleave"){pointer=trusted?leaveViewPointer(pointer,a,e):null;return;}
  if(t==="keydown"){key=trusted&&actionKeys.has(e.key)?{epoch,a,name:e.key}:null;if(!trusted){blocked++;stop(e);}return;}
  if((t==="keyup"||t==="keypress")&&actionKeys.has(e.key)&&(!trusted||key?.epoch!==epoch||key.name!==e.key||key.a!==a)){blocked++;stop(e);return;}
  if(t==="click"||t==="auxclick"){
   const p=pointer,k=key;clearActivation();
   const physical=trusted&&consumeViewPointer(p,epoch,a,e,t==="click"?0:e.button);
   const keyboard=t==="click"&&trusted&&e.detail===0&&k?.epoch===epoch&&k.a===a&&k.name!=="Escape";
   if(!physical&&!keyboard){blocked++;stop(e);}return;
  }
  if(t==="cancel"){const k=key;key=null;if(!trusted||k?.epoch!==epoch||k.name!=="Escape"){blocked++;stop(e);}return;}
  if(t==="submit"||t==="dblclick"){blocked++;stop(e);}
 }
 for(const el of targets)for(const t of events)el.addEventListener(t,capture,listen);
 const inertTargets=[host,menu,trigger,tail];
 function closedTriggerDecoration(a){
  if(openAtLock||menu.open||focusSaved!==trigger||shadow.activeElement!==trigger||typeof globalThis.CSSTransition!=="function")return false;
  const title=trigger.querySelector?.(":scope > span");
  return !!title&&a instanceof globalThis.CSSTransition&&a.effect?.target===title&&!a.effect?.pseudoElement&&["opacity","transform"].includes(a.transitionProperty)&&(a.pending||a.playState==="running");
 }
 function cssState(allowedDecorations=null){
  // getAnimations({subtree:true}) must include real owner descendants. The
  // opening/receding/backdrop phases have additional explicit source guards.
  if(![menu,trigger,tail].every(el=>typeof el.getAnimations==="function"))return "hold";
  try{return [menu,trigger,tail].every(el=>el.getAnimations({subtree:true}).every(a=>!a.pending&&(a.playState==="finished"||a.playState==="idle")||allowedDecorations?.has(a)&&closedTriggerDecoration(a)))?"ready":"defer";}catch{return "hold";}
 }
 function idleCss(allowedDecorations=null){return cssState(allowedDecorations)==="ready";}
 function readyForQuiesce(){if(!allows()||!incarnation.supported()||!inertTargets.every(el=>"inert" in el))return "hold";const css=cssState();return css==="hold"?"hold":ports.stable()&&css==="ready"?"ready":"defer";}
 function quiesceCommitted(next){
  if(!allows()||!incarnation.supported()||!Number.isSafeInteger(next)||next<=epoch||!inertTargets.every(el=>"inert" in el))return false;
  ticket=null;
  // Accepted link close runs once under old authority. It must not hold
  // while waiting on a zero-delay timer or replay anchor navigation.
  if(!ports.settleAccepted()||!ports.stable()||!idleCss())return false;
  ticket=next;ticketOpen=!!menu.open;return true;
 }
 function canSuspend(next){return allows()&&!prepared&&next===ticket&&!!menu.open===ticketOpen&&ports.stable()&&idleCss()&&incarnation.supported();}
 function suspendView(next){
  if(!canSuspend(next)||!incarnation.begin())return false;
  epoch=next;ticket=null;locked=true;laidOut=false;openAtLock=!!menu.open;fresh=false;clearActivation();
  focusSaved=shadow.activeElement;inertSaved=inertTargets.map(el=>[el,el.inert]);cancelAll();
  try{for(const [el] of inertSaved)el.inert=true;ports.suspend();}catch{return retainLocked();}
  return sameModal();
 }
 function layoutLocked(next){
  if(!locked||failed||next!==epoch||laidOut)return false;
  if(!sameModal())return false;
  try{ports.layout();laidOut=true;return sameModal();}catch{return retainLocked();}
 }
 function holdFailed(next){
  if(disposed||!Number.isSafeInteger(next)||next<epoch)return false;
  if(!inertSaved){inertSaved=inertTargets.map(el=>[el,el.inert]);openAtLock=!!menu.open;focusSaved=shadow.activeElement;}
  epoch=next;ticket=null;retainLocked();
  // Also clear owner-local frame/dwell handles after a partial later
  // release. Preserve all actual DOM/guide state; do not close the menu.
  try{ports.suspend();}catch{}return true;
 }
 function failLocked(next){return locked&&epoch===next?holdFailed(next):false;}
 function preparedCoherent(){return !disposed&&!failed&&sameModal()&&shadow.activeElement===preparedFocus&&ports.stable()&&idleCss(releaseDecorations);}
 function prepareResumeAfterGuard(next){
  if(!locked||failed||prepared||next!==epoch||!laidOut||!sameModal())return false;
  try{
   for(const [el,value] of inertSaved)el.inert=value;
   // Keep capture locked during fallible focus/inert restoration; no guide
   // callback or previousTime reset yet, even if this owner prepares first.
   if(focusSaved?.isConnected&&!focusSaved.disabled&&!focusSaved.hidden&&!focusSaved.inert&&(!openAtLock||menu.contains(focusSaved))){focusSaved.focus({preventScroll:true});if(shadow.activeElement!==focusSaved)return retainLocked();}
  }catch{return retainLocked();}
  // The old view required idle authored CSS before suspension. Restoring
  // genuine closed-trigger focus/inert can create native opacity/2px title
  // transitions. They cannot change the trigger's owned box, modal state,
  // guide or input and have no author action callback. Preserve those exact
  // native transition instances; reject any new/panel/other animation.
  try{releaseDecorations=new Set(!openAtLock&&!menu.open&&focusSaved===trigger&&shadow.activeElement===trigger?trigger.getAnimations({subtree:true}).filter(closedTriggerDecoration):[]);}catch{return retainLocked();}
  if(!sameModal()||!ports.stable()||!idleCss(releaseDecorations))return retainLocked();
  preparedFocus=shadow.activeElement;preparedAt=performance.now();if(!Number.isFinite(preparedAt))return retainLocked();
  prepared=Object.freeze({epoch:next});return prepared;
 }
 function readyToCommit(token){
  if(!locked||prepared!==token||!token||preparedCommitted)return false;
  if(!preparedCoherent())return retainLocked();preparedReady=true;return true;
 }
 // Pure metadata. Even a successfully committed first owner stays locked
 // until the second owner also commits and the arbiter releases.
 function commitPrepared(token){
  if(!locked||failed||prepared!==token||!token||!preparedReady||preparedCommitted)return false;
  preparedCommitted=true;return true;
 }
 function readyToRelease(token){
  if(!locked||prepared!==token||!token||!preparedCommitted)return false;
  return preparedCoherent()||retainLocked();
 }
 function releaseInternal(token,boundary){
  if(!locked||failed||prepared!==token||!token||!preparedCommitted||preparedReleased||!Number.isFinite(boundary)||boundary<preparedAt)return false;
  guardAt=boundary;strict=true;fresh=false;clearActivation();preparedReleased=true;locked=false;return true;
 }
 function releasePrepared(token,authority){
  if(!locked||failed||prepared!==token||!token||!preparedCommitted||preparedReleased||!authority||authority.epoch!==epoch||typeof authorizeRelease!=="function")return false;
  try{if(authorizeRelease(authority,epoch)!==true)return false;}catch{return false;}
  return releaseInternal(token,authority.committedAt);
 }
 // Caller starts only after BOTH owner releases and upstream arbiter
 // committed. Exactly one original reset/rebase/guide queue; no replay.
 function startCommittedGuide(token){
  if(locked||failed||prepared!==token||!token||!preparedReleased||guideStarted||!preparedCoherent())return false;
  guideStarted=true;
  try{ports.resume();}catch{return retainLocked();}
  return preparedCoherent()||retainLocked();
 }
 function sealPrepared(token){
  if(locked||failed||prepared!==token||!token||!preparedReleased||!guideStarted)return false;
  if(!preparedCoherent())return retainLocked();
  try{incarnation.stop();}catch{return retainLocked();}
  inertSaved=focusSaved=null;laidOut=false;clearPrepared();return true;
 }
 // Legacy single-owner source test helper only. Multi-owner coordinator
 // must keep capture/arbiter locked through BOTH prepares/commits.
 function resumeAfterGuard(next){
  if(typeof authorizeRelease==="function")return false; // multi-owner host must use split ports
  const token=prepareResumeAfterGuard(next);if(!token)return false;
  if(!readyToCommit(token)||!commitPrepared(token)||!readyToRelease(token)||!releaseInternal(token,performance.now())||!startCommittedGuide(token)||!sealPrepared(token)){holdFailed(next);return false;}return true;
 }
 function unexpectedClose(){if(locked&&(!incarnation.clean()||!!menu.open!==openAtLock)){retainLocked();return true;}return false;}
 function dispose(){disposed=true;incarnation.stop();cancelAll();for(const el of targets)for(const t of events)el.removeEventListener(t,capture,listen);clearActivation();clearPrepared();}
 return Object.freeze({timer,frame,idle,cancel,allows,allowsInput,freshWorldMotion,freshMotion:()=>!strict||fresh,readyForQuiesce,notifyReadiness,quiesceCommitted,canSuspend,suspendView,layoutLocked,prepareResumeAfterGuard,readyToCommit,commitPrepared,readyToRelease,releasePrepared,startCommittedGuide,sealPrepared,resumeAfterGuard,failLocked,holdFailed,unexpectedClose,dispose,
  snapshot:()=>Object.freeze({epoch,locked,failed,laidOut,strict,fresh,openAtLock,prepared:!!prepared,preparedReady,preparedCommitted,preparedReleased,guideStarted,pending:tasks.size,blocked,staleCallbacks})});
}
