import {createGuideGeometryCache} from "./daily-dive-geometry.js";
import {requestSceneFrame,cancelSceneFrame} from '../engine/animation/frame-dispatcher.js';
// The menu guide owns the original pointer clone, arm rig, reach depth and
// invitation timer. Modal open/close and scene pointer handoff stay in the
// menu controller, so neither controller needs to mutate the other's state.
export function createDailyDiveGuide({stage,menu,choices,tray,onMenuMouse,createAvatar,queueFrame=requestSceneFrame,cancelFrame=cancelSceneFrame,cacheGeometry=false,viewOwner=null}){
const geometry=cacheGeometry?createGuideGeometryCache({menu,choices,tray,canRead:()=>!viewOwner||viewOwner.allows()}):null;
const timer=viewOwner?.timer??setTimeout,clearTimer=viewOwner?.cancel??clearTimeout,frame=viewOwner?.frame??queueFrame,clearFrame=viewOwner?.cancel??cancelFrame;
const guide=document.createElement('span');
guide.className='dive-guide';guide.hidden=true;guide.setAttribute('aria-hidden','true');
let facing=stage.playerMenuFacing,guideMountObserver=null;
let avatar,arrow,head,armRig,frontReach,armGroups,gaze,aimArms,artX=0,artY=0,headX=0,headY=0,viewHeading=-Math.PI/2;
const shoulders={left:9.5,right:20.5},shoulderY=20;
function ensureGuide(){
 facing=stage.playerMenuFacing;
 if(avatar)return true;
 // The main pointer travels between the stage and body. It can also
 // finish loading after this menu, so never cache a failed lookup.
 const playerSVG=createAvatar?.()||document.querySelector('#layered-player .pointer-pal');
 if(!playerSVG)return false;
 if(guideMountObserver){guideMountObserver.disconnect();guideMountObserver=null;viewOwner?.notifyReadiness?.();}
 const svgNS='http://www.w3.org/2000/svg';
 avatar=playerSVG.cloneNode(true);
 avatar.classList.add('menu-bot');avatar.removeAttribute('style');
 avatar.setAttribute('viewBox','-11 -7 52 47');
 arrow=avatar.querySelector('.pointer-arrow');arrow.removeAttribute('style');
 // Register the cap to the same face plane as the eyes, not to the turn angle.
 head=document.createElementNS(svgNS,'g');head.setAttribute('class','menu-head');
 const face=avatar.querySelector('.pointer-gaze').parentElement;
 face.querySelector('.pointer-hat').parentElement.remove();
 gaze=face.querySelector('.pointer-gaze');
 // Mount the shoulders inside the lower body so the moving limbs pass behind
 // the white arrow silhouette, never on top of the eyes or mouth.
 armRig=document.createElementNS(svgNS,'g');armRig.setAttribute('class','menu-arms');
 const arm=`<g class="arm-rest">
  <path class="cartoon-arm" d="M0 0Q3.2 2.2 4.3 7.3"/>
  <path class="cartoon-glove" d="M2.8 7.2Q2.2 7.9 2.1 8.7L1.5 9.6Q1.1 10.3 2 10.7L3 10.4Q2.9 11.8 3.8 12.1Q4.7 12.4 4.9 11.5Q5.6 12.4 6.2 11.4Q7.2 11.6 7.5 10.8Q8.2 10.4 7.8 9.6Q7.4 8.1 5.6 7.4Z"/>
  <path class="glove-cuff" d="M2.7 7.5 2.9 6.2Q4.5 6 5.7 6.9L5.5 8.1Q4 7.5 2.7 7.5Z"/>
  <path class="glove-seam" d="M3.8 8.8l.1 1M5.1 8.8l.3.9"/>
 </g><g class="arm-aim">
  <path class="cartoon-arm" d="M0 0Q4.1 3.1 7.2 1.6Q8.6 1 10.3 .1"/>
  <g class="arm-point">
   <path class="cartoon-glove" d="M9.5-1.2Q10.4-2.6 12.3-2.4Q13.4-2.3 14.1-1.3L17.6-1.2Q19-1.2 19-.2Q19 .7 17.7 .8L14.6 .9Q15.2 1.6 14.3 2.1Q14.2 3.1 13.2 3Q12.4 3.6 11.5 2.8Q10 2.5 9.5 1.6Z"/>
   <path class="glove-seam" d="M11.1-.7l1.1 1M12.5-.9l.9.9M13.1 1.4l1.1.1"/>
  </g>
  <g class="arm-invite">
   <g class="hand-a">
    <path class="cartoon-glove" d="M9.7.6Q10.3-1.4 11.7-1.5L13.2-.7 15-2.3Q16-2.9 16.4-2.1Q16.6-1.5 15.9-.9L17.2-1.5Q18.2-1.9 18.5-1.1Q18.7-.4 17.6 .1L16.7 .7Q17.6 .6 17.8 1.2Q17.9 1.8 17 2.2L15.1 2.7Q12.4 4.1 10.6 2.4Z"/>
    <path class="glove-seam" d="M12.1 .1q1 .2 1.8 1.2M13.1-.2l1.4.9"/>
   </g>
   <g class="hand-b" transform="rotate(-9 10 1)">
    <path class="cartoon-glove" d="M9.7.6Q10.3-1.4 11.7-1.5L13.2-.7 15-2.3Q16-2.9 16.4-2.1Q16.6-1.5 15.9-.9L17.2-1.5Q18.2-1.9 18.5-1.1Q18.7-.4 17.6 .1L16.7 .7Q17.6 .6 17.8 1.2Q17.9 1.8 17 2.2L15.1 2.7Q12.4 4.1 10.6 2.4Z"/>
    <path class="glove-seam" d="M12.1 .1q1 .2 1.8 1.2M13.1-.2l1.4.9"/>
   </g>
  </g>
  <path class="glove-cuff" d="M9.1-1.2Q9.8-1.7 10.7-1.3L10.9 2Q10 2.3 9.2 1.8Z"/>
 </g>`;
 armRig.innerHTML=`<g class="arm-left" transform="translate(${shoulders.left} ${shoulderY}) scale(-1 1)">${arm}</g>
 <g class="arm-right" transform="translate(${shoulders.right} ${shoulderY})">${arm}</g>`;
 head.append(face);
 head.insertAdjacentHTML('beforeend',`<g class="menu-hat" transform="rotate(-9 15 8.5)" stroke-width="1.25">
  <path d="M9.4 8.2 10.6 2.7Q14.7 .5 19.2 2.6L20.4 8.2Z" fill="#d78949"/>
  <path d="M11.7 3.4 15.5 2.6" stroke="#ffdc8e" stroke-width=".8"/>
  <path d="M10.5 6.6Q15 6 19.4 6.5" fill="none" stroke="#533348" stroke-width="1.6"/>
  <path d="M6.8 8Q14.8 6.9 23 8L22.4 9.6Q15 10.2 7.5 9.6Z" fill="#ffce78"/>
 </g>`);
 aimArms={left:armRig.querySelector('.arm-left .arm-aim'),right:armRig.querySelector('.arm-right .arm-aim')};
 // The far reach may cross the white body, but not the eyes. Reuse the
 // same limb in front of the arrow rather than drawing a second pose.
 avatar.insertAdjacentHTML('afterbegin','<defs><clipPath id="dive-reach-cut"><path clip-rule="evenodd" d="M-48-45H82V72H-48Z M6 8H24V19H6Z"/></clipPath></defs>');
 armGroups={left:armRig.querySelector('.arm-left'),right:armRig.querySelector('.arm-right')};
 frontReach=document.createElementNS(svgNS,'g');
 frontReach.setAttribute('class','front-reach');
 frontReach.setAttribute('clip-path','url(#dive-reach-cut)');
 avatar.insertBefore(armRig,arrow);avatar.append(frontReach,head);guide.append(avatar);menu.append(guide);
 return true;
}
function waitForGuide(){
 if(guideMountObserver||ensureGuide())return;
 guideMountObserver=new MutationObserver(()=>{
  if((!viewOwner||viewOwner.allows())&&menu.open&&ensureGuide())queueGuide();
 });
 guideMountObserver.observe(document.body,{childList:true,subtree:true});
}
let pointed=null,guideInput='',guideFrame=0,lastPointer=null,idleTimer=0,idleOrigin=null,headingOrigin=null;
const idleDelay=820;
function cancelIdle(){
 clearTimer(idleTimer);idleTimer=0;idleOrigin=null;guide.removeAttribute('data-idle');
}
function trackIdle(choice,x,y,pressed){
 if(guideInput!=='mouse'||!choice||pressed){cancelIdle();return}
 // Tiny sensor jitter should not keep postponing an invitation.
 if(idleOrigin?.choice===choice&&Math.hypot(x-idleOrigin.x,y-idleOrigin.y)<2)return;
 cancelIdle();idleOrigin={choice,x,y};
 idleTimer=timer(()=>{
  idleTimer=0;
  if(!menu.open||guideInput!=='mouse'||pointed!==choice||guide.hidden||document.hidden)return;
  facing?.rest();guide.dataset.idle='';queueGuide();
 },idleDelay);
}
function highlight(choice){
 if(pointed===choice)return;
 geometry?.targetChanged();
 pointed?.classList.remove('is-pointed');
 pointed=choice;
 pointed?.classList.add('is-pointed');
}
function hideGuide(){
 geometry?.invalidate();
 cancelIdle();clearFrame(guideFrame);guideFrame=0;
 guideInput='';lastPointer=null;headingOrigin=null;
 guide.hidden=true;guide.removeAttribute('data-side');layerReach('',false);
 guideMountObserver?.disconnect();guideMountObserver=null;
 menu.removeAttribute('data-guide-input');
 highlight(null);
}
function layerReach(side,front){
 if(!frontReach)return;
 const active=side&&front?armGroups[side]:null;
 const previous=frontReach.firstElementChild;
 if(previous!==active){
  if(previous)armRig.append(previous);
  if(active)frontReach.append(active);
 }
 if(side)guide.dataset.reachLayer=front?'front':'back';else guide.removeAttribute('data-reach-layer');
}
function placeGuide(x,y,direction){
 if(geometry)guide.style.transform='translate3d('+x+'px,'+y+'px,0)';
 else {guide.style.left=x+'px';guide.style.top=y+'px';}
 if(direction)guide.dataset.side=direction;else{guide.removeAttribute('data-side');layerReach('',false)}
 guide.hidden=false;
 if(guideInput==='mouse')menu.dataset.guideInput='mouse';else menu.removeAttribute('data-guide-input');
}
function applyGuideFacing(now){
 const current=facing?.step(now),heading=current?.heading??-Math.PI/2;viewHeading=heading;
 const turn=(heading+Math.PI/2)*180/Math.PI;
 arrow.setAttribute('transform','rotate('+turn+' 15 14)');
 // Align the rotated SVG tip with the mouse; render the art at its native size.
 const dpr=devicePixelRatio,snap=value=>Math.round(value*dpr)/dpr;
 artX=snap(-26-19*Math.cos(heading));artY=snap(-21-19*Math.sin(heading));
 if(geometry)avatar.style.transform='translate3d('+artX+'px,'+artY+'px,0)';
 else {avatar.style.left=artX+'px';avatar.style.top=artY+'px';}
 headX=snap(3*Math.cos(heading));headY=snap(3*Math.sin(heading));
 const pose='translate('+headX+' '+headY+')';
 head.setAttribute('transform',pose);armRig.setAttribute('transform',pose);frontReach.setAttribute('transform',pose);
 gaze.style.translate=(current?.lookX||'0px')+' '+(current?.lookY||'0px');
 if(current?.turning)queueGuide();
}
function aimAtTile(choice,x,y,menuBox,scaleX,scaleY,r){
 if(!choice||!r)return '';
 // Express the center of the tile in the anchored, unrotated face's space.
 const tx=(r.left+r.width/2-menuBox.left)*scaleX-x-artX-11-headX;
 const ty=(r.top+r.height/2-menuBox.top)*scaleY-y-artY-7-headY;
 const side=Math.abs(tx-15)>2?(tx>15?'right':'left'):(guide.dataset.side||(choices.indexOf(choice)%2?'right':'left'));
 const mirror=side==='left'?-1:1;
 const dx=(tx-shoulders[side])*mirror,dy=ty-shoulderY;
 const angle=Math.atan2(dy,dx)*180/Math.PI;
 const distance=Math.hypot(dx,dy);
 const alignment=distance?(dx*mirror*Math.cos(viewHeading)+dy*Math.sin(viewHeading))/distance:0;
 const alreadyFront=guide.dataset.side===side&&guide.dataset.reachLayer==='front';
 layerReach(side,distance>4&&alignment<(alreadyFront?-.08:-.22));
 const arm=aimArms[side],reach=Math.max(2,Math.min(8,Math.round(Math.hypot(dx,dy)-12)));
 // Extend the narrow arm, not the glove. This lets the finger clear the
 // arrow's silhouette while still staying on the shoulder-to-tile axis.
 arm.setAttribute('transform','rotate('+angle+')');
 if(arm.dataset.reach!==String(reach)){
  arm.dataset.reach=reach;
  arm.querySelector('.cartoon-arm').setAttribute('d','M0 0Q'+(4.1+reach*.22)+' 3.1 '+(7.2+reach*.46)+' 1.6Q'+(8.6+reach*.7)+' 1 '+(10.3+reach)+' .1');
  for(const part of arm.querySelectorAll('.arm-point,.arm-invite,.glove-cuff'))
   part.setAttribute('transform','translate('+reach+' 0)');
 }
 return side;
}
function drawGuide(now){
 guideFrame=0;
 if(!menu.open||viewOwner&&!viewOwner.allows())return;
 if(!ensureGuide()){waitForGuide();return}
 let box,scaleX,scaleY,targetBox,keyboardPoint=null;
 if(geometry){
  const shot=geometry.read(pointed,guideInput==='keyboard');
  if(!shot){queueGuide();return}
  ({box,scaleX,scaleY,targetBox,keyboardPoint}=shot);
 }else{
  box=menu.getBoundingClientRect();
  if(!box.width||!box.height){queueGuide();return}
  scaleX=menu.offsetWidth/box.width;scaleY=menu.offsetHeight/box.height;
  targetBox=pointed?.getBoundingClientRect();
  if(guideInput==='keyboard'&&pointed){
   const right=choices.indexOf(pointed)%2!==0;
   keyboardPoint=[tray.offsetLeft+pointed.offsetLeft+(right?8:pointed.offsetWidth-8),
    tray.offsetTop+pointed.offsetTop+pointed.offsetHeight/2-12];
  }
 }
 applyGuideFacing(now);
 if(keyboardPoint){
  const [x,y]=keyboardPoint;
  placeGuide(x,y,aimAtTile(pointed,x,y,box,scaleX,scaleY,targetBox));
  return;
 }
 if(!lastPointer)return;
 const {x,y}=lastPointer;
 // A modal receives pointer events on its backdrop too. Keep the avatar
 // there until the scene cursor is ready.
 if(x<box.left||x>box.right||y<box.top||y>box.bottom){
  if(guideInput==='mouse'){
   cancelIdle();highlight(null);placeGuide((x-box.left)*scaleX,(y-box.top)*scaleY,'');
  }
  return;
 }
 const localX=(x-box.left)*scaleX,localY=(y-box.top)*scaleY;
 placeGuide(localX,localY,aimAtTile(pointed,localX,localY,box,scaleX,scaleY,targetBox));
}
function queueGuide(){
 if((!viewOwner||viewOwner.allows())&&!guideFrame)guideFrame=frame(drawGuide);
}
function moveGuide(event){
 if(!menu.open)return;
 const current=event.target.closest('.game');
 const input=event.pointerType==='mouse'?'mouse':'touch';
 const x=event.clientX,y=event.clientY,choice=choices.includes(current)?current:null;
 if(input!=='mouse'||guideInput!=='mouse'||!headingOrigin)headingOrigin={x,y};
 else if(event.type==='pointermove'&&Math.hypot(x-headingOrigin.x,y-headingOrigin.y)>=2){
  facing?.steer(x-headingOrigin.x,y-headingOrigin.y,performance.now());
  headingOrigin={x,y};
 }
 guideInput=input;lastPointer={x,y};if(input==='mouse')onMenuMouse(lastPointer);
 highlight(choice);trackIdle(choice,x,y,event.type==='pointerdown');
 queueGuide();
}

function openGuide(origin){
 geometry?.invalidate();
 if(origin){
  guideInput='mouse';lastPointer=origin;headingOrigin=origin;drawGuide(performance.now());
 }else waitForGuide();
}
function focusChoice(choice){
 if(!choice.matches(':focus-visible')&&guideInput!=='keyboard')return;
 cancelIdle();guideInput='keyboard';lastPointer=null;highlight(choice);queueGuide();
}
function navigateChoice(event,activeElement){
 const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-2,ArrowDown:2}[event.key];
 if(!delta||event.altKey||event.metaKey||event.ctrlKey)return;
 const current=choices.indexOf(activeElement);
 const target=current<0?(pointed?choices.indexOf(pointed):0):(current+delta+choices.length)%choices.length;
 event.preventDefault();
 cancelIdle();guideInput='keyboard';lastPointer=null;highlight(choices[target]);
 choices[target].focus();queueGuide();
}
function suspendView(){
 guideMountObserver?.disconnect();guideMountObserver=null;
 clearFrame(guideFrame);guideFrame=0;clearTimer(idleTimer);idleTimer=0;idleOrigin=null;headingOrigin=null;
 geometry?.invalidate();
}
function resumeView(){geometry?.invalidate();if(menu.open&&avatar)queueGuide();}
return {stableView:()=>!guideMountObserver,suspendView,resumeView,dispose(){hideGuide();geometry?.dispose();},open:openGuide,prepare:ensureGuide,hide:hideGuide,move:moveGuide,queue:queueGuide,invalidateGeometry:()=>geometry?.invalidate(),
 cancelIdle,focusChoice,navigateChoice,input:()=>guideInput,
 resumeMouse:(point)=>(stage.playerMenuFacing||facing)?.resumeMouse(point.x,point.y)};
}
