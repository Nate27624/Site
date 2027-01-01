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
const INPUT_EVENTS=["pointerdown","pointerup","pointercancel","pointermove","pointerleave","click","auxclick","dblclick","keydown","keyup","keypress","cancel","beforeinput","input","change","submit","compositionstart","compositionupdate","compositionend","paste","cut","drop","dragstart","contextmenu","focusin","focusout","wheel","touchstart","touchmove","touchend"];
const actionKeys=new Set(["Enter"," ","Spacebar","Escape"]);
const activationTarget=e=>{const a=e.composedPath?.()[0]??e.target;return a?.closest?.("button,input,textarea,a")??a;};
function stop(e){e.preventDefault?.();e.stopImmediatePropagation?.();e.stopPropagation?.();}
const live=el=>!!el&&el.isConnected!==false&&!el.disabled&&!el.hidden;
export function createMailboxViewSuspension({host,root,dialog,fields,scrollElements,requireSceneButton,active,onClose,sync}){
 need(host&&root&&dialog&&Array.isArray(fields)&&Array.isArray(scrollElements)&&typeof active==="function"&&typeof onClose==="function"&&typeof sync==="function","owner ports");
 let sceneButton=null,disposed=false,reportedOpen=!!dialog.open,locked=false,failed=false,epoch=-1,quiesced=null,laidOut=false,lockedOpen=false,
  savedInert=null,savedFocus=null,savedScroll=null,lockedValues=null,acceptedValues=null,storageDirty=false,storageDeferred=0,storageSyncs=0,storageAttempts=0,blockedEvents=0,closedNotifications=0,
  composing=false,compositionEnding=false,strictFresh=false,guardAt=-Infinity,pointer=null,key=null,input=null,unexpectedClose=false;
 const incarnation=createModalIncarnationWatch(dialog,()=>{unexpectedClose=true;failed=true;});
 const observed=new WeakSet(),targets=[host,root,dialog],listenOptions={capture:true,passive:false};
 function clearActivation(){pointer=null;key=null;input=null;}
 function retainLocked(){locked=true;failed=true;clearActivation();for(const {el} of savedInert??[])try{el.inert=true;}catch{}return false;}
 function sameModal(){if(!incarnation.clean()||!!dialog.open!==lockedOpen){unexpectedClose=true;return retainLocked();}return !failed;}
 function allowsActions(){return !disposed&&!locked&&!failed;}
 function beforeOpen(){if(!allowsActions())return false;if(!dialog.open&&reportedOpen)closed();return allowsActions()&&!reportedOpen&&!dialog.open;}
 function opened(){need(allowsActions()&&dialog.open&&!reportedOpen,"unexpected original open");reportedOpen=true;quiesced=null;}
 // Native dialog.close() changes open synchronously but delivers close later.
 // Settle a previously accepted close exactly once under the old authority.
 function closed(){
  if(disposed)return;
  if(locked){if(!incarnation.clean()||!!dialog.open!==lockedOpen){unexpectedClose=true;retainLocked();}return;}
  if(dialog.open||!reportedOpen)return;
  reportedOpen=false;quiesced=null;closedNotifications++;onClose();
 }
 function updatedFields(){if(!locked)acceptedValues=fields.map(el=>el.value);}
 function deferStorage(){if(!locked)return false;storageDirty=true;storageDeferred++;return true;}
 function capture(e){
  if(disposed||observed.has(e))return;observed.add(e);
  if(locked||failed){
   // Inert/beforeinput must prevent real changes. If a browser nevertheless
   // mutates a field before a noncancelable input, retain that text in DOM,
   // keep original draft/memory mounted, and fail locked; never silently save
   // or overwrite possible user text.
   if(e.type==="input"&&lockedValues&&fields.some((el,i)=>el.value!==lockedValues[i]))failed=true;
   blockedEvents++;stop(e);return;
  }
  // A genuine event which interleaves quiesce and lock invalidates its ticket.
  quiesced=null;
  const t=e.type,a=activationTarget(e),trusted=e.isTrusted===true&&(!strictFresh||Number.isFinite(e.timeStamp)&&e.timeStamp>guardAt&&e.timeStamp<=performance.now()+1);
  if(t==="compositionstart"&&trusted){composing=true;compositionEnding=false;}
  if(t==="compositionend"&&trusted){composing=false;compositionEnding=true;}
  // Composition may deliver its final input after compositionend. Keep a
  // conservative HOLD until that input is observed. Canceled IME without final input is held.
  if(!strictFresh){
   if(t==="input"&&trusted&&!e.isComposing&&!composing)compositionEnding=false;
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
  if(t==="beforeinput"){input=trusted&&fields.includes(a)?{epoch,a}:null;if(!input){blockedEvents++;stop(e);}return;}
  if(t==="input"){
   const i=input;input=null;
   if(!trusted||i?.epoch!==epoch||i.a!==a){
    blockedEvents++;stop(e);
    if(acceptedValues&&fields.some((el,k)=>el.value!==acceptedValues[k])){
     // An unexpected post-guard input without fresh beforeinput authority
     // is unqualified. Preserve both mounted draft and current text, lock
     // again, and report failure to the owning view; no implicit write.
     locked=true;failed=true;lockedOpen=!!dialog.open;lockedValues=fields.map(el=>el.value);
     savedInert=[host,dialog,...(sceneButton?[sceneButton]:[])].map(el=>({el,value:el.inert===true}));
     for(const {el} of savedInert)el.inert=true;clearActivation();
    }return;
   }
   acceptedValues=fields.map(el=>el.value);
   if(!e.isComposing&&!composing)compositionEnding=false;
  }
 }
 function install(el){for(const t of INPUT_EVENTS)el.addEventListener(t,capture,listenOptions);}
 function uninstall(el){for(const t of INPUT_EVENTS)el.removeEventListener(t,capture,listenOptions);}
 for(const el of targets)install(el);
 function attachSceneButton(button){
  need(!disposed&&!locked&&!sceneButton&&button&&typeof button.addEventListener==="function","scene button ownership");
  sceneButton=button;install(button);return true;
 }
 function quiesceCommitted(nextEpoch){
  if(disposed||locked||failed||!incarnation.supported()||composing||compositionEnding||requireSceneButton&&!sceneButton||![host,dialog,...(sceneButton?[sceneButton]:[])].every(el=>"inert" in el))return false;
  need(Number.isSafeInteger(nextEpoch)&&nextEpoch>epoch,"stale quiesce epoch");
  if(!dialog.open&&reportedOpen)closed();
  if(!!dialog.open!==reportedOpen)return false;
  quiesced=nextEpoch;return true;
 }
 function suspendView(nextEpoch){
  if(disposed||locked||failed||quiesced!==nextEpoch||composing||compositionEnding||!!dialog.open!==reportedOpen)return false;
  if(!incarnation.begin())return false;
  epoch=nextEpoch;quiesced=null;locked=true;laidOut=false;lockedOpen=!!dialog.open;clearActivation();
  const a=active(),el=root.activeElement;
  savedFocus=lockedOpen&&fields.includes(el)&&live(el)&&a&&!a.deleted?{el,id:a.id,created:a.created,value:el.value,
   start:el.selectionStart,end:el.selectionEnd,direction:el.selectionDirection}:null;
  lockedValues=fields.map(el=>el.value);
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
 function failLocked(nextEpoch){
  if(disposed||!locked||nextEpoch!==epoch)return false;
  retainLocked();return true;
 }
 function resumeAfterGuard(nextEpoch){
  if(disposed||!locked||failed||nextEpoch!==epoch||!laidOut||unexpectedClose||!sameModal())return false;
  // Clear pending storage only after every original read/merge succeeded.
  // A failure retains both the mounted draft and the dirty notification.
  if(storageDirty){storageAttempts++;try{if(sync(true)!==true)return retainLocked();}catch{return retainLocked();}storageSyncs++;storageDirty=false;}
  if(!sameModal())return false;
  const a=active(),focus=savedFocus;
  lockedValues=fields.map(el=>el.value); // validated merge, not unexpected input
  try{
   for(const {el,value} of savedInert)el.inert=value;
   if(focus&&dialog.open&&a&&!a.deleted&&a.id===focus.id&&a.created===focus.created&&live(focus.el)){
    focus.el.focus({preventScroll:true});
    if(root.activeElement===focus.el&&focus.el.value===focus.value&&Number.isInteger(focus.start)&&Number.isInteger(focus.end)){
     focus.el.setSelectionRange(focus.start,focus.end,focus.direction??"none");
    }
   }
   for(const {el,x,y} of savedScroll)if(el.isConnected!==false){if(Number.isFinite(x))el.scrollLeft=x;if(Number.isFinite(y))el.scrollTop=y;}
  }catch{return retainLocked();}
  // A synchronous focus/input callback or close/reopen must not publish the
  // guard or lose the saved inert snapshot. No implicit save or restoration.
  if(!sameModal()||active()!==a||storageDirty||fields.some((el,k)=>el.value!==lockedValues[k]))return retainLocked();
  incarnation.stop();guardAt=performance.now();locked=false;strictFresh=true;acceptedValues=fields.map(el=>el.value);lockedValues=null;clearActivation();
  savedFocus=savedScroll=savedInert=null;laidOut=false;return true;
 }
 function dispose(){
  if(disposed)return;disposed=true;incarnation.stop();
  for(const el of targets)uninstall(el);if(sceneButton)uninstall(sceneButton);
  // Real page lifetime disposal may remove owner and outside scene button.
  // Restore only the external control's prior inert value if still present.
  if(savedInert&&sceneButton){const old=savedInert.find(x=>x.el===sceneButton);if(old)sceneButton.inert=old.value;}
  clearActivation();savedFocus=savedScroll=savedInert=null;
 }
 const port=F({attachSceneButton,quiesceCommitted,suspendView,layoutLocked,resumeAfterGuard,failLocked,
  snapshot:()=>F({epoch,locked,failed,laidOut,composing,compositionEnding,storageDirty,storageDeferred,storageSyncs,storageAttempts,blockedEvents,closedNotifications,reportedOpen,unexpectedClose,sceneButtonAttached:!!sceneButton})});
 return F({port,allowsActions,beforeOpen,opened,closed,updatedFields,deferStorage,dispose});
}
