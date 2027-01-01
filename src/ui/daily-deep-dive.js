import {requestSceneFrame,cancelSceneFrame} from '../engine/animation/frame-dispatcher.js';
import {renderDailyDive,DIVE_RECEDING_MS} from "./daily-dive-view.js";
import {createDailyDiveGuide} from "./daily-dive-guide.js";
import {createDailyDiveSpray} from "./daily-dive-spray.js";
export function initializeDailyDive({sceneStage=null,resolveAsset,createAvatar,queueFrame=requestSceneFrame,cancelFrame=cancelSceneFrame,onOpen=()=>{},onClose=()=>{},onOpenRequest=()=>{},canOpen=()=>true,onOpenError=()=>{},cacheGuideGeometry=false,observeInput=null,eventProfile=null}={}){
if(!sceneStage&&!document.documentElement.classList.contains('layered-home'))return;
const stage=sceneStage||document.getElementById('layered-stage');
if(!stage||document.getElementById('daily-deep-dive'))return;

const host=document.createElement('div');
host.id='daily-deep-dive';
host.style.cssText='position:absolute;inset:0;z-index:2147483647;pointer-events:none';
stage.append(host);
const shadow=host.attachShadow({mode:'open'});
renderDailyDive(shadow,resolveAsset);

const trigger=shadow.querySelector('.trigger'),menu=shadow.querySelector('dialog');
// Bring the real player sprite above the modal backdrop, not a second cursor.
const choices=Array.from(menu.querySelectorAll('.game'));
const tray=menu.querySelector('nav'),pane=menu.querySelector('.dive-panel'),sceneSpray=menu.querySelector('.scene-spray');
let enteredMenu=false,lastMenuMouse=null,hoverPoint=null,priorSceneMouse=null,disposed=false;
// The dialog itself is fixed; only its child panel is transformed by the
// splash. Cache its bounds until a viewport/content resize or a new opening.
let menuBounds=null,triggerBounds=null;
const menuBox=()=>menuBounds??=(menu.getBoundingClientRect());
const triggerBox=()=>triggerBounds??=(trigger.getBoundingClientRect());
function invalidateBounds(){menuBounds=triggerBounds=null}
const boundsObserver=typeof ResizeObserver==='function'?new ResizeObserver(invalidateBounds):null;
boundsObserver?.observe(menu);boundsObserver?.observe(trigger);
const guide=createDailyDiveGuide({stage,menu,choices,tray,createAvatar,queueFrame,cancelFrame,cacheGeometry:cacheGuideGeometry,onMenuMouse:point=>{lastMenuMouse=point;}});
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
 if(animating)closeMenu('pointer-exit',event.isTrusted===true?event.timeStamp:null);
 else scheduleHoverExit(event);
});
menu.addEventListener('pointerdown',event=>{observeInput?.("daily-guide",event);event.stopPropagation();guide.move(event)});
menu.addEventListener('animationend',event=>{
 if(event.target!==pane||event.animationName!=='resurface')return;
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
const spray=createDailyDiveSpray({sceneSpray,reduce});
let hoverTimer=0,gameCloseTimer=0,exitTimer=0,fadeTimer=0,hoverBlocked=false,profileHover=false,exitProfile=null;
function setReceding(active){
 menu.classList.toggle('receding',active);
 trigger.toggleAttribute('data-receding',active);
}
function clearHoverExitTimers(){
 clearTimeout(exitTimer);clearTimeout(fadeTimer);exitTimer=0;fadeTimer=0;exitProfile=null;
}
function cancelHoverExit(){
 if(!exitTimer&&!fadeTimer&&!menu.classList.contains('receding'))return;
 clearHoverExitTimers();setReceding(false);
}
function scheduleHoverExit(event){
 if(exitTimer||fadeTimer)return;
 const inputTime=eventProfile&&event?.isTrusted===true?event.timeStamp:null,receipt=eventProfile?.stamp();if(eventProfile)exitProfile={inputTime,receipt};
 exitTimer=setTimeout(()=>{
  exitTimer=0;
  if(!menu.open)return;
  if(reduce.matches){closeMenu('pointer-exit',inputTime,receipt);return}
  setReceding(true);
  fadeTimer=setTimeout(()=>closeMenu('pointer-exit',inputTime,receipt),exitFade+34);
 },exitGrace);
}
pane.addEventListener('transitionend',event=>{
 if(event.target===pane&&event.propertyName==='opacity'&&menu.classList.contains('receding'))closeMenu('pointer-exit');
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
function handoffMouse(){
 const point=lastMenuMouse||priorSceneMouse;
 if(point)guide.resumeMouse(point);
 priorSceneMouse=null;
 document.documentElement.removeAttribute('data-daily-dive-open');
 stage.removeAttribute('data-daily-dive-open');
 onClose();
}
function closeMenu(reason,inputTime=null,receipt=null){
 if(eventProfile&&reason!=='open-error'){const ingress=reason==='pointer-exit'?exitProfile:null;eventProfile.begin('dailyDive','close',inputTime??ingress?.inputTime,reason,receipt??ingress?.receipt);}
 const cleanupAt=eventProfile?.stamp();
 const p=lastMenuMouse;
 hoverBlocked=!!p&&contains(triggerBox(),p.x,p.y);
 clearHoverExitTimers();clearTimeout(gameCloseTimer);spray.clear();handoffMouse();
 // A pointer-driven modal dismissal can restore DOM focus with :focus-visible
 // still set from keyboard navigation. Do not let that trigger a second rise.
 const pointerClose=reason==='pointer-exit'||reason==='backdrop'||(reason==='game-link'&&guide.input()==='mouse');
 trigger.toggleAttribute('data-pointer-return',pointerClose);
 // Leave the receding state in place until aria-expanded has been cleared.
 // Otherwise the title can briefly rise again as the modal finishes closing.
 trigger.setAttribute('aria-expanded','false');eventProfile?.phase('dailyDive','close-cleanup',cleanupAt);
 const closeAt=eventProfile?.stamp();menu.close(reason);eventProfile?.phase('dailyDive','close-modal',closeAt);
}
function open(origin,request={}){
 if(disposed||menu.open||!canOpen())return;
 if(eventProfile){if(request.mode!=='hover'||!profileHover||!eventProfile.active('dailyDive'))eventProfile.begin('dailyDive','open',request.trusted===true?request.timestamp??null:null,request.mode??'unknown');profileHover=false;}
 try{
 onOpenRequest('dailyDive',request.timestamp??null,request.mode??'unknown');
 priorSceneMouse=document.documentElement.classList.contains('realm-mouse')
  ?stage.playerMenuFacing?.location():null;
 cancelHoverExit();lastMenuMouse=origin||null;
 clearTimeout(hoverTimer);clearTimeout(gameCloseTimer);
 hoverBlocked=true;enteredMenu=false;guide.hide();
 trigger.removeAttribute('data-pointer-return');
 trigger.setAttribute('aria-expanded','true');
 menu.classList.remove('settled','splash-live');
 const showAt=eventProfile?.stamp();menu.showModal();eventProfile?.phase('dailyDive','show-modal',showAt);
 const positionAt=eventProfile?.stamp(),source=positionMenu();eventProfile?.phase('dailyDive','position-menu',positionAt);
 // Mount the avatar and complete its first geometry batch before creating
 // the transient splash nodes, so splash setup cannot delay the handoff.
 const guideAt=eventProfile?.stamp();guide.open(origin);eventProfile?.phase('dailyDive','guide-open',guideAt);
 const splashAt=eventProfile?.stamp();spray.launch(source);eventProfile?.phase('dailyDive','splash-launch',splashAt);
 // The crest, backdrop and spray all begin with this one style change.
 menu.classList.add('splash-live');
 if(reduce.matches)menu.classList.add('settled');
 // Suppress the scene sprite in the modal; suppress the native pointer
 // only once placeGuide has put a visible avatar at the latest mouse point.
 document.documentElement.classList.remove('realm-mouse');
 document.documentElement.setAttribute('data-daily-dive-open','');
 stage.setAttribute('data-daily-dive-open','');
 onOpen();
 }catch(error){
  eventProfile?.abort('dailyDive');
  try{if(menu.open)closeMenu('open-error');else{trigger.setAttribute('aria-expanded','false');guide.hide();}}
  finally{onOpenError(error);}
  throw error;
 }
}
trigger.addEventListener('pointerenter',event=>{
 observeInput?.("daily-trigger",event);
 trigger.removeAttribute('data-pointer-return');
 if(event.pointerType!=='mouse'||hoverBlocked)return;
 clearTimeout(hoverTimer);
 hoverPoint={x:event.clientX,y:event.clientY};
 if(eventProfile){eventProfile.begin('dailyDive','open',event.isTrusted===true?event.timeStamp:null,'hover');profileHover=true;}
 // The intentional 125ms hover dwell is also an opportunity to prepare
 // hidden SVG art off the actual opening task. It is never shown early.
 if(typeof requestIdleCallback==='function')requestIdleCallback(()=>{if(!disposed&&hoverPoint&&!menu.open){const at=eventProfile?.stamp();guide.prepare();eventProfile?.phase('dailyDive','guide-prewarm',at);}},{timeout:100});
 // Ignore a mouse passing over the waterfall on its way to another room.
 const timestamp=event.timeStamp,trusted=eventProfile?event.isTrusted===true:false;
 hoverTimer=setTimeout(()=>{if(hoverPoint&&trigger.matches(':hover'))open(hoverPoint,{timestamp,mode:'hover',trusted})},125);
});
trigger.addEventListener('pointermove',event=>{
 observeInput?.("daily-trigger",event);
 if(event.pointerType==='mouse')hoverPoint={x:event.clientX,y:event.clientY};
});
trigger.addEventListener('pointerleave',event=>{
 observeInput?.("daily-trigger",event);
 clearTimeout(hoverTimer);hoverPoint=null;
 if(profileHover){eventProfile?.abort('dailyDive','canceled');profileHover=false;}
 if(!menu.open)hoverBlocked=false;
});
function clickWater(event){
 observeInput?.("daily-trigger",event);
 event.stopPropagation();
 const mouse=event.pointerType==='mouse'||(!event.pointerType&&event.detail>0);
 open(mouse?{x:event.clientX,y:event.clientY}:null,{timestamp:event.timeStamp,trusted:eventProfile?event.isTrusted===true:false,mode:mouse?'mouse':event.pointerType==='touch'?'touch':'keyboard'});
}
trigger.addEventListener('click',clickWater);
shadow.querySelector('.tail').addEventListener('click',clickWater);
menu.addEventListener('click',event=>{
 observeInput?.("daily-guide",event);
 event.stopPropagation();
 if(event.defaultPrevented)return;
 if(event.target.closest('a.game[href]')){
  // Let the browser follow the link while the anchor is still visible.
  clearTimeout(gameCloseTimer);
  const inputTime=eventProfile&&event.isTrusted===true?event.timeStamp:null,receipt=eventProfile?.stamp();
  gameCloseTimer=setTimeout(()=>{if(menu.open)closeMenu('game-link',inputTime,receipt)},0);
  return;
 }
 if(event.target!==menu)return;
 const r=menuBox();
 if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeMenu('backdrop',event.isTrusted===true?event.timeStamp:null);
});
menu.addEventListener('cancel',event=>{event.preventDefault();closeMenu('escape',event.isTrusted===true?event.timeStamp:null)});
menu.addEventListener('close',()=>{
 if(disposed||menu.open)return;
 const cleanupAt=eventProfile?.stamp();
 trigger.setAttribute('aria-expanded','false');cancelHoverExit();trigger.focus({preventScroll:true});
 menu.classList.remove('splash-live');spray.clear();enteredMenu=false;if(stage.hasAttribute('data-daily-dive-open'))handoffMouse();guide.hide();lastMenuMouse=null;
 // Escape leaves the pointer where it was. Wait for a genuine exit before opening again.
 eventProfile?.phase('dailyDive','close-cleanup',cleanupAt);
 queueFrame(()=>{if(!menu.open&&!trigger.matches(':hover'))hoverBlocked=false});
});
trigger.addEventListener('blur',()=>trigger.removeAttribute('data-pointer-return'));
trigger.addEventListener('keydown',event=>{
 observeInput?.("daily-trigger",event);
 trigger.removeAttribute('data-pointer-return');
 if(event.key==='Escape')clearTimeout(hoverTimer);
});
function reposition(){invalidateBounds();if(menu.open){positionMenu();guide.queue()}}
window.addEventListener('resize',reposition,{passive:true});
function visibility(){if(document.hidden&&menu.open){guide.cancelIdle();guide.queue()}}
document.addEventListener('visibilitychange',visibility);
function dispose(){
 if(disposed)return;disposed=true;eventProfile?.abort('dailyDive','canceled');clearTimeout(hoverTimer);clearTimeout(gameCloseTimer);clearHoverExitTimers();hoverPoint=null;
 spray.clear();guide.dispose();boundsObserver?.disconnect();window.removeEventListener('resize',reposition);document.removeEventListener('visibilitychange',visibility);
 if(menu.open)menu.close('dispose');document.documentElement.removeAttribute('data-daily-dive-open');stage.removeAttribute('data-daily-dive-open');host.remove();
}
return {host,shadow,trigger,menu,reposition,dispose};
}
