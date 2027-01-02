// Private source-only owner coordinator. The existing renderer never selects
// this port. A future runtime must provide its actual guarded presentation
// receipt and raw event admission; no synthetic input or publication bypass.
const F=Object.freeze;
const need=(v,s)=>{if(!v)throw Error("Native UI host: "+s);};
export function createNativeUiHostCoordinator({makeArbiter,eventClock=()=>performance.now(),admission,onHold=()=>{},acceptGuard,confirmGuard}){
 need(typeof makeArbiter==="function"&&typeof acceptGuard==="function"&&typeof confirmGuard==="function"&&["available","stage","mailbox","acceptedMotion","ownerEvent"].every(k=>typeof admission?.[k]==="function"),"missing private ingress/guard");
 let publication=null,releaseToken=null,mail=null,daily=null,keyboard=null,epoch=-1,phase="initial",ticket=null,queued=false,quiesced=false,layoutKey=null,layoutBox=null,lastFloor=-Infinity,terminal=false,disposed=false,layoutCount=0,publications=0;
 const motionSeen=new WeakSet();
 const guardedEventClock=()=>{const at=eventClock();return Number.isFinite(at)&&at>=lastFloor?at:NaN;};
 const arbiter=makeArbiter({viewSuspension:true,requireHostRelease:true,finalClockLast:true,eventClock:guardedEventClock,authorizeHostPublication:(token,witness,e)=>phase==="sealing"&&token===releaseToken&&witness===publication&&e===epoch&&!!publication});
 const ap=arbiter.viewSuspension;
 const available=()=>!disposed&&!terminal&&phase==="open"&&ap.hostInputAllowed()&&admission.available()===true;
 const freshOwnerAllowed=()=>!disposed&&!terminal&&phase==="open"&&ap.hostInputAllowed();
 const ownerEventAllowed=()=>{try{return !disposed&&!terminal&&ap.hostInputAllowed()&&(["open","deferred","preparing"].includes(phase))&&admission.ownerEvent(phase!=="open")===true;}catch{return false;}};
 const canOpenFresh=()=>freshOwnerAllowed()&&ownerEventAllowed();
 const ownerPorts={hostEventAllowed:ownerEventAllowed,hostFreshInputAllowed:freshOwnerAllowed,authorizeViewRelease:(token,e)=>ap.ownsCommittedAuthority(token,e),hostInputAllowed:ap.hostInputAllowed,hostInputFloor:ap.hostInputFloor,onViewReadinessChange:notify,onViewTerminalHold:()=>hold("Owner terminal hold")};
 function attach(d,m,button,k=null){need(!mail&&!daily&&d&&m,"owner attachment");daily=d;mail=m;keyboard=k;need(mail.attachSceneButton(button),"mail scene button");if(keyboard)need(keyboard.lock(),"keyboard focus initial lock");}
 function hold(reason){
  if(disposed||terminal)return false;terminal=true;phase="held";ticket=null;quiesced=false;publication=releaseToken=null;
  epoch=Math.max(0,epoch);
  // Always attempt all locks even if one owner throws. Terminal callbacks
  // can be reentrant; terminal is set before any owner side effects.
  for(const p of [ap,mail,daily])try{p?.holdFailed(epoch);}catch{}try{keyboard?.lock();}catch{}
  try{onHold(String(reason));}catch{}return false;
 }
 function checkReady(){if(disposed||terminal||!daily||!mail)return "hold";const rows=[mail.readyForQuiesce(),daily.readyForQuiesce(),ap.readyForQuiesce(epoch+1)];return rows.includes("hold")?"hold":rows.includes("defer")?"defer":"ready";}
 function canSuspend(nextTicket){
  if(disposed||terminal||!["initial","open","deferred"].includes(phase))return "hold";
  try{const result=checkReady();if(result==="hold"){hold("Owner readiness");return "hold";}if(result==="defer"){phase="deferred";ticket=nextTicket??null;}else{phase="preparing";ticket=null;}return result;}catch(e){hold(e);return "hold";}
 }
 function notify(){
  if(queued||!ticket||phase!=="deferred"||terminal||disposed)return;queued=true;
  queueMicrotask(()=>{queued=false;if(!ticket||phase!=="deferred"||terminal||disposed)return;try{const value=checkReady();if(value==="hold")hold("Deferred owner readiness");else if(value==="ready"){const t=ticket;ticket=null;t.notifyReady();}}catch(e){hold(e);}});
 }
 function quiesce(){
  if(phase!=="preparing"||terminal||disposed)return hold("Quiesce without readiness");
  const next=epoch+1;
  try{if(keyboard)need(keyboard.lock(),"keyboard focus quiesce");need(mail.quiesceCommitted(next)&&daily.quiesceCommitted(next)&&ap.quiesceCommitted(next)&&mail.canSuspend(next)&&daily.canSuspend(next),"old owner quiesce");quiesced=true;return true;}catch(e){return hold(e);}
 }
 function suspend(){
  if(phase!=="preparing"||!quiesced||terminal||disposed)return hold("Suspend without quiesce");
  epoch++;phase="locked";quiesced=false;layoutKey=layoutBox=null;
  try{need(ap.suspendView(epoch)&&mail.suspendView(epoch)&&daily.suspendView(epoch),"owner suspension");return true;}catch(e){return hold(e);}
 }
 function layout(key,mailboxBox,keyboardGeometry=null){
  if(phase!=="locked"||terminal||disposed||typeof key!=="string"||!key)return hold("Unowned layout");
  const box=JSON.stringify(keyboard?[mailboxBox,keyboardGeometry]:mailboxBox);if(layoutKey!==null)return key===layoutKey&&layoutBox===box||hold("Layout changed after owner lock");
  try{need(mail.layoutLocked(epoch,mailboxBox)&&daily.layoutLocked(epoch),"locked layout");if(keyboard)need(keyboard.layout(keyboardGeometry),"locked keyboard focus layout");layoutKey=key;layoutBox=box;layoutCount++;return true;}catch(e){return hold(e);}
 }
 function resume(guard){
  if(phase!=="locked"||terminal||disposed||layoutKey===null)return hold("Resume without layout");
  try{
   need(acceptGuard(guard,epoch,layoutKey)===true,"missing full guarded presentation");
   phase="sealing";const mt=mail.prepareResumeAfterGuard(epoch),dt=daily.prepareResumeAfterGuard(epoch);
   need(mt&&dt&&mail.readyToCommit(mt)&&daily.readyToCommit(dt),"owner prepare");
   need(mail.commitPrepared(mt)&&daily.commitPrepared(dt)&&mail.readyToRelease(mt)&&daily.readyToRelease(dt),"owner commit");
   need(ap.resumeAfterGuard(epoch),"arbiter guarded resume");releaseToken=ap.inputAuthority();
   need(mail.releasePrepared(mt,releaseToken)&&daily.releasePrepared(dt,releaseToken),"owner release");
   need(daily.startCommittedGuide(dt)&&mail.sealPrepared(mt)&&daily.sealPrepared(dt),"owner seal");if(keyboard)need(keyboard.release(),"keyboard focus guarded release");
   // Fallible owner work may change actual geometry or expose GPU loss.
   // Confirm the same receipt without consuming it twice, immediately
   // before the final arbiter publication/clock.
   need(confirmGuard(guard,epoch,layoutKey)===true,"live host guard before publication");
   publication=F({epoch});need(ap.publishHostRelease(releaseToken,publication),"host publish");
   // The arbiter already sampled the finite monotonic event clock before
   // opening its gate; no external callback runs after final publication.
   const floor=ap.hostInputFloor(epoch);need(Number.isFinite(floor)&&floor>=lastFloor,"final host receipt floor");
   lastFloor=floor;publication=releaseToken=null;publications++;phase="open";return true;
  }catch(e){return hold(e);}
 }
 function stage(e){return available()&&admission.stage(e)===true;}
 function mailboxEvent(e){return available()&&admission.mailbox(e)===true;}
 function committedMotion(e,authority){if(!available()||!e||motionSeen.has(e)||authority!==ap.inputAuthority()||!ap.admitInput(authority,e)||admission.acceptedMotion(e)!==true)return false;motionSeen.add(e);return true;}
 function noteCommittedMotion(e){return available()&&daily.noteCommittedWorldMotion(e,ap.inputAuthority())===true;}
 function dispose(){disposed=true;ticket=null;publication=releaseToken=null;keyboard?.lock();}
 return F({arbiter,ownerPorts,attach,available,freshOwnerAllowed,canOpenFresh,canSuspend,quiesce,suspend,layout,resume,hold,stage,mailboxEvent,committedMotion,noteCommittedMotion,dispose,ownerRecoveryAllowed:()=>!terminal&&phase==="locked",finalPublicationFloor:()=>phase==="open"&&!terminal?lastFloor:null,snapshot:()=>F({phase,epoch,terminal,layoutCount,publications,finalFloor:phase==="open"?lastFloor:null,arbiter:ap.snapshot(),mail:mail?.snapshot(),daily:daily?.snapshot()})});
}
