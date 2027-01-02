import {mountNativeMediaKeyboardFocus} from "./native-media-keyboard-focus.js";
// One native renderer clock + original shadow-DOM dialogs. No Canvas UI,
// no storage reads or layout queries in the scene frame callback.
import {createWorldFrameQueue} from "./frame-queue.js";
import {mountWorldDailyDive} from "./native-daily-dive.js";
import {initializeMailbox} from "../../src/ui/mailbox.js";
import {createNativeUiHostCoordinator} from "./native-ui-host-coordinator.js";
import {createNativeMailboxHit} from "./native-mailbox-provider.js";

export function createNativeUiArbiter({clock,reduce,releaseWorldInput,resumeWorldPointer,report=()=>{},queueMicro=queueMicrotask,viewSuspension=false,requireHostRelease=false,finalClockLast=false,authorizeHostPublication=null,eventClock=()=>performance.now()}){
 let readDive=()=>false,readMail=()=>false,owner=null,pending=null,mailOpenedAt=null,motionAt=null,attached=false,queued=false;
 // Optional source host contract only. No current bridge selects it.
 let viewEpoch=-1,viewTicket=null,viewLocked=false,viewFailed=false,lockedOwner=null,hostHeld=false,serial=0,guardAt=-Infinity,inputAuthority=Object.freeze({epoch:-1,committedAt:-Infinity});
 const invalidateView=()=>{if(viewSuspension)viewTicket=null;};
 const allowed=()=>!viewSuspension||!viewLocked&&!viewFailed;
 const hostAllows=()=>allowed()&&!hostHeld;
 const owns=token=>!viewSuspension||hostAllows()&&token!==null&&token===inputAuthority;
 function attach(dailyOpen,mailOpen){
  if(attached)throw Error("UI ownership already bound");attached=true;readDive=dailyOpen;readMail=mailOpen;
 }
 function actual(){
  const d=!!readDive(),m=!!readMail();if(d&&m)throw Error("Competing native dialogs");
  return d?"dailyDive":m?"mailbox":null;
 }
 function canOpen(kind){if(kind!=="dailyDive"&&kind!=="mailbox")throw Error("Unknown modal");return hostAllows()&&!actual()&&!pending;}
 function request(kind,token){
  if(!owns(token)||!canOpen(kind))return false;invalidateView();pending=kind;return true;
 }
 function opened(kind,token){
  if(!owns(token)){if(viewLocked&&actual()!==lockedOwner)viewFailed=true;return false;}invalidateView();
  if(actual()!==kind||pending!==kind){pending=null;throw Error("Native dialog open mismatch: "+kind);}
  pending=null;owner=kind;resumePoint=null;releaseWorldInput(kind);
  if(kind==="mailbox"){mailOpenedAt=clock();if(!reduce.matches)motionAt=mailOpenedAt;}
  report({type:"opened",kind});
 }
 function failed(kind,token){if(!owns(token))return;invalidateView();if(pending===kind)pending=null;reconcile();}
 let resumePoint=null;
 function resume(x,y,token){
  if(!owns(token))return false;
  // A resume request belongs to the accepted Daily Dive close, not to an
  // arbitrary later owner/geometry. Old unowned callbacks cannot gain authority.
  if(viewSuspension&&owner!=="dailyDive")return false;
  invalidateView();
  if(!Number.isFinite(x)||!Number.isFinite(y))throw Error("Invalid scene resume point");
  resumePoint=[x,y];
  // Original Daily Dive calls resume before menu.close; DOM top-layer state
  // changes synchronously after callback. Commit in microtask before paint.
  scheduleReconcile(token);
 }
 function reconcile(){
  queued=false;if(!allowed())return lockedOwner;invalidateView();if(viewSuspension)serial++;const live=actual();
  if(viewSuspension&&live&&live!==owner){viewFailed=true;inputAuthority=null;return owner;}
  if(live===owner){if(!live&&resumePoint){const p=resumePoint;resumePoint=null;resumeWorldPointer(...p);}return live;}
  const previous=owner;owner=live;
  if(!live){const p=resumePoint;resumePoint=null;if(p)resumeWorldPointer(...p);report({type:"closed",kind:previous});}
  // Stale close event after rapid same-dialog reopen never releases input.
  else if(live!==previous){releaseWorldInput(live);report({type:"reconciled",kind:live});}
  return live;
 }
 function scheduleReconcile(token){
  if(!owns(token)){if(viewSuspension&&viewLocked&&actual()!==lockedOwner)viewFailed=true;return;}
  invalidateView();if(queued)return;queued=true;
  if(!viewSuspension){queueMicro(reconcile);return;}
  const stamp=++serial;
  queueMicro(()=>{if(stamp!==serial||!allowed())return;reconcile();});
 }
 function snapshot(){const live=viewSuspension&&viewLocked?lockedOwner:actual();return Object.freeze({owner:live,blocksScene:!hostAllows()||!!live||!!pending,guideOwnsAvatar:live==="dailyDive",mailbox:Object.freeze({open:live==="mailbox",openedAt:mailOpenedAt,motionAt})});}
 // Caller quiesces actual owners first. Drain only a previously accepted
 // close/resume under OLD committed geometry; never infer a new open owner.
 function readyForQuiesce(next){if(!viewSuspension||!hostAllows()||!attached||!Number.isSafeInteger(next)||next<=viewEpoch)return "hold";if(pending)return "defer";let live;try{live=actual();}catch{return "hold";}if(live&&live!==owner)return "hold";if(live&&resumePoint)return "defer";return "ready";}
 function quiesceCommitted(next){
  if(!viewSuspension||!hostAllows()||!attached||!Number.isSafeInteger(next)||next<=viewEpoch||pending)return false;
  viewTicket=null;const live=actual();if(live&&live!==owner||live&&resumePoint)return false;
  serial++;queued=false;
  if(live!==owner||resumePoint)reconcile();
  if(!allowed()||pending||resumePoint||owner!==actual())return false;
  viewTicket=next;return true;
 }
 function suspendView(next){
  if(!viewSuspension||!hostAllows()||next!==viewTicket||pending||resumePoint||owner!==actual())return false;
  viewEpoch=next;viewTicket=null;viewLocked=true;hostHeld=!!requireHostRelease;lockedOwner=owner;serial++;queued=false;inputAuthority=null;return true;
 }
 function failLocked(next){if(viewSuspension&&viewLocked&&next===viewEpoch){viewFailed=true;hostHeld=!!requireHostRelease;serial++;queued=false;inputAuthority=null;return true;}return false;}
 function holdFailed(next){
  if(!viewSuspension||!Number.isSafeInteger(next)||next<0||next<viewEpoch)return false;
  // A fatal preflight/quiesce failure can precede any actual suspension.
  // Lock the current old owner without minting authority or replaying any
  // pending accepted resume/close. Hold a later generation terminally too.
  viewEpoch=next;viewTicket=null;viewLocked=true;viewFailed=true;hostHeld=!!requireHostRelease;lockedOwner=owner;serial++;queued=false;pending=null;resumePoint=null;inputAuthority=null;return true;
 }
 function resumeAfterGuard(next){
  if(!viewSuspension||!viewLocked||viewFailed||next!==viewEpoch||owner!==lockedOwner||actual()!==lockedOwner||pending||resumePoint){if(viewLocked&&next===viewEpoch)viewFailed=true;return false;}
  guardAt=eventClock();if(!Number.isFinite(guardAt)){viewFailed=true;return false;}
  viewLocked=false;inputAuthority=Object.freeze({epoch:viewEpoch,committedAt:guardAt});return true;
 }
 // Upstream host capability: capture a committed token when receiving a
 // genuine event, and present that same token before projection or action.
 // A pre-guard token or event timestamp cannot be reused. A stationary
 // layout pointermove does not re-admit world movement.
 function admitInput(token,e){
  if(!viewSuspension||!hostAllows()||actual()||pending||!token||token!==inputAuthority||e?.isTrusted!==true||!Number.isFinite(e.timeStamp)||e.timeStamp<=guardAt||e.timeStamp>eventClock())return false;
  if(e.type==="pointermove")return Number.isFinite(e.movementX)&&Number.isFinite(e.movementY)&&!!(e.movementX||e.movementY);
  return ["pointerdown","pointerup","click","auxclick","keydown","keyup","beforeinput"].includes(e.type);
 }
 function publishHostRelease(token,witness){
  if(!viewSuspension||!requireHostRelease||!hostHeld||!allowed()||token!==inputAuthority||!token||token.epoch!==viewEpoch||pending||resumePoint||actual()!==owner||owner!==lockedOwner||typeof authorizeHostPublication!=="function"||!witness||typeof witness!=="object")return false;
  // Only the private coordinator can attest both seals and successful
  // guide start. Raw committed release authority alone is insufficient.
  let at;try{if(authorizeHostPublication(token,witness,viewEpoch)!==true)return false;if(finalClockLast&&actual()!==owner)return false;at=eventClock();}catch{return false;}
  if(!Number.isFinite(at)||at<guardAt||!hostHeld||!allowed()||token!==inputAuthority||pending||resumePoint||(!finalClockLast&&actual()!==owner)||owner!==lockedOwner)return false;
  // Events born during the interlock must not cross final publication.
  // Replace the release-only token by a fresh receipt authority and floor.
  guardAt=at;inputAuthority=Object.freeze({epoch:viewEpoch,committedAt:at});hostHeld=false;return true;
 }
 const viewPort=viewSuspension?Object.freeze({readyForQuiesce,quiesceCommitted,suspendView,resumeAfterGuard,failLocked,holdFailed,publishHostRelease,hostInputAllowed:hostAllows,hostInputFloor:epoch=>hostAllows()&&epoch===viewEpoch&&epoch>=0?guardAt:null,inputAuthority:()=>allowed()?inputAuthority:null,ownsCommittedAuthority:(token,epoch)=>allowed()&&(!requireHostRelease||hostHeld)&&!!token&&token===inputAuthority&&epoch===viewEpoch&&epoch>=0,admitInput,snapshot:()=>Object.freeze({epoch:viewEpoch,locked:viewLocked,failed:viewFailed,hostHeld,owner,pending,queued,hasResume:!!resumePoint})}):null;
 return {attach,request,opened,failed,canOpen,resume,scheduleReconcile,snapshot,blocked:()=>!hostAllows()||!!actual()||!!pending,...(viewPort?{viewSuspension:viewPort}:{})};
}

