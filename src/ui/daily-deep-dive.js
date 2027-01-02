import {requestSceneFrame,cancelSceneFrame} from '../engine/animation/frame-dispatcher.js';
import {renderDailyDive,DIVE_RECEDING_MS} from "./daily-dive-view.js";
import {createDailyDiveGuide} from "./daily-dive-guide.js";
import {createDailyDiveSpray} from "./daily-dive-spray.js";
import {createDailyDiveViewSuspension} from "./daily-dive-view-suspension.js";
export function initializeDailyDive({sceneStage=null,resolveAsset,createAvatar,queueFrame=requestSceneFrame,cancelFrame=cancelSceneFrame,onOpen=()=>{},onClose=()=>{},onOpenRequest=()=>{},canOpen=()=>true,onOpenError=()=>{},cacheGuideGeometry=false,observeInput=null,eventProfile=null,viewSuspension=false,privateGeometryAuthority=false,onViewResume=()=>{},authorizeCommittedMotion=null,authorizeViewRelease=null,hostInputAllowed=null,hostEventAllowed=null,hostFreshInputAllowed=null,hostInputFloor=null,onViewReadinessChange=null,onViewTerminalHold=null}={}){
if(!sceneStage&&!document.documentElement.classList.contains('layered-home'))return;
const stage=sceneStage||document.getElementById('layered-stage');
if(!stage||document.getElementById('daily-deep-dive'))return;

const host=document.createElement('div');
host.id='daily-deep-dive';
host.style.cssText='position:absolute;inset:0;z-index:2147483647;pointer-events:none';
stage.append(host);
const shadow=host.attachShadow({mode:'open'});
renderDailyDive(shadow,resolveAsset);

const trigger=shadow.querySelector('.trigger'),menu=shadow.querySelector('dialog'),tail=shadow.querySelector('.tail');
// Bring the real player sprite above the modal backdrop, not a second cursor.
const choices=Array.from(menu.querySelectorAll('.game'));
const tray=menu.querySelector('nav'),pane=menu.querySelector('.dive-panel'),sceneSpray=menu.querySelector('.scene-spray');
let enteredMenu=false,lastMenuMouse=null,hoverPoint=null,priorSceneMouse=null,openOrigin=null,disposed=false;
// The dialog itself is fixed; only its child panel is transformed by the
// splash. Cache its bounds until a viewport/content resize or a new opening.
let menuBounds=null,triggerBounds=null,closePending=false,closeFrame=0,prewarm=0,acceptedLink=null,freshHoverNeeded=false,openPhaseAt=-Infinity,recedePhaseAt=-Infinity,committedTriggerBounds=null;
const owner=viewSuspension?createDailyDiveViewSuspension({host,shadow,menu,trigger,tail,queueFrame,cancelFrame,authorizeRelease:authorizeViewRelease,hostInputAllowed,hostEventAllowed,hostFreshInputAllowed,hostInputFloor,onReadinessChange:onViewReadinessChange,onTerminalHold:onViewTerminalHold,ports:{settleAccepted,stable:stableView,suspend:suspendOwned,layout:layoutOwned,resume:resumeOwned}}):null;
const timer=owner?.timer??setTimeout,clearTimer=owner?.cancel??clearTimeout,frame=owner?.frame??queueFrame,clearFrame=owner?.cancel??cancelFrame;
const allowed=()=>!owner||owner.allowsInput();
const menuBox=()=>menuBounds??=(menu.getBoundingClientRect());
const triggerBox=()=>triggerBounds??=(trigger.getBoundingClientRect());
function invalidateBounds(){if(allowed())menuBounds=triggerBounds=null}
const boundsObserver=typeof ResizeObserver==='function'?new ResizeObserver(invalidateBounds):null;
boundsObserver?.observe(menu);boundsObserver?.observe(trigger);
const guide=createDailyDiveGuide({stage,menu,choices,tray,createAvatar,queueFrame,cancelFrame,cacheGeometry:cacheGuideGeometry,viewOwner:owner,onMenuMouse:point=>{lastMenuMouse=point;}});
// A clear exit still interrupts the opening splash. After it settles,
// give the pointer a chance to return before the water recedes.
const splashSlop=38,edgeSlop=8,exitGrace=240,exitFade=DIVE_RECEDING_MS;
function contains(box,x,y,pad=0){
 return x>=box.left-pad&&x<=box.right+pad&&y>=box.top-pad&&y<=box.bottom+pad;
}
function inApproach(x,y,box,pad){
 // Bridge only the gap directly above the waterfall, not the whole area
 // below the menu. Moving sideways into the house is an exit.
 const button=triggerBox();
 return contains(button,x,y,pad)||(x>=Math.max(button.left,box.left)-pad
  &&x<=Math.min(button.right,box.right)+pad&&y>=box.bottom&&y<=button.top);
}
function nearMenu(x,y,box,animating){
 const pad=animating?splashSlop:edgeSlop;
 if(contains(box,x,y)){if(!animating)enteredMenu=true;return true}
 return contains(box,x,y,pad)||((animating||!enteredMenu)&&inApproach(x,y,box,pad));
}
menu.addEventListener('pointerenter',event=>{
 observeInput?.("daily-guide",event);
 if(event.pointerType!=='mouse')return;
 const near=nearMenu(event.clientX,event.clientY,menuBox(),
    !reduce.matches&&!menu.classList.contains('settled'));
 guide.move(event);if(near)cancelHoverExit();
});
menu.addEventListener('pointermove',event=>{
 observeInput?.("daily-guide",event);
 event.stopPropagation();
 if(event.pointerType!=='mouse')return;
 const {clientX:x,clientY:y}=event,box=menuBox();
 const animating=!reduce.matches&&!menu.classList.contains('settled');
 const near=nearMenu(x,y,box,animating);
 guide.move(event);
 if(near){cancelHoverExit();return}
 if(animating)closeMenu('pointer-exit',eventProfile?event:null);
 else scheduleHoverExit(eventProfile?event:null);
});
menu.addEventListener('pointerdown',event=>{observeInput?.("daily-guide",event);event.stopPropagation();guide.move(event)});
menu.addEventListener('animationend',event=>{
 if(event.target!==pane||event.animationName!=='resurface'||owner&&(!menu.open||menu.classList.contains('settled')||event.timeStamp<openPhaseAt))return;
 menu.classList.add('settled');
 if(lastMenuMouse){
  const {x,y}=lastMenuMouse;
  enteredMenu=contains(menuBox(),x,y);
 }
 guide.queue();
});
for(const choice of choices)choice.addEventListener('focus',()=>guide.focusChoice(choice));
menu.addEventListener('keydown',event=>{
 observeInput?.("daily-guide",event);
 cancelHoverExit();
 guide.navigateChoice(event,shadow.activeElement);
});
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const spray=createDailyDiveSpray({sceneSpray,reduce,viewOwner:owner});
let hoverTimer=0,hoverFrame=0,gameCloseTimer=0,exitTimer=0,fadeTimer=0,hoverBlocked=false,profileHover=null,exitProfile=null,linkProfile=null,profileToken=null,profileOpenSerial=0;
function sourceReceipt(e){return eventProfile?{inputTime:e?.isTrusted===true?e.timeStamp:null,receipt:eventProfile.stamp(),serial:profileOpenSerial}:null;}
function setReceding(active){
 if(owner&&active)recedePhaseAt=performance.now();
 menu.classList.toggle('receding',active);
 trigger.toggleAttribute('data-receding',active);
}
function clearHoverExitTimers(){
 clearTimer(exitTimer);clearTimer(fadeTimer);exitTimer=0;fadeTimer=0;exitProfile=null;
}
function cancelHoverExit(){
 if(!exitTimer&&!fadeTimer&&!menu.classList.contains('receding'))return;
 clearHoverExitTimers();setReceding(false);
}
function scheduleHoverExit(event){
 if(exitTimer||fadeTimer)return;
 if(eventProfile)exitProfile=sourceReceipt(event);
 exitTimer=timer(()=>{
  exitTimer=0;
  if(!menu.open)return;
  if(reduce.matches){closeMenu('pointer-exit');return}
  setReceding(true);
  fadeTimer=timer(()=>closeMenu('pointer-exit'),exitFade+34);
 },exitGrace);
}
pane.addEventListener('transitionend',event=>{
 if(event.target===pane&&event.propertyName==='opacity'&&menu.classList.contains('receding')&&(!owner||event.timeStamp>=recedePhaseAt))closeMenu('pointer-exit');
});
function positionMenu(){
 invalidateBounds();guide.invalidateGeometry?.();
 const b=triggerBox();
 const mx=b.left+b.width/2,my=b.top+b.height/2;
 const height=menu.offsetHeight,margin=innerHeight<=220?8:14;
 const left=Math.max(14,Math.min(innerWidth-menu.offsetWidth-14,mx-78));
 const bottom=Math.min(Math.max(margin,innerHeight-height-margin),Math.max(margin,innerHeight-my+26));
 menu.style.setProperty('--left',left+'px');menu.style.setProperty('--bottom',bottom+'px');
 const x=Math.max(0,Math.min(innerWidth,mx)),y=Math.max(0,Math.min(innerHeight,my));
 menu.style.setProperty('--source-x',(x-left)+'px');
 menu.style.setProperty('--source-y',(y-(innerHeight-bottom-height))+'px');
 return {x,y};
}
function handoffMouse(token=null){
 const point=lastMenuMouse||priorSceneMouse;
 if(point)guide.resumeMouse(point);
 priorSceneMouse=null;
 document.documentElement.removeAttribute('data-daily-dive-open');
 stage.removeAttribute('data-daily-dive-open');
 if(eventProfile)onClose(token);else onClose();
}
function closeMenu(reason,event=null){
 if(owner&&(!allowed()||!menu.open))return;
 let token=null;if(eventProfile&&menu.open&&reason!=='open-error'){const q=event?sourceReceipt(event):reason==='pointer-exit'?exitProfile:reason==='game-link'?linkProfile:null,matched=q?.serial===profileOpenSerial;token=eventProfile.begin('dailyDive','close',matched?q.inputTime:null,matched||!q?reason:'native',matched?q.receipt:null,'source-handler');profileToken=token;}
 const cleanupAt=token?eventProfile.stamp(token):null;
 if(owner)closePending=true;
 // Modal focus/layout may clear the guide's last mouse without any physical
 // movement. Preserve the actual hover/click origin as the owner fallback.
 const p=lastMenuMouse||(owner?openOrigin||priorSceneMouse:null);
 hoverBlocked=!!p&&contains(triggerBox(),p.x,p.y);
 clearHoverExitTimers();clearTimer(gameCloseTimer);if(owner){gameCloseTimer=0;acceptedLink=null;}linkProfile=null;spray.clear();handoffMouse(token);
 // A pointer-driven modal dismissal can restore DOM focus with :focus-visible
 // still set from keyboard navigation. Do not let that trigger a second rise.
 const pointerClose=reason==='pointer-exit'||reason==='backdrop'||(reason==='game-link'&&guide.input()==='mouse');
 trigger.toggleAttribute('data-pointer-return',pointerClose);
 // Leave the receding state in place until aria-expanded has been cleared.
 // Otherwise the title can briefly rise again as the modal finishes closing.
 trigger.setAttribute('aria-expanded','false');eventProfile?.phase(token,'close-cleanup',cleanupAt);
 const closeAt=token?eventProfile.stamp(token):null;menu.close(reason);eventProfile?.phase(token,'close-modal',closeAt);
}
function open(origin,request={}){
 if(disposed||!allowed()||menu.open||!canOpen()){if(eventProfile&&request.profileHover){eventProfile.abort(request.profileHover,'canceled');if(profileHover===request.profileHover)profileHover=null;}return;}
 if(owner&&closePending)settleClose();
 let token=null;if(eventProfile){if(request.mode==='hover'){if(eventProfile.active(request.profileHover))token=request.profileHover;}else token=eventProfile.begin('dailyDive','open',request.trusted===true?request.timestamp??null:null,request.mode??'unknown',request.receipt,'source-handler');if(request.mode!=='hover'||profileHover===request.profileHover)profileHover=null;profileToken=token;profileOpenSerial++;}
 try{
 onOpenRequest('dailyDive',request.timestamp??null,request.mode??'unknown');
 priorSceneMouse=document.documentElement.classList.contains('realm-mouse')
  ?stage.playerMenuFacing?.location():null;
 cancelHoverExit();lastMenuMouse=origin||null;openOrigin=owner&&origin?{x:origin.x,y:origin.y}:null;
 cancelHoverDwell();clearTimer(gameCloseTimer);if(owner){gameCloseTimer=0;acceptedLink=null;owner.cancel(prewarm);prewarm=0;}
 hoverBlocked=true;enteredMenu=false;guide.hide();
 trigger.removeAttribute('data-pointer-return');
 trigger.setAttribute('aria-expanded','true');
 menu.classList.remove('settled','splash-live');
 const showAt=token?eventProfile.stamp(token):null;menu.showModal();eventProfile?.phase(token,'show-modal',showAt);
 const positionAt=token?eventProfile.stamp(token):null,source=positionMenu();eventProfile?.phase(token,'position-menu',positionAt);
 // Mount the avatar and complete its first geometry batch before creating
 // the transient splash nodes, so splash setup cannot delay the handoff.
 const guideAt=token?eventProfile.stamp(token):null;guide.open(origin);eventProfile?.phase(token,'guide-open',guideAt);
 const splashAt=token?eventProfile.stamp(token):null;spray.launch(source);eventProfile?.phase(token,'splash-launch',splashAt);
 // The crest, backdrop and spray all begin with this one style change.
 if(owner)openPhaseAt=performance.now();
 menu.classList.add('splash-live');
 if(reduce.matches)menu.classList.add('settled');
 // Suppress the scene sprite in the modal; suppress the native pointer
 // only once placeGuide has put a visible avatar at the latest mouse point.
 document.documentElement.classList.remove('realm-mouse');
 document.documentElement.setAttribute('data-daily-dive-open','');
 stage.setAttribute('data-daily-dive-open','');
 if(eventProfile)onOpen(token);else onOpen();
 }catch(error){
  eventProfile?.abort(token);
  try{if(menu.open)closeMenu('open-error');else{trigger.setAttribute('aria-expanded','false');guide.hide();}}
  finally{onOpenError(error);}
  throw error;
 }
}
function cancelHoverDwell(){
 clearTimer(hoverTimer);hoverTimer=0;
 if(hoverFrame){clearFrame(hoverFrame);hoverFrame=0;}
}
function startHover(event){
 if(event.pointerType!=='mouse'||hoverBlocked||!allowed())return;
 cancelHoverDwell();
 hoverPoint={x:event.clientX,y:event.clientY};
 const receipt=eventProfile?.stamp(),hoverToken=eventProfile?.begin('dailyDive','open',event.isTrusted===true?event.timeStamp:null,'hover',receipt,'source-handler')??null;if(eventProfile)profileHover=hoverToken;
 // The intentional 125ms hover dwell is also an opportunity to prepare
 // hidden SVG art off the actual opening task. It is never shown early.
 if(owner){owner.cancel(prewarm);prewarm=owner.idle(()=>{prewarm=0;if(!disposed&&hoverPoint&&!menu.open){const at=hoverToken?eventProfile.stamp(hoverToken):null;guide.prepare();eventProfile?.phase(hoverToken,'guide-prewarm',at);}},{timeout:100});}
 else if(typeof requestIdleCallback==='function')requestIdleCallback(()=>{if(!disposed&&hoverPoint&&!menu.open){const at=hoverToken?eventProfile.stamp(hoverToken):null;guide.prepare();eventProfile?.phase(hoverToken,'guide-prewarm',at);}},{timeout:100});
 // Ignore a mouse passing over the waterfall on its way to another room.
 const timestamp=event.timeStamp,trusted=eventProfile?event.isTrusted===true:false;
 // Long render tasks can keep an expired timer queued through another
 // entire GPU submission. Check the same deadline on the existing owner
 // frame too. Either completion retires both handles before opening.
 const deadline=performance.now()+125;
 function finish(){
  cancelHoverDwell();
  if(hoverPoint&&trigger.matches(':hover'))open(hoverPoint,eventProfile?{timestamp,mode:'hover',trusted,receipt,profileHover:hoverToken}:{timestamp,mode:'hover'});
  else if(hoverToken){eventProfile?.abort(hoverToken,'canceled');if(profileHover===hoverToken)profileHover=null;}
 }
 hoverTimer=timer(finish,125);
 if(owner)hoverFrame=frame(function check(){
  hoverFrame=0;
  if(performance.now()>=deadline)finish();
  else hoverFrame=frame(check);
 });
}
trigger.addEventListener('pointerenter',event=>{
 observeInput?.("daily-trigger",event);trigger.removeAttribute('data-pointer-return');
 if(owner&&(!owner.freshMotion()||freshHoverNeeded))return;
 startHover(event);
});
trigger.addEventListener('pointermove',event=>{
 observeInput?.("daily-trigger",event);
 if(event.pointerType==='mouse'){
  hoverPoint={x:event.clientX,y:event.clientY};
  // The first pointerenter after mounting/releasing an owner may arrive
  // before its first admitted genuine pointermove. Start the same original
  // dwell from that motion if no timer was armed. Never rearm every move or
  // bypass a post-dismissal hover block; the committed outside path clears it.
  if(owner&&owner.freshMotion()&&owner.freshWorldMotion(event)&&event.isTrusted){
   freshHoverNeeded=false;
   if(!menu.open&&!hoverBlocked&&!hoverTimer&&!hoverFrame&&trigger.matches(':hover'))startHover(event);
  }
 }
});
trigger.addEventListener('pointerleave',event=>{
 observeInput?.("daily-trigger",event);
 cancelHoverDwell();hoverPoint=null;if(profileHover){eventProfile?.abort(profileHover,'canceled');profileHover=null;}if(owner){owner.cancel(prewarm);prewarm=0;}
 // In mounted owner mode a top-layer close can synthesize pointerleave
 // while the physical pointer is still over the trigger. Existing committed
 // world-motion authority is the only proof of a genuine outside exit.
 if(!owner&&!menu.open)hoverBlocked=false;
});
function clickWater(event){
 observeInput?.("daily-trigger",event);
 event.stopPropagation();
 const mouse=event.pointerType==='mouse'||(!event.pointerType&&event.detail>0);
 open(mouse?{x:event.clientX,y:event.clientY}:null,{timestamp:event.timeStamp,mode:mouse?'mouse':event.pointerType==='touch'?'touch':'keyboard',...(eventProfile?{trusted:event.isTrusted===true,receipt:eventProfile.stamp()}:{})});
}
trigger.addEventListener('click',clickWater);
tail.addEventListener('click',clickWater);
menu.addEventListener('click',event=>{
 observeInput?.("daily-guide",event);
 event.stopPropagation();
 if(event.defaultPrevented)return;
 if(event.target.closest('a.game[href]')){
  // Let the browser follow the link while the anchor is still visible.
  clearTimer(gameCloseTimer);if(owner)acceptedLink=event;if(eventProfile)linkProfile=sourceReceipt(event);
  gameCloseTimer=timer(()=>{if(owner){gameCloseTimer=0;acceptedLink=null;}if(menu.open)closeMenu('game-link')},0);
  return;
 }
 if(event.target!==menu)return;
 const r=menuBox();
 if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeMenu('backdrop',eventProfile?event:null);
});
menu.addEventListener('cancel',event=>{event.preventDefault();closeMenu('escape',eventProfile?event:null)});
function settleClose(event=null){
 if(disposed||menu.open)return;
 if(owner){if(owner.unexpectedClose()||!allowed())return;if(!closePending&&!stage.hasAttribute('data-daily-dive-open'))return;closePending=false;}
 let token=null;if(eventProfile&&stage.hasAttribute('data-daily-dive-open')){token=eventProfile.begin('dailyDive','close',null,'native');profileToken=token;}const cleanupAt=token?eventProfile.stamp(token):null;
 trigger.setAttribute('aria-expanded','false');cancelHoverExit();trigger.focus({preventScroll:true});
 menu.classList.remove('splash-live');spray.clear();enteredMenu=false;if(stage.hasAttribute('data-daily-dive-open'))handoffMouse(token);guide.hide();lastMenuMouse=null;openOrigin=null;
 eventProfile?.phase(token,'close-cleanup',cleanupAt);
 // Escape leaves the pointer where it was. Wait for a genuine exit before opening again.
 if(owner)clearFrame(closeFrame);
 closeFrame=frame(()=>{if(owner)closeFrame=0;if(!owner&&!menu.open&&!trigger.matches(':hover'))hoverBlocked=false});owner?.notifyReadiness();
}
menu.addEventListener('close',settleClose);
trigger.addEventListener('blur',()=>trigger.removeAttribute('data-pointer-return'));
trigger.addEventListener('keydown',event=>{
 observeInput?.("daily-trigger",event);
 trigger.removeAttribute('data-pointer-return');
 if(event.key==='Escape'){cancelHoverDwell();if(profileHover){eventProfile?.abort(profileHover,'canceled');profileHover=null;}}
});
function reposition(){if(privateGeometryAuthority||!allowed())return;invalidateBounds();if(menu.open){positionMenu();guide.queue()}}
function stableView(){return !closePending&&!gameCloseTimer&&!exitTimer&&!fadeTimer&&(!menu.open||menu.classList.contains('settled')&&!menu.classList.contains('receding'))&&spray.stableView()&&guide.stableView();}
function settleAccepted(){
 if(gameCloseTimer){
  // A synchronous owner request from inside the actual link dispatch must
  // not close the anchor before its browser default action has had a chance.
  if(acceptedLink?.eventPhase>0)return false;
  clearTimer(gameCloseTimer);gameCloseTimer=0;acceptedLink=null;if(menu.open)closeMenu('game-link');
 }
 if(!menu.open&&(closePending||stage.hasAttribute('data-daily-dive-open')))settleClose();
 if(closeFrame){clearFrame(closeFrame);closeFrame=0;if(!owner&&!menu.open&&!trigger.matches(':hover'))hoverBlocked=false;}
 return !closePending;
}
function suspendOwned(){
 if(eventProfile){eventProfile.abort(profileHover,'canceled');profileHover=exitProfile=linkProfile=null;}
 cancelHoverDwell();owner.cancel(prewarm);prewarm=0;hoverPoint=null;clearFrame(closeFrame);closeFrame=0;
 freshHoverNeeded=true;guide.suspendView();menuBounds=triggerBounds=null;
}
function layoutOwned(){
 menuBounds=triggerBounds=null;guide.invalidateGeometry?.();if(menu.open)positionMenu();
 const {left,top,right,bottom}=triggerBox();
 if(![left,top,right,bottom].every(Number.isFinite)||right<=left||bottom<=top)throw Error('Invalid committed Daily Dive trigger bounds');
 committedTriggerBounds=Object.freeze({left,top,right,bottom});
}
// A layout-generated leave (or one suppressed while inert) cannot reset
// hoverBlocked. A separately authorized genuine movement OUTSIDE the exact
// committed trigger bounds is evidence of exit. It never starts hover or
// replays a pointer event. Fresh later entry/movement starts original dwell.
function noteCommittedWorldMotion(event,authority){
 if(!owner||!hoverBlocked||menu.open||!committedTriggerBounds||!authority||authority.epoch!==owner.snapshot().epoch||!owner.freshWorldMotion(event)||event.pointerType!=='mouse'||event.buttons!==0||typeof authorizeCommittedMotion!=='function')return false;
 const {clientX:x,clientY:y}=event;if(!Number.isFinite(x)||!Number.isFinite(y))return false;
 // A resize between guard and event could have changed real DOM geometry.
 // Only read on the exceptional blocked trigger path, not every frame.
 const actual=trigger.getBoundingClientRect();const b=committedTriggerBounds;
 if(!['left','top','right','bottom'].every(k=>actual[k]===b[k])||contains(b,x,y)||!authorizeCommittedMotion(event,authority))return false;
 hoverBlocked=false;hoverPoint=null;freshHoverNeeded=true;return true;
}
function resumeOwned(){
 onViewResume();guide.resumeView();
}
window.addEventListener('resize',reposition,{passive:true});
function visibility(){if(allowed()&&document.hidden&&menu.open){guide.cancelIdle();guide.queue()}}
document.addEventListener('visibilitychange',visibility);
function dispose(){
 if(disposed)return;disposed=true;if(eventProfile){eventProfile.abort(profileToken,'canceled');eventProfile.abort(profileHover,'canceled');}cancelHoverDwell();clearTimer(gameCloseTimer);clearHoverExitTimers();hoverPoint=null;if(owner){owner.cancel(prewarm);clearFrame(closeFrame);owner.dispose();}
 spray.clear();guide.dispose();boundsObserver?.disconnect();window.removeEventListener('resize',reposition);document.removeEventListener('visibilitychange',visibility);
 if(menu.open)menu.close('dispose');document.documentElement.removeAttribute('data-daily-dive-open');stage.removeAttribute('data-daily-dive-open');host.remove();
}
const viewPort=owner?Object.freeze({allows:owner.allowsInput,freshWorldMotion:owner.freshWorldMotion,noteCommittedWorldMotion,readyForQuiesce:owner.readyForQuiesce,quiesceCommitted:owner.quiesceCommitted,canSuspend:owner.canSuspend,suspendView:owner.suspendView,layoutLocked:owner.layoutLocked,prepareResumeAfterGuard:owner.prepareResumeAfterGuard,readyToCommit:owner.readyToCommit,commitPrepared:owner.commitPrepared,readyToRelease:owner.readyToRelease,releasePrepared:owner.releasePrepared,startCommittedGuide:owner.startCommittedGuide,sealPrepared:owner.sealPrepared,resumeAfterGuard:owner.resumeAfterGuard,failLocked:owner.failLocked,holdFailed:owner.holdFailed,snapshot:owner.snapshot}):null;
return {host,shadow,trigger,menu,reposition,dispose,...(viewPort?{viewSuspension:viewPort}: {})};
}
