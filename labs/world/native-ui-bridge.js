// One native renderer clock + original shadow-DOM dialogs. No Canvas UI,
// no storage reads or layout queries in the scene frame callback.
import {createWorldFrameQueue} from "./frame-queue.js";
import {mountWorldDailyDive} from "./native-daily-dive.js";
import {initializeMailbox} from "../../src/ui/mailbox.js";
import {createNativeMailboxHit} from "./native-mailbox-provider.js";

export function createNativeUiArbiter({clock,reduce,releaseWorldInput,resumeWorldPointer,report=()=>{},queueMicro=queueMicrotask}){
 let readDive=()=>false,readMail=()=>false,owner=null,pending=null,mailOpenedAt=null,motionAt=null,attached=false,queued=false;
 function attach(dailyOpen,mailOpen){
  if(attached)throw Error("UI ownership already bound");attached=true;readDive=dailyOpen;readMail=mailOpen;
 }
 function actual(){
  const d=!!readDive(),m=!!readMail();if(d&&m)throw Error("Competing native dialogs");
  return d?"dailyDive":m?"mailbox":null;
 }
 function canOpen(kind){if(kind!=="dailyDive"&&kind!=="mailbox")throw Error("Unknown modal");return !actual()&&!pending;}
 function request(kind){
  if(!canOpen(kind))return false;pending=kind;return true;
 }
 function opened(kind){
  if(actual()!==kind||pending!==kind){pending=null;throw Error("Native dialog open mismatch: "+kind);}
  pending=null;owner=kind;resumePoint=null;releaseWorldInput(kind);
  if(kind==="mailbox"){mailOpenedAt=clock();if(!reduce.matches)motionAt=mailOpenedAt;}
  report({type:"opened",kind});
 }
 function failed(kind){if(pending===kind)pending=null;reconcile();}
 let resumePoint=null;
 function resume(x,y){
  if(!Number.isFinite(x)||!Number.isFinite(y))throw Error("Invalid scene resume point");
  resumePoint=[x,y];
  // Original Daily Dive calls resume before menu.close; DOM top-layer state
  // changes synchronously after callback. Commit in microtask before paint.
  scheduleReconcile();
 }
 function reconcile(){
  queued=false;const live=actual();
  if(live===owner){if(!live&&resumePoint){const p=resumePoint;resumePoint=null;resumeWorldPointer(...p);}return live;}
  const previous=owner;owner=live;
  if(!live){const p=resumePoint;resumePoint=null;if(p)resumeWorldPointer(...p);report({type:"closed",kind:previous});}
  // Stale close event after rapid same-dialog reopen never releases input.
  else if(live!==previous){releaseWorldInput(live);report({type:"reconciled",kind:live});}
  return live;
 }
 function scheduleReconcile(){if(!queued){queued=true;queueMicro(reconcile);}}
 function snapshot(){const live=actual();return Object.freeze({owner:live,blocksScene:!!live||!!pending,guideOwnsAvatar:live==="dailyDive",mailbox:Object.freeze({open:live==="mailbox",openedAt:mailOpenedAt,motionAt})});}
 return {attach,request,opened,failed,canOpen,resume,scheduleReconcile,snapshot,blocked:()=>!!actual()||!!pending};
}