// Create one bridge once for the native renderer. Reuse original UI; renderer
// asks bridge for immutable ownership/actor snapshot each frame. Native entry
// must call frameQueue.flush once inside its shared visible frame, after world
// state update and before presentation. No extra timers/RAF in the bridge.
export function mountNativeWorldUi({map,masks,heading,clock,reduce,location,move,resume,geometry,resolveAsset,releaseWorldInput,onOpenRequest=()=>{},report=()=>{},wake=()=>{},observeInput=null,eventProfile=null,privateViewHost=null,continuousPointerPresentation=false}){
 const frames=createWorldFrameQueue(error=>report({type:"uiFrameError",error:String(error)}));
 let daily=null,disposed=false,mailOpenToken=null;const closeTokens=eventProfile?new Map():null;
 const arbiterOptions={clock,reduce,releaseWorldInput:kind=>{daily?.setAvatarPresented(false);releaseWorldInput(kind);},resumeWorldPointer:resume,report:e=>{if(!disposed){if(closeTokens&&e.type==="closed"){const token=closeTokens.get(e.kind);closeTokens.delete(e.kind);eventProfile.accept(token);}report(e);wake();}}};
 const coordinator=privateViewHost?createNativeUiHostCoordinator({...privateViewHost,makeArbiter:options=>createNativeUiArbiter({...arbiterOptions,...options})}):null;
 const arbiter=coordinator?.arbiter??createNativeUiArbiter(arbiterOptions),authority=()=>arbiter.viewSuspension?.inputAuthority();
 const ownerOptions=coordinator?{viewSuspension:true,...coordinator.ownerPorts}:{};
 const stage=new EventTarget(),hit=createNativeMailboxHit(map,masks);const keyboard=privateViewHost?.keyboardFocus?mountNativeMediaKeyboardFocus(privateViewHost.keyboardFocus,()=>!disposed&&coordinator.available()&&coordinator.canOpenFresh()&&!arbiter.blocked()):null;
 const mail=initializeMailbox({stage,world:true,...ownerOptions,onOpen:token=>{const accepted=arbiter.opened("mailbox",authority());if(eventProfile&&accepted!==false)eventProfile.accept(token);},onClose:(_e,token)=>{if(closeTokens&&eventProfile.active(token))closeTokens.set("mailbox",token);arbiter.scheduleReconcile(authority());},eventProfile,openProfileToken:()=>mailOpenToken});
 if(!mail)throw Error("Native mailbox UI unavailable");
 const button=document.createElement("button");button.type="button";button.className="world-cat-action";
 button.setAttribute("aria-label","Open mailbox");
 if(coordinator)button.style.visibility="hidden";
 function beginMail(timestamp,mode,receipt,trusted=true){
  if(disposed||coordinator&&!coordinator.canOpenFresh()||!arbiter.request("mailbox",authority()))return false;
  const token=eventProfile?.begin("mailbox","open",trusted?timestamp:null,mode,receipt,mode==="scene"?"runtime-handler":"source-handler")??null;mailOpenToken=token;
  try{onOpenRequest("mailbox",Number.isFinite(timestamp)?timestamp:null,mode);stage.dispatchEvent(new Event("open-mailbox"));if(!mail.isOpen())throw Error("Mailbox showModal did not open");return true;}
  catch(error){eventProfile?.abort(token);arbiter.failed("mailbox",authority());throw error;}finally{if(mailOpenToken===token)mailOpenToken=null;}
 }
 button.addEventListener("click",e=>{if(!coordinator||coordinator.mailboxEvent(e))beginMail(e.timeStamp,e.detail?"mouse":"keyboard",eventProfile?.stamp(),e.isTrusted===true);});document.body.append(button);
 daily=mountWorldDailyDive({
  heading,continuousPointerPresentation,frameQueue:{request(fn){if(disposed)return 0;const id=frames.request(fn);wake();return id;},cancel:frames.cancel},location,move:e=>{if(!arbiter.blocked())move(e);},resume:(x,y)=>arbiter.resume(x,y,authority()),
  geometry,reduce,resolveAsset,observeInput,eventProfile,...ownerOptions,...(coordinator?{privateGeometryAuthority:true,admitStageMove:coordinator.stage,admitWorldMove:coordinator.committedMotion}:{}),canOpen:()=>!disposed&&(!coordinator||coordinator.canOpenFresh())&&arbiter.canOpen("dailyDive"),
  onOpenRequest:(kind,timestamp,mode)=>{if(!arbiter.request("dailyDive",authority()))throw Error("Daily Dive open ownership race");onOpenRequest(kind,timestamp,mode);},
  onOpen:token=>{const accepted=arbiter.opened("dailyDive",authority());if(eventProfile&&accepted!==false)eventProfile.accept(token);},onClose:token=>{if(closeTokens&&eventProfile.active(token))closeTokens.set("dailyDive",token);arbiter.scheduleReconcile(authority());},onOpenError:()=>arbiter.failed("dailyDive",authority())
 });
 if(!daily?.menu)throw Error("Native Daily Dive UI unavailable");
 arbiter.attach(()=>daily.menu.open,mail.isOpen);
 if(coordinator)coordinator.attach(daily.viewSuspension,mail.viewSuspension,button,keyboard);
 function resize(){
  daily.setAvatarPresented(false);daily.resize();const {left,top,unit}=geometry(),[x,y,w,h]=map.boxes.mailbox;
  Object.assign(button.style,{left:left+x*unit+"px",top:top+y*unit+"px",width:w*unit+"px",height:h*unit+"px"});
 }
 if(!coordinator)resize();
 let buttonLaidOut=false;
 function visibility(){if(document.hidden)daily.setAvatarPresented(false);}
 document.addEventListener('visibilitychange',visibility);
 return {
  resize:coordinator?()=>false:resize,contains:daily.contains,blocked:()=>arbiter.blocked()||!!coordinator&&!coordinator.available(),
  setAvatarPresented(value){if(!disposed)daily.setAvatarPresented(!!value&&!document.hidden&&!arbiter.blocked()&&(!coordinator||coordinator.available()));},
  ...(eventProfile?{cancelEventProfile(){for(const [kind,token] of closeTokens)if(!eventProfile.active(token))closeTokens.delete(kind);if(mailOpenToken&&!eventProfile.active(mailOpenToken))mailOpenToken=null;}}:{}),
  needsFrame(){return !disposed&&frames.size>0;},
  hitMailbox:hit,
  action(point,unit,timestamp,receipt){if(arbiter.blocked()||!hit(point,unit))return false;return beginMail(timestamp,"scene",receipt);},
  snapshot:arbiter.snapshot,...(keyboard?{syncKeyboardMedia:keyboard.sync}:{}),flush:ms=>{if(!disposed&&!document.hidden)frames.flush(ms);},
  closeMailbox:()=>{if(!coordinator||coordinator.canOpenFresh())mail.close();},mailboxButton:button,dailyMenu:daily.menu,
  ...(coordinator?{privateViewHost:Object.freeze({canSuspend:coordinator.canSuspend,quiesce:coordinator.quiesce,suspend:coordinator.suspend,layout(key){const {left,top,unit}=geometry(),[x,y,w,h]=map.boxes.mailbox;const ok=coordinator.layout(key,{left:left+x*unit,top:top+y*unit,width:w*unit,height:h*unit},{left,top,unit});if(ok&&!buttonLaidOut){button.style.visibility="";buttonLaidOut=true;}return ok;},resume:coordinator.resume,hold:coordinator.hold,noteCommittedMotion:coordinator.noteCommittedMotion,ownerRecoveryAllowed:coordinator.ownerRecoveryAllowed,finalPublicationFloor:coordinator.finalPublicationFloor,snapshot:coordinator.snapshot})}:{}),
  dispose(){if(disposed)return;disposed=true;coordinator?.dispose();document.removeEventListener('visibilitychange',visibility);daily.dispose();mail.dispose();keyboard?.dispose();button.remove();}
 };
}
