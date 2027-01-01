import {createModalIncarnationWatch} from "./modal-incarnation-watch.js";
import {startViewPointer,finishViewPointer,leaveViewPointer,moveViewPointer,consumeViewPointer} from "./view-pointer-epoch.js";
// Optional owner-local view lock. No renderer/arbiter selects this source port
// by default. It never closes/reopens a modal, saves a draft or owns a clock.
// The caller must settle the arbiter under the old committed view, then lock
// synchronously, lay out once, and invoke resumeAfterGuard only after a full
// guarded GPU presentation. Browser top-layer/IME/focus behavior remains HOLD
// until a real browser acceptance test; this module is source-only.
const F=Object.freeze;
const need=(ok,what)=>{if(!ok)throw Error("Mailbox view suspension: "+what);};
const INPUT_EVENTS=["pointerdown","pointerup","pointercancel","pointermove","pointerleave","click","auxclick","dblclick","keydown","keyup","keypress","cancel","beforeinput","input","change","submit","compositionstart","compositionupdate","compositionend","copy","paste","cut","drop","dragstart","dragenter","dragover","dragleave","dragend","contextmenu","focus","blur","focusin","focusout","wheel","touchstart","touchmove","touchend","touchcancel"];
const actionKeys=new Set(["Enter"," ","Spacebar","Escape"]);
const focusEvents=new Set(["focus","blur","focusin","focusout"]);
const compositionEvents=new Set(["compositionstart","compositionupdate","compositionend"]);
const unsafeUncancelable=new Set(["copy","paste","cut","drop","dragstart","dragenter","dragover","wheel","touchstart","touchmove","touchend"]);
const mutationEvents=new Set(["beforeinput","input","change","paste","cut","drop","compositionstart","compositionupdate","compositionend"]);
const activationTarget=e=>{const a=e.composedPath?.()[0]??e.target;return a?.closest?.("button,input,textarea,a")??a;};
function stop(e){if(e.cancelable!==false)e.preventDefault?.();e.stopImmediatePropagation?.();e.stopPropagation?.();}
const live=el=>!!el&&el.isConnected!==false&&!el.disabled&&!el.hidden;
export function createMailboxViewSuspension({host,root,dialog,fields,scrollElements,requireSceneButton,active,onClose,sync,authorizeRelease=null,hostInputAllowed=null,hostEventAllowed=null,hostFreshInputAllowed=null,hostInputFloor=null,actionFocusTargets=()=>[],onReadinessChange=null,onTerminalHold=null}){
 need(host&&root&&dialog&&Array.isArray(fields)&&Array.isArray(scrollElements)&&typeof active==="function"&&typeof onClose==="function"&&typeof sync==="function","owner ports");
 let sceneButton=null,disposed=false,reportedOpen=!!dialog.open,locked=false,failed=false,epoch=-1,quiesced=null,laidOut=false,lockedOpen=false,
  savedInert=null,savedFocus=null,savedScroll=null,lockedIdentity=null,lockedOriginalValues=null,lockedValues=null,acceptedValues=null,acceptedFocus=null,storageDirty=false,storageDeferred=0,storageSyncs=0,storageAttempts=0,blockedEvents=0,closedNotifications=0,
  composing=false,compositionEnding=false,compositionTarget=null,strictFresh=false,guardAt=-Infinity,pointer=null,key=null,input=null,unexpectedClose=false;
 let holdNotified=false;
 const incarnation=createModalIncarnationWatch(dialog,()=>{unexpectedClose=true;retainLocked();});
 function notifyReadiness(){if(!disposed&&typeof onReadinessChange==="function")onReadinessChange();}
 function notifyHold(){if(!holdNotified){holdNotified=true;onTerminalHold?.();}}
 let prepared=null,preparedState=null,preparedReady=false,preparedCommitted=false,preparedReleased=false,preparedAt=-Infinity;
 const observed=new WeakSet(),targets=[host,root,dialog],listenOptions={capture:true,passive:false};
 function clearActivation(){pointer=null;key=null;input=null;}
 function clearPrepared(){prepared=preparedState=null;preparedReady=preparedCommitted=preparedReleased=false;preparedAt=-Infinity;}
 function retainLocked(){locked=true;failed=true;clearActivation();for(const {el} of savedInert??[])try{el.inert=true;}catch{}notifyHold();return false;}
 function sameModal(){if(!incarnation.clean()||!!dialog.open!==lockedOpen){unexpectedClose=true;return retainLocked();}return !failed;}
 function hostAllows(){try{return !hostInputAllowed||hostInputAllowed()===true;}catch{return false;}}
 function allowsActions(){return !disposed&&!locked&&!failed&&hostAllows();}
 function hostEventValid(){try{return !hostEventAllowed||hostEventAllowed()===true;}catch{return false;}}
 function hostFresh(){try{return !hostFreshInputAllowed||hostFreshInputAllowed()===true;}catch{return false;}}
 const compositionType=t=>["insertCompositionText","deleteCompositionText","insertFromComposition","deleteByComposition"].includes(t);
 function freshEvent(e){
  if(!strictFresh)return e.isTrusted===true;
  let floor=guardAt;try{if(typeof authorizeRelease==="function"){if(typeof hostInputFloor!=="function")return false;floor=hostInputFloor(epoch);}}catch{return false;}
  return Number.isFinite(floor)&&floor>=guardAt&&e.isTrusted===true&&Number.isFinite(e.timeStamp)&&e.timeStamp>floor&&e.timeStamp<=performance.now();
 }
 const knownActions=()=>[dialog,...actionFocusTargets()];
 const focusEligible=el=>live(el)&&dialog.contains(el)&&!el.inert;
 function focusSupported(){const el=root.activeElement,a=active();return !dialog.open||!focusEligible(el)||fields.includes(el)&&!!a&&!a.deleted||knownActions().includes(el);}
 const identity=a=>a?{id:a.id,created:a.created,deleted:!!a.deleted}:null;
 const sameIdentity=(a,b)=>!a&&!b||!!a&&!!b&&a.id===b.id&&a.created===b.created&&a.deleted===b.deleted;
 const selectionMatches=(el,s)=>el.selectionStart===s.start&&el.selectionEnd===s.end&&el.selectionDirection===(s.direction??"none");
 const scrollMatches=s=>(!Number.isFinite(s.x)||s.el.scrollLeft===s.x)&&(!Number.isFinite(s.y)||s.el.scrollTop===s.y);
 function beforeOpen(){if(!allowsActions())return false;if(!dialog.open&&reportedOpen)closed();return allowsActions()&&!reportedOpen&&!dialog.open;}
 function opened(){need(allowsActions()&&dialog.open&&!reportedOpen,"unexpected original open");reportedOpen=true;quiesced=null;}
 // Native dialog.close() changes open synchronously but delivers close later.
 // Settle a previously accepted close exactly once under the old authority.
 function closed(){
  if(disposed)return;
  if(locked){if(!incarnation.clean()||!!dialog.open!==lockedOpen){unexpectedClose=true;retainLocked();}return;}
  if(dialog.open||!reportedOpen)return;
  reportedOpen=false;quiesced=null;closedNotifications++;onClose();notifyReadiness();
 }
 function updatedFields(){if(!locked)acceptedValues=fields.map(el=>el.value);}
 function deferStorage(){if(!locked&&hostAllows())return false;storageDirty=true;storageDeferred++;return true;}
 function mutated(expected){return !!expected&&fields.some((el,i)=>el.value!==expected[i]);}
 function rejectStale(e){
  // All listed owner paths, not just click/input. A stale clipboard, wheel,
  // touch, focus or IME event cannot gain default browser behavior merely
  // because it arrives after final host release.
  blockedEvents++;clearActivation();stop(e);
  const noncancelable=e.cancelable===false;
  if(mutated(acceptedValues)||noncancelable&&(compositionEvents.has(e.type)||unsafeUncancelable.has(e.type)||focusEvents.has(e.type)&&root.activeElement!==acceptedFocus))holdFailed(epoch);
 }
 function capture(e){
  if(disposed||observed.has(e))return;observed.add(e);
  if(locked||failed||!hostAllows()||!hostEventValid()){
   // Inert/beforeinput must prevent real changes. If a browser nevertheless
   // mutates a field before a noncancelable input, retain that text in DOM,
   // keep original draft/memory mounted, and fail locked; never silently save
   // or overwrite possible user text.
   const expected=lockedValues??acceptedValues;
   if(mutationEvents.has(e.type)&&mutated(expected)||e.cancelable===false&&(compositionEvents.has(e.type)||unsafeUncancelable.has(e.type)||!locked&&strictFresh&&focusEvents.has(e.type)&&root.activeElement!==acceptedFocus))holdFailed(epoch);
   blockedEvents++;stop(e);return;
  }
  // A genuine event which interleaves quiesce and lock invalidates its ticket.
  quiesced=null;
  const t=e.type,a=activationTarget(e),trusted=freshEvent(e);
  if(!hostFresh()){
   // Only a composition already accepted on this exact field may finish.
   // An ambiguous plain insertText after compositionend is not proof of
   // that continuation. Preserve text and HOLD rather than admit a fresh
   // edit or invent a native IME sequence.
   const same=trusted&&compositionTarget!==null&&a===compositionTarget;
   const continuation=same&&(composing||compositionEnding);
   if(continuation&&composing&&["keydown","keyup","keypress"].includes(t)&&e.isComposing===true){e.stopImmediatePropagation?.();e.stopPropagation?.();return;}
   const focusCompletion=trusted&&focusEvents.has(t);
   const compCompletion=continuation&&composing&&(t==="compositionupdate"||t==="compositionend");
   const beforeCompletion=continuation&&t==="beforeinput"&&compositionType(e.inputType);
   const inputCompletion=continuation&&t==="input"&&compositionType(e.inputType)&&input?.epoch===epoch&&input.a===a&&input.composition===true;
   if(!focusCompletion&&!compCompletion&&!beforeCompletion&&!inputCompletion){
    pointer=key=null;
    if(continuation&&compositionEnding&&["beforeinput","input"].includes(t)&&!compositionType(e.inputType)||mutationEvents.has(t)&&mutated(acceptedValues)||e.cancelable===false&&(compositionEvents.has(t)||unsafeUncancelable.has(t)))holdFailed(epoch);
    blockedEvents++;stop(e);return;
   }
  }
  if(onReadinessChange&&(focusEvents.has(t)||t==="compositionend"||t==="input"&&compositionEnding&&!e.isComposing))queueMicrotask(notifyReadiness);
  if(strictFresh&&!trusted){rejectStale(e);return;}
  if(strictFresh&&focusEvents.has(t))acceptedFocus=root.activeElement;
  if(t==="compositionstart"&&trusted){composing=true;compositionEnding=false;compositionTarget=fields.includes(a)?a:null;}
  if(t==="compositionend"&&trusted){composing=false;compositionEnding=true;}
  // Composition may deliver its final input after compositionend. Keep a
  // conservative HOLD until that input is observed. Canceled IME without final input is held.
  if(!strictFresh){
   if(t==="input"&&trusted&&!e.isComposing&&!composing){compositionEnding=false;compositionTarget=null;}
   return;
  }
  // New trusted pointer/key epochs only; DOM cannot replay an old click or
  // a keyboard default started before view suspension.
  if(t==="pointerdown"){pointer=trusted&&e.button===0?startViewPointer(epoch,a,e):null;key=null;if(!trusted){blockedEvents++;stop(e);}return;}
  if(t==="pointerup"){pointer=trusted?finishViewPointer(pointer,epoch,a,e):null;if(!trusted){blockedEvents++;stop(e);}return;}
  if(t==="pointercancel"){pointer=null;return;}
  if(t==="pointermove"){pointer=trusted?moveViewPointer(pointer,a,e):null;if(!trusted){blockedEvents++;stop(e);}return;}
  if(t==="pointerleave"){pointer=trusted?leaveViewPointer(pointer,a,e):null;return;}
  if(t==="keydown"){if(trusted&&actionKeys.has(e.key))key={epoch,a,name:e.key};else key=null;if(!trusted){blockedEvents++;stop(e);}return;}
  if((t==="keyup"||t==="keypress")&&actionKeys.has(e.key)&&(!trusted||key?.epoch!==epoch||key.name!==e.key||key.a!==a)){blockedEvents++;stop(e);return;}
  if(t==="click"){
   const p=pointer,k=key;pointer=key=null;
   const physical=trusted&&e.detail>0&&consumeViewPointer(p,epoch,a,e,0);
   const keyboard=trusted&&e.detail===0&&k?.epoch===epoch&&k.a===a&&k.name!=="Escape";
   if(!physical&&!keyboard){blockedEvents++;stop(e);}return;
  }
  if(t==="cancel"){const k=key;key=null;if(!trusted||k?.epoch!==epoch||k.name!=="Escape"){blockedEvents++;stop(e);}return;}
  if(t==="auxclick"||t==="dblclick"||t==="submit"){blockedEvents++;stop(e);return;}
  if(t==="beforeinput"){input=trusted&&fields.includes(a)?{epoch,a,composition:a===compositionTarget&&compositionType(e.inputType)}:null;if(!input){blockedEvents++;stop(e);}return;}
  if(t==="input"){
   const i=input;input=null;
   if(!trusted||i?.epoch!==epoch||i.a!==a){
    blockedEvents++;stop(e);
    if(mutated(acceptedValues))holdFailed(epoch); // preserve both mounted draft and unexpected current text, no implicit write
    return;
   }
   acceptedValues=fields.map(el=>el.value);
   if(!e.isComposing&&!composing){compositionEnding=false;compositionTarget=null;}
  }
 }
 function install(el){for(const t of INPUT_EVENTS)el.addEventListener(t,capture,listenOptions);}
 function uninstall(el){for(const t of INPUT_EVENTS)el.removeEventListener(t,capture,listenOptions);}
 for(const el of targets)install(el);
 function attachSceneButton(button){
  need(!disposed&&!locked&&!sceneButton&&button&&typeof button.addEventListener==="function","scene button ownership");
  sceneButton=button;install(button);return true;
 }
 function readyForQuiesce(){if(disposed||locked||failed||!incarnation.supported()||requireSceneButton&&!sceneButton||![host,dialog,...(sceneButton?[sceneButton]:[])].every(el=>"inert" in el)||dialog.open&&!reportedOpen)return "hold";return !composing&&!compositionEnding&&focusSupported()?"ready":"defer";}
 function quiesceCommitted(nextEpoch){
  if(disposed||locked||failed||!focusSupported()||!incarnation.supported()||composing||compositionEnding||requireSceneButton&&!sceneButton||![host,dialog,...(sceneButton?[sceneButton]:[])].every(el=>"inert" in el))return false;
  need(Number.isSafeInteger(nextEpoch)&&nextEpoch>epoch,"stale quiesce epoch");
  if(!dialog.open&&reportedOpen)closed();
  if(!!dialog.open!==reportedOpen)return false;
  quiesced=nextEpoch;return true;
 }
 function canSuspend(nextEpoch){return !disposed&&!locked&&!failed&&!prepared&&quiesced===nextEpoch&&!composing&&!compositionEnding&&!!dialog.open===reportedOpen&&focusSupported()&&incarnation.supported();}
 function suspendView(nextEpoch){
  if(!canSuspend(nextEpoch)||!incarnation.begin())return false;
  epoch=nextEpoch;quiesced=null;locked=true;laidOut=false;lockedOpen=!!dialog.open;clearActivation();
  const a=active(),el=root.activeElement;
  savedFocus=lockedOpen&&focusEligible(el)?fields.includes(el)&&a&&!a.deleted?{kind:"field",el,id:a.id,created:a.created,value:el.value,start:el.selectionStart,end:el.selectionEnd,direction:el.selectionDirection}:knownActions().includes(el)?{kind:"action",el}:null:null;
  lockedIdentity=identity(a);lockedValues=fields.map(el=>el.value);lockedOriginalValues=lockedValues.slice();
  savedScroll=scrollElements.map(el=>({el,x:el.scrollLeft,y:el.scrollTop}));
  savedInert=[host,dialog,...(sceneButton?[sceneButton]:[])].map(el=>({el,value:el.inert===true}));
  // A showModal dialog escapes ancestor inert, hence explicitly lock both.
  try{for(const {el} of savedInert)el.inert=true;}catch{return retainLocked();}
  return sameModal();
 }
 function layoutLocked(nextEpoch,box){
  if(!locked||failed||disposed||nextEpoch!==epoch||laidOut||unexpectedClose||!sameModal())return false;
  // Geometry is already measured by the owner; this optional scene control
  // is only positioned during the committed layout, never by a second resize.
  if(sceneButton){
   need(box&&["left","top","width","height"].every(k=>Number.isFinite(box[k]))&&box.width>=0&&box.height>=0,"invalid committed mailbox geometry");
   Object.assign(sceneButton.style,Object.fromEntries(["left","top","width","height"].map(k=>[k,box[k]+"px"])));
  }
  laidOut=true;return true;
 }
 // Terminal hold is also valid for an owner whose preflight succeeded but
 // whose actual suspend was never reached. Do not close or save to recover.
 function holdFailed(nextEpoch){
  if(disposed||!Number.isSafeInteger(nextEpoch)||nextEpoch<epoch)return false;
  if(!savedInert){savedInert=[host,dialog,...(sceneButton?[sceneButton]:[])].map(el=>({el,value:el.inert===true}));lockedOpen=!!dialog.open;lockedValues=fields.map(el=>el.value);}
  epoch=nextEpoch;quiesced=null;retainLocked();return true;
 }
 function failLocked(nextEpoch){if(disposed||!locked||nextEpoch!==epoch)return false;return holdFailed(nextEpoch);}
 function preparedCoherent(){
  return !disposed&&!failed&&sameModal()&&active()===preparedState?.active&&!storageDirty&&fields.every((el,i)=>el.value===preparedState.values[i])&&root.activeElement===preparedState.focus&&(!preparedState.selection||selectionMatches(preparedState.selection.el,preparedState.selection))&&preparedState.scroll.every(scrollMatches);
 }
 function prepareResumeAfterGuard(nextEpoch){
  if(disposed||!locked||failed||prepared||nextEpoch!==epoch||!laidOut||unexpectedClose||!sameModal())return false;
  // Complete every original storage read/merge before clearing dirty.
  if(storageDirty){storageAttempts++;try{if(sync(true)!==true)return retainLocked();}catch{return retainLocked();}storageSyncs++;storageDirty=false;}
  if(!sameModal())return false;
  const a=active(),focus=savedFocus;
  lockedValues=fields.map(el=>el.value);const unchanged=sameIdentity(identity(a),lockedIdentity)&&!a?.deleted&&lockedValues.every((v,i)=>v===lockedOriginalValues?.[i]);
  let restoredSelection=null;const requiredScroll=unchanged?savedScroll.filter(s=>s.el.isConnected!==false):[];
  try{
   // DOM inert may need to be lifted to restore actual focus. The owner
   // capture gate stays locked, and the upstream arbiter is still locked.
   for(const {el,value} of savedInert)el.inert=value;
   if(focus&&dialog.open&&focusEligible(focus.el)&&(focus.kind==="action"?knownActions().includes(focus.el):a&&!a.deleted&&a.id===focus.id&&a.created===focus.created&&fields.includes(focus.el))){
    focus.el.focus({preventScroll:true});if(root.activeElement!==focus.el)return retainLocked();
    if(focus.kind==="field"&&focus.el.value===focus.value&&Number.isInteger(focus.start)&&Number.isInteger(focus.end)){
     focus.el.setSelectionRange(focus.start,focus.end,focus.direction??"none");if(!selectionMatches(focus.el,focus))return retainLocked();restoredSelection=focus;
    }
   }
   for(const {el,x,y} of savedScroll)if(el.isConnected!==false){if(Number.isFinite(x))el.scrollLeft=x;if(Number.isFinite(y))el.scrollTop=y;}
  }catch{return retainLocked();}
  if(!sameModal()||active()!==a||storageDirty||fields.some((el,k)=>el.value!==lockedValues[k])||!requiredScroll.every(scrollMatches))return retainLocked();
  preparedState={active:a,values:lockedValues.slice(),focus:root.activeElement,selection:restoredSelection,scroll:requiredScroll};
  preparedAt=performance.now();if(!Number.isFinite(preparedAt))return retainLocked();prepared=F({epoch:nextEpoch});return prepared;
 }
 function readyToCommit(token){
  if(!locked||prepared!==token||!token||preparedCommitted)return false;
  if(!preparedCoherent())return retainLocked();preparedReady=true;return true;
 }
 // Only metadata. No DOM/storage/focus/callback/guide work and capture
 // remains locked until both owners commit and the arbiter releases.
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
  guardAt=boundary;strictFresh=true;acceptedValues=preparedState.values.slice();acceptedFocus=preparedState.focus;clearActivation();preparedReleased=true;locked=false;return true;
 }
 function releasePrepared(token,authority){
  if(!locked||failed||prepared!==token||!token||!preparedCommitted||preparedReleased||!authority||authority.epoch!==epoch||typeof authorizeRelease!=="function")return false;
  try{if(authorizeRelease(authority,epoch)!==true)return false;}catch{return false;}
  return releaseInternal(token,authority.committedAt);
 }
 function sealPrepared(token){
  if(prepared!==token||!token||!preparedReleased||locked||failed)return false;
  if(!preparedCoherent())return retainLocked();
  try{incarnation.stop();}catch{return retainLocked();}
  lockedValues=lockedIdentity=lockedOriginalValues=null;savedFocus=savedScroll=savedInert=null;laidOut=false;clearPrepared();return true;
 }
 // Legacy single-owner source test helper only; a multi-owner coordinator
 // must use the split ports with the upstream arbiter and common boundary.
 function resumeAfterGuard(nextEpoch){
  if(typeof authorizeRelease==="function")return false; // multi-owner host must use split ports
  const token=prepareResumeAfterGuard(nextEpoch);
  if(!token)return false;
  if(!readyToCommit(token)||!commitPrepared(token)||!readyToRelease(token)||!releaseInternal(token,performance.now())||!sealPrepared(token)){holdFailed(nextEpoch);return false;}return true;
 }
 function dispose(){
  if(disposed)return;disposed=true;incarnation.stop();
  for(const el of targets)uninstall(el);if(sceneButton)uninstall(sceneButton);
  // Real page lifetime disposal may remove owner and outside scene button.
  // Restore only the external control's prior inert value if still present.
  if(savedInert&&sceneButton){const old=savedInert.find(x=>x.el===sceneButton);if(old)sceneButton.inert=old.value;}
  clearActivation();clearPrepared();savedFocus=savedScroll=savedInert=null;
 }
 const port=F({attachSceneButton,readyForQuiesce,quiesceCommitted,canSuspend,suspendView,layoutLocked,prepareResumeAfterGuard,readyToCommit,commitPrepared,readyToRelease,releasePrepared,sealPrepared,resumeAfterGuard,failLocked,holdFailed,
  snapshot:()=>F({epoch,locked,failed,laidOut,composing,compositionEnding,storageDirty,storageDeferred,storageSyncs,storageAttempts,prepared:!!prepared,preparedReady,preparedCommitted,preparedReleased,blockedEvents,closedNotifications,reportedOpen,unexpectedClose,sceneButtonAttached:!!sceneButton})});
 return F({port,allowsActions,beforeOpen,opened,closed,updatedFields,deferStorage,dispose});
}