// Create one bridge once for the native renderer. Reuse original UI; renderer
// asks bridge for immutable ownership/actor snapshot each frame. Native entry
// must call frameQueue.flush once inside its shared visible frame, after world
// state update and before presentation. No extra timers/RAF in the bridge.
export function mountNativeWorldUi({map,masks,heading,clock,reduce,location,move,resume,geometry,resolveAsset,releaseWorldInput,onOpenRequest=()=>{},report=()=>{},wake=()=>{},observeInput=null,eventProfile=null}){
 const frames=createWorldFrameQueue(error=>report({type:"uiFrameError",error:String(error)}));
 let daily=null,disposed=false,mailOpenToken=null;const closeTokens=eventProfile?new Map():null;
 const arbiter=createNativeUiArbiter({clock,reduce,releaseWorldInput:kind=>{daily?.setAvatarPresented(false);releaseWorldInput(kind);},resumeWorldPointer:resume,report:e=>{if(!disposed){if(closeTokens&&e.type==="closed"){const token=closeTokens.get(e.kind);closeTokens.delete(e.kind);eventProfile.accept(token);}report(e);wake();}}});
 const stage=new EventTarget(),hit=createNativeMailboxHit(map,masks);
 const mail=initializeMailbox({stage,world:true,onOpen:token=>{arbiter.opened("mailbox");eventProfile?.accept(token);},onClose:(e,token)=>{if(closeTokens&&eventProfile.active(token))closeTokens.set("mailbox",token);arbiter.scheduleReconcile();},eventProfile,openProfileToken:()=>mailOpenToken});
 if(!mail)throw Error("Native mailbox UI unavailable");
 const button=document.createElement("button");button.type="button";button.className="world-cat-action";
 button.setAttribute("aria-label","Open mailbox");
 function beginMail(timestamp,mode,receipt,trusted=true){
  if(disposed||!arbiter.request("mailbox"))return false;
  const token=eventProfile?.begin("mailbox","open",trusted?timestamp:null,mode,receipt,mode==="scene"?"runtime-handler":"source-handler")??null;mailOpenToken=token;
  try{onOpenRequest("mailbox",Number.isFinite(timestamp)?timestamp:null,mode);stage.dispatchEvent(new Event("open-mailbox"));if(!mail.isOpen())throw Error("Mailbox showModal did not open");return true;}
  catch(error){eventProfile?.abort(token);arbiter.failed("mailbox");throw error;}finally{if(mailOpenToken===token)mailOpenToken=null;}
 }
 button.addEventListener("click",e=>{beginMail(e.timeStamp,e.detail?"mouse":"keyboard",eventProfile?.stamp(),e.isTrusted===true);});document.body.append(button);
 daily=mountWorldDailyDive({
  heading,frameQueue:{request(fn){if(disposed)return 0;const id=frames.request(fn);wake();return id;},cancel:frames.cancel},location,move:e=>{if(!arbiter.blocked())move(e);},resume:arbiter.resume,
  geometry,reduce,resolveAsset,observeInput,eventProfile,canOpen:()=>!disposed&&arbiter.canOpen("dailyDive"),
  onOpenRequest:(kind,timestamp,mode)=>{if(!arbiter.request("dailyDive"))throw Error("Daily Dive open ownership race");onOpenRequest(kind,timestamp,mode);},
  onOpen:token=>{arbiter.opened("dailyDive");eventProfile?.accept(token);},onClose:token=>{if(closeTokens&&token)closeTokens.set("dailyDive",token);arbiter.scheduleReconcile();},onOpenError:()=>arbiter.failed("dailyDive")
 });
 if(!daily?.menu)throw Error("Native Daily Dive UI unavailable");
 arbiter.attach(()=>daily.menu.open,mail.isOpen);
 function resize(){
  daily.setAvatarPresented(false);daily.resize();const {left,top,unit}=geometry(),[x,y,w,h]=map.boxes.mailbox;
  Object.assign(button.style,{left:left+x*unit+"px",top:top+y*unit+"px",width:w*unit+"px",height:h*unit+"px"});
 }
 resize();
 function visibility(){if(document.hidden)daily.setAvatarPresented(false);}
 document.addEventListener('visibilitychange',visibility);
 return {
  resize,contains:daily.contains,blocked:arbiter.blocked,
  ...(eventProfile?{cancelEventProfile(){for(const [kind,token] of closeTokens)if(!eventProfile.active(token))closeTokens.delete(kind);if(mailOpenToken&&!eventProfile.active(mailOpenToken))mailOpenToken=null;}}:{}),
  setAvatarPresented(value){if(!disposed)daily.setAvatarPresented(!!value&&!document.hidden&&!arbiter.blocked());},
  needsFrame(){return !disposed&&frames.size>0;},
  hitMailbox:hit,
  action(point,unit,timestamp,receipt){if(arbiter.blocked()||!hit(point,unit))return false;return beginMail(timestamp,"scene",receipt);},
  snapshot:arbiter.snapshot,flush:ms=>{if(!disposed&&!document.hidden)frames.flush(ms);},
  closeMailbox:mail.close,mailboxButton:button,dailyMenu:daily.menu,
  dispose(){if(disposed)return;disposed=true;document.removeEventListener('visibilitychange',visibility);daily.dispose();mail.dispose();button.remove();}
 };
}
