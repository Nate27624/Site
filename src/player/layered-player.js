import {requestSceneFrame,cancelSceneFrame} from '../engine/animation/frame-dispatcher.js';
import {runtimeOptions} from '../app/runtime-options.js';
import {sceneV2Profile} from '../engine/render/scene-v2/profile.js';
import {createCursorView,applyCursorFacing} from "./presentation/cursor-view.js";
import {bindPondFeedGesture} from "./interactions/feed-gesture.js";
import {createSeatLanding} from "./interactions/seat-landing.js";
import {createCushionExit} from "./interactions/cushion-exit.js";
import {filterTravel,stepFacing} from "./motion/facing.js";
import {createPlayerSceneContacts} from "./depth/scene-contacts.js";
import { createDeskInteraction } from "./interactions/desk.js";
import { createCushionEffects,createBeanbagEffects } from "./interactions/fabric.js";
import { createWiiInteraction } from "./interactions/wii.js";
import { createCatInteraction } from "./interactions/cat.js";
import { createMugInteraction } from "./interactions/mugs.js";
import {createArtworkHitTester} from "./input/hit-testing.js";
import {bindPlayerInteractionRouter} from "./input/interaction-router.js";
import { createObjectShadows } from "./depth/shadows.js";
import { createPlayerDepth } from "./depth/occlusion.js";
import { wheelTravelAngle, cartoonWheelPose } from "./effects/trails.js";
import {createPlayerEffects} from "./effects/player-effects.js";
import { SCENE_WIDTH, SCENE_HEIGHT } from "../engine/core/scene-space.js";
export function initializePlayer(){if(!document.documentElement.classList.contains('layered-home'))return;
const $=id=>document.getElementById(id),stage=$('layered-stage'),toggle=$('layered-player-toggle'),motion=$('layered-motion-toggle'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
const W=SCENE_WIDTH,H=SCENE_HEIGHT;
// The stage is centered in the viewport. Read its bounds once per layout,
// before pointer placement, masks and rail windows write styles.
let bounds=null;
function stageRect(){return bounds??=stage.getBoundingClientRect()}
stage.playerBounds=stageRect;
function invalidateBounds(){bounds=null}
new ResizeObserver(invalidateBounds).observe(stage);
new MutationObserver(invalidateBounds).observe(stage,{attributes:true,attributeFilter:['style']});
window.addEventListener('resize',invalidateBounds);
window.addEventListener('scroll',invalidateBounds,true);
stage.addEventListener('layered-layout-change',invalidateBounds);
stage.addEventListener('layered-edit-mode',invalidateBounds);

const {surfaces,layoutBases,depthGroups,behindSprite,layerDepth,physicalLayer,contacts,getLayout,getRails}
 =createPlayerSceneContacts({stage,lookup:$});
const cursor=createCursorView();
const {clearWiiLoad,setWii,startWiiLoad}=createWiiInteraction({stage,cursor,stageRect,
 animate,getSeat:()=>seat,compressBeanbag:(...args)=>compressBeanbag(...args)});
const maskSupported=CSS.supports('mask-image','url("x")')||CSS.supports('-webkit-mask-image','url("x")');
const {clearObjectShadows,updateObjectShadows}=createObjectShadows({stage,lookup:$,cursor,
 layoutBases,maskSupported,getLayout,getLast:()=>last,enabled,layerDepth,
 behindSprite,getContacts:contacts,requestFrame});
const effects=createPlayerEffects({stage,cursor,surfaces,requestFrame});
const playerDepth=createPlayerDepth({stage,lookup:$,cursor,maskSupported,stageRect,depthGroups,
 getLayout,getRails,getLast:()=>last,getSeat:()=>seat,requestFrame,physicalLayer});
const {clearDepth,drawObjectDepth,drawRailWindow,railWindow}=playerDepth;
let travelX=0,travelY=0;
let last=null,shadow=null,raf=null,angle=0,idleTimer=null;
// Eight screen-space travel poses. N is away (rear), S is toward (front).
// Wheel faces are perpendicular to the direction of travel in the floor plane.
// Head-on wheels show their tread edge, not a sideways circular hub.
// Filter the motion vector over a few pixels so slow diagonal travel
// doesn't alternate between individual horizontal and vertical samples.
let heading=-Math.PI*.75,target=heading,turnTime=null;
function steer(dx,dy,now){
 const motion=filterTravel(travelX,travelY,dx,dy);
 if(!motion)return;
 travelX=motion.x;travelY=motion.y;
 if(motion.target===null)return;
 target=motion.target;
 if(turnTime===null)turnTime=now;
}
function stepTurn(now){
 const result=stepFacing(heading,target,now-turnTime,animate());
 heading=result.heading;turnTime=result.done?null:now;
 applyPlayerFacing(heading);
}
const applyPlayerFacing=angle=>applyCursorFacing(cursor,angle);
applyPlayerFacing(heading);
// The overlay uses the same filtered heading and cap pose as the scene cursor.
bindPondFeedGesture({stage,cursor,animate});
stage.playerMenuFacing={
 steer,
 step(now){
  if(turnTime!==null)stepTurn(now);
  return {heading,turning:turnTime!==null,cap:cursor.style.getPropertyValue('--cap-pose'),
          lookX:cursor.style.getPropertyValue('--look-x'),lookY:cursor.style.getPropertyValue('--look-y')};
 },
 rest(){travelX=travelY=0},
 location(){return pointerLocation},
 resumeMouse(x,y){last=null;move({clientX:x,clientY:y,pointerType:'mouse',type:'menuhandoff'})}
};

function enabled(){return !stage.classList.contains('layout-editing')&&toggle.checked&&stage.dataset.foundation==='raw'&&!$('layered-house').hidden}
function animate(){return motion.checked&&!reduce.matches}
const phaseProfile=sceneV2Profile(runtimeOptions.batch)?.adaptiveDepthBudget===true;
const profiling=runtimeOptions.debug==='1'||phaseProfile;
const phases={movement:{count:0,total:0,max:0},depth:{count:0,total:0,max:0},rail:{count:0,total:0,max:0},effects:{count:0,total:0,max:0}};
function timePhase(name,fn){if(!phaseProfile)return fn();const start=performance.now();try{return fn();}finally{const p=phases[name],dt=performance.now()-start;p.count++;p.total+=dt;p.max=Math.max(p.max,dt);}}
if(phaseProfile)stage.playerPhaseStats=()=>Object.fromEntries(Object.entries(phases).map(([k,v])=>[k,{...v}]));
const coalesceInput=runtimeOptions.input==='frame'&&document.documentElement.dataset.sceneRender==='light';
const perfSamples=[];let lastFrameTime=null,perfFrameCount=0,perfPlacements=0,perfMoves=0,perfQueuedMoves=0,perfMovementMs=0;
let pendingMove=null,moveFrame=0,processingMove=false,placementSerial=0;
if(profiling)stage.playerPerformance=()=>{const a=perfSamples.slice();const sorted=a.map(v=>v.work).sort((a,b)=>a-b);return {samples:a.length,framesTotal:perfFrameCount,placementsTotal:perfPlacements,movesTotal:perfMoves,queuedMovesTotal:perfQueuedMoves,meanMoveMs:perfMoves?perfMovementMs/perfMoves:0,coalesced:coalesceInput,meanWorkMs:a.length?a.reduce((n,v)=>n+v.work,0)/a.length:0,p95WorkMs:sorted[Math.max(0,Math.ceil(sorted.length*.95)-1)]||0,slowFrames:a.filter(v=>v.gap>25&&v.gap<100).length,depthMs:a.length?a.reduce((n,v)=>n+v.depth,0)/a.length:0}};
function drawFrame(now){
 const begin=profiling?performance.now():0,gap=lastFrameTime===null?0:now-lastFrameTime;lastFrameTime=now;
 raf=null;
 // Apply the newest pointer sample before depth and effects in the same
 // frame. Do not place the turning cursor a second time on that frame.
 let moved=false;
 if(coalesceInput&&pendingMove){
  const event=pendingMove;pendingMove=null;
  if(!stage.hasAttribute('data-daily-dive-open')){
   processingMove=true;
   const before=placementSerial;
   try{timePhase('movement',()=>timedMove(event));moved=placementSerial!==before;}finally{processingMove=false;}
  }
 }
 const rect=stageRect();
 if(!moved&&turnTime!==null&&last&&!cursor.hidden){
  stepTurn(performance.now());
  if(rect.width&&rect.height)Object.assign(last,placePlayer(last.cx-rect.left,last.cy-rect.top,rect));
  if(turnTime!==null)requestFrame();
 }
 if(moved&&turnTime!==null&&last&&!cursor.hidden)requestFrame();
 const depthStart=profiling?performance.now():0;timePhase('depth',()=>drawObjectDepth(rect));timePhase('rail',()=>drawRailWindow(rect));const depthMs=profiling?performance.now()-depthStart:0;if(!enabled()||cursor.hidden){effects.hideSurface();return}
 timePhase('effects',()=>effects.render(now,shadow));
 if(profiling){perfFrameCount++;perfSamples.push({work:performance.now()-begin,gap,depth:depthMs});if(perfSamples.length>240)perfSamples.shift();if(runtimeOptions.debug==='1')effects.recordCounts()}
 if(effects.hasParticles()||((playerDepth.hasLiveRails()||playerDepth.hasLiveDepth())&&animate()))requestFrame()}
function invalidateDepthFrame(){playerDepth.invalidate();requestFrame()}
stage.addEventListener('layered-layout-change',invalidateDepthFrame);
const railObserver=new MutationObserver(invalidateDepthFrame);
function watchRails(){
 for(const {ids} of depthGroups)for(const id of ids){
  const el=$('layered-'+id);
  if(el){railObserver.observe(el,{attributes:true,attributeFilter:['hidden','src']});el.addEventListener('load',invalidateDepthFrame);}
 }
 for(const r of getRails()){
  const el=$('layered-'+r.id);
  if(el){railObserver.observe(el,{attributes:true,attributeFilter:['hidden','src']});el.addEventListener('load',invalidateDepthFrame);}
 }
}
watchRails();stage.addEventListener('layered-layout-change',watchRails);
document.addEventListener('input',invalidateDepthFrame);
function requestFrame(){if(!processingMove&&raf===null)raf=requestSceneFrame(drawFrame)}
let exitFrame=0,exitTarget=null,pointerLocation=null,viewportPoint=null,viewportFrame=0;
function hide(preserveDesk=false){
 if(coalesceInput)pendingMove=null;
 delete cursor.dataset.compositedFlight;
 stopPetting();stopSip();leaveViewport();pointerLocation=null;delete cursor.dataset.greenhouseExit;
 if(seat?.beanbag)releaseBeanbag();
 delete cursor.dataset.beanbagPushoff;
 seat?.release?.();
 cancelSceneFrame(exitFrame);exitFrame=0;exitTarget=null;cursor.style.scale='';
 if(preserveDesk===true)deskInteraction.suspend();
 else if(deskInteraction.active)deskInteraction.stopDeskSwivel();
 if(seat?.wii){clearWiiLoad();setWii(false);delete cursor.dataset.wii}
 if(seat?.sofa){
  clearLanding();
  delete cursor.dataset.lounge;
  cursor.querySelector('.pointer-arrow').getAnimations().forEach(a=>a.cancel());
 }
 seat=null;delete cursor.dataset.seat;cursor.getAnimations().forEach(a=>a.cancel());turnTime=null;target=heading;stage.classList.remove('behind-chart');travelX=travelY=0;delete cursor.dataset.cheer;railWindow.hidden=true;clearObjectShadows();delete cursor.dataset.stairDirection;delete cursor.dataset.stairCorner;clearDepth();cursor.hidden=true;stage.classList.remove('player-active');document.documentElement.classList.remove('realm-mouse');shadow=null;last=null;effects.resetTrail();if(raf!==null)cancelSceneFrame(raf);raf=null;if(idleTimer!==null)clearTimeout(idleTimer);idleTimer=null;effects.clearSurface()}
const mugs=createMugInteraction({stage,lookup:$,cursor,stageRect,enabled,hide,animate,resetWheel,
 setFacing:angle=>{heading=target=angle;applyPlayerFacing(heading)}});
const {loungeMugs,drinkLoungeMug,stopSip}=mugs;
function resetWheel(){for(const k of ['--tire-wide','--tire-tall','--body-wide','--body-tall'])cursor.style.setProperty(k,'1');cursor.style.setProperty('--wheel-suspension','0px');cursor.dataset.dashing='false'}
// Recompute the axle and all depth tests during turns, even after the
// mouse stops. Only real pointer movement emits particles.
function placementGeometry(u,v,rect){
 const left=u-15-19*Math.cos(heading),top=v-14-19*Math.sin(heading);
 return {left,top,x:(left+14)*W/rect.width,y:(top+32)*H/rect.height};
}
function placePlayer(u,v,rect,contact=null,pose=placementGeometry(u,v,rect)){
 placementSerial++;
 if(profiling)perfPlacements++;
const {left,top,x,y}=pose;
contact??=contacts(x,y);
const shadowLayout=getLayout(),box=shadowLayout['star-projector'];
if(box){
 const [bx,by,w,h]=box,theta=-(shadowLayout.rotations?.['star-projector']||0)*Math.PI/180;
 const localY=(x-bx-w/2)*Math.sin(theta)+(y-by-h/2)*Math.cos(theta);
 stage.classList.toggle('behind-chart',localY<h*.16);
}
const overlap=contact.blocked(x,y);
const id=overlap?null:contact.surface(x,y),roll=!!id,prior=cursor.dataset.drive;
cursor.hidden=false;if(!stage.classList.contains('player-active'))stage.classList.add('player-active');
if(document.documentElement.dataset.sceneRender==='light'&&!exitTarget&&!seat){
 // Keep free-pointer motion on a composited transform. Seat/exit poses
 // still use layout coordinates so their independent scale doesn't drift.
 if(!cursor.hasAttribute('data-composited-flight')){
  cursor.style.left=cursor.style.top='0px';cursor.dataset.compositedFlight='';
 }
 cursor.style.setProperty('--flight-x',left+'px');cursor.style.setProperty('--flight-y',top+'px');
}else{
 delete cursor.dataset.compositedFlight;
 cursor.style.left=left+'px';cursor.style.top=top+'px';
}
cursor.dataset.animate=String(animate());cursor.dataset.drive=roll?'roll':'flight';cursor.dataset.flight=roll?'ground':'hover';cursor.dataset.groundSupport=id||'none';
if(prior!==cursor.dataset.drive)cursor.dataset.driveAnim=roll?'land':'launch';
updateObjectShadows(x,y,roll,overlap);
shadow=overlap?null:id?{x,y,id,dist:0}:contact.projection(x,y);
if(shadow&&shadow.y>257&&shadow.y<431&&shadow.x<834){
 // Keep the whole penumbra on the floor beside the study pillar.
 shadow.edge=Math.min(1,(834-shadow.x)/20);
 shadow.x=Math.min(816,shadow.x);
}
cursor.dataset.shadowSurface=shadow?.id||'none';
if(!roll||!animate()){effects.resetTrail();resetWheel()}
return {x,y,id};
}
const onArt=createArtworkHitTester($);
const {startPetting,stopPetting}=createCatInteraction({stage,lookup:$,cursor,stageRect,getSeat:()=>seat,animate});
const {clearLanding,pressCushion}=createCushionEffects({stage,lookup:$,stageRect,animate,layerDepth});
let seat=null;
const {compressBeanbag,releaseBeanbag}=createBeanbagEffects({lookup:$,animate});
const {landOnSofa,landOnBeanbag,landOnStool}=createSeatLanding({cursor,animate,pressCushion,compressBeanbag});
const deskInteraction=createDeskInteraction({stage,lookup:$,cursor,stageRect,animate,enabled,
 getSeat:()=>seat,getHeading:()=>heading,setFacing:angle=>{heading=target=angle;applyPlayerFacing(heading)},
 hide,getExitTarget:()=>exitTarget,setExitTarget:value=>{exitTarget=value},setExitFrame:id=>{exitFrame=id},
 placePlayer,setLast:value=>{last=value},requestFrame,resetWheel});
const {startDeskSwivel,leaveDesk}=deskInteraction;
stage.addEventListener('sit',({detail})=>{
 if(detail.kitchenStool!=null&&seat?.kitchenStool===detail.kitchenStool)return;
 if(detail.desk&&seat?.desk)return;
 if(detail.beanbag&&seat?.beanbag&&Boolean(detail.wii)===Boolean(seat.wii))return;
 const from=!cursor.hidden?cursor.getBoundingClientRect():null,prev=seat?.sofa,angle=heading;
 const travel={x:travelX*26,y:travelY*24};
 const resume=detail.desk?deskInteraction.resumeState():null;
 hide(resume!==null);seat=detail;cursor.hidden=false;if(!stage.classList.contains('player-active'))stage.classList.add('player-active');
 cursor.dataset.seat='seated';cursor.dataset.drive='rest';cursor.dataset.animate=String(animate());
 heading=target=seat.dir;applyPlayerFacing(heading);resetWheel();
 cursor.style.left='calc('+seat.x/W*100+'% - 15px)';cursor.style.top='calc('+seat.y/H*100+'% - 28px)';
 if(seat.desk){startDeskSwivel(seat,from,angle,travel,resume);return}
 if(seat.wii){startWiiLoad(from,seat);return}
 if(seat.beanbag){landOnBeanbag(from);return}
 if(seat.kitchenStool!=null){landOnStool(seat,from);return;}
 if(seat.sofa){
  cursor.dataset.lounge='true';
  const cat=$('layered-napping-cat');
  const byCat=cat&&!cat.hidden&&seat.x>=406&&seat.x<=507;
  const delay=landOnSofa(seat,from,angle,prev);
  if(byCat)startPetting(seat,delay||0);
 }else if(animate())cursor.animate([{translate:'0 -9px'},{translate:'0 2px',offset:.7},{translate:'0 0'}],{duration:310,easing:'ease-out'});
});
new ResizeObserver(()=>{if(mugs.activeSip)stopSip();if(seat?.sofa){pressCushion(seat,0);if(stage.dataset.loungePet&&!animate())startPetting(seat,0)}}).observe(stage);
function sitAt(detail){stage.dispatchEvent(new CustomEvent('sit',{detail}))}
bindPlayerInteractionRouter({stage,lookup:$,stageRect,enabled,onArt,sitAt,getSeat:()=>seat,drinkLoungeMug,loungeMugs});
const {leaveCushion}=createCushionExit({stage,cursor,stageRect,enabled,animate,hide,placePlayer,requestFrame,resetWheel,
 getSeat:()=>seat,getHeading:()=>heading,getExitTarget:()=>exitTarget,setExitTarget:value=>{exitTarget=value},
 setExitFrame:value=>{exitFrame=value},setLast:value=>{last=value}});
function leaveViewport(){
 if(cursor.parentElement!==document.body)return;
 stage.append(cursor);delete cursor.dataset.viewportOnly;
 cancelSceneFrame(viewportFrame);viewportFrame=0;viewportPoint=null;
}
function drawViewportFacing(now){
 viewportFrame=0;
 if(!viewportPoint||cursor.parentElement!==document.body)return;
 if(turnTime!==null)stepTurn(now);
 const {x,y}=viewportPoint;
 cursor.style.left=(x-15-19*Math.cos(heading))+'px';
 cursor.style.top=(y-14-19*Math.sin(heading))+'px';
 if(turnTime!==null)viewportFrame=requestSceneFrame(drawViewportFacing);
}
function placeViewport(x,y,e){
 if(cursor.parentElement!==document.body){
  if(seat||exitTarget)hide();
  delete cursor.dataset.compositedFlight;
  last=null;effects.resetTrail({keepKind:true});shadow=null;clearDepth();clearObjectShadows();railWindow.hidden=true;effects.hideSurface();
  cursor.dataset.animate=String(animate());cursor.dataset.drive='flight';cursor.dataset.flight='hover';
  delete cursor.dataset.driveAnim;delete cursor.dataset.cheer;
  cursor.dataset.viewportOnly='';document.body.append(cursor);stage.classList.remove('player-active');
 }
 const now=performance.now();
 if(viewportPoint&&e.type==='pointermove')steer(x-viewportPoint.x,y-viewportPoint.y,now);
 viewportPoint={x,y};pointerLocation={x,y};cursor.hidden=false;document.documentElement.classList.add('realm-mouse');
 cancelSceneFrame(viewportFrame);drawViewportFacing(now);
}
function move(e){if(!enabled()||e.pointerType==='touch'){hide();return}const rect=stageRect();if(!rect.width||!rect.height)return;const u=e.clientX-rect.left,v=e.clientY-rect.top;
pointerLocation={x:e.clientX,y:e.clientY};document.documentElement.classList.add('realm-mouse');
if(u<0||v<0||u>rect.width||v>rect.height||e.target?.closest?.('#hud')){
 placeViewport(e.clientX,e.clientY,e);return;
}
leaveViewport();
if(exitTarget){exitTarget={cx:e.clientX,cy:e.clientY};return}
const sip=mugs.activeSip;
if(sip){
 if(Math.hypot(u-sip.x*rect.width/W,v-sip.y*rect.height/H)<19)return;
 hide();
}
if(seat){
 const [l,t,r,b]=seat.area,x=u*W/rect.width,y=v*H/rect.height;
 if(seat.sofa){
  const anchor=seat.pointer||{x:seat.x,y:seat.y};
  if(Math.hypot((x-anchor.x)*rect.width/W,(y-anchor.y)*rect.height/H)<18)return;
  if(animate()){leaveCushion(e,rect);return}
 }else{
  // Keep the sequence running if the mouse stays where the Wii was
  // clicked, even though the character ends up sitting across the room.
  if(seat.wii&&Math.hypot(u-seat.pointer.x*rect.width/W,v-seat.pointer.y*rect.height/H)<18)return;
  if(x>=l-5&&x<=r+5&&y>=t-5&&y<=b+5)return;
  if(seat.desk&&animate()){leaveDesk(e,rect);return}
  if((seat.beanbag||seat.kitchenStool!=null||seat.greenhouse)&&cursor.dataset.seat==='seated'&&animate()){
   leaveCushion(e,rect);return;
  }
 }
 hide();
}
const now=performance.now();
if(last&&e.type==='pointermove'){
 steer(e.clientX-last.cx,e.clientY-last.cy,now);
 if(turnTime!==null)stepTurn(now);
}
pointerLocation={x:e.clientX,y:e.clientY};document.documentElement.classList.add('realm-mouse');
const pose=placementGeometry(u,v,rect),contact=contacts(pose.x,pose.y,last),{x,y,id}=placePlayer(u,v,rect,contact,pose),roll=!!id;
if(last){const dx=e.clientX-last.cx,dy=e.clientY-last.cy,dt=Math.max(8,now-last.t),speed=Math.hypot(dx,dy)/dt;if(roll&&last.id&&animate()){angle=wheelTravelAngle(angle,dx,dy);const pose=cartoonWheelPose(angle),energy=Math.min(1,.35+speed*.8);cursor.dataset.wheelFrame=String(pose.frame);for(const [k,v] of Object.entries({'--wheel-pose':pose.rotation+'deg','--tread-y':pose.tread+'px','--tire-wide':1+(pose.wide-1)*energy,'--tire-tall':1+(pose.tall-1)*energy,'--wheel-suspension':pose.bounce*energy+'px','--body-wide':1+(pose.wide-1)*energy*.22,'--body-tall':1+(pose.tall-1)*energy*.22}))cursor.style.setProperty(k,String(v));effects.emit(last,{x,y,id},speed,now,contact.receiver)}}
last={x,y,id,cx:e.clientX,cy:e.clientY,t:now};if(idleTimer!==null)clearTimeout(idleTimer);idleTimer=setTimeout(()=>{travelX=travelY=0;resetWheel();cursor.style.removeProperty("--look-x");cursor.style.removeProperty("--look-y")},140);requestFrame()}
stage.addEventListener('open-mailbox',hide);stage.addEventListener('layered-edit-mode',hide);
function timedMove(event){
 if(!profiling)return move(event);
 const start=performance.now();perfMoves++;
 try{return move(event);}finally{perfMovementMs+=performance.now()-start;}
}
function queueMove(e){
 if(profiling)perfQueuedMoves++;
 pendingMove=e;
 if(coalesceInput){requestFrame();return;}
 if(!moveFrame)moveFrame=requestSceneFrame(()=>{
  moveFrame=0;const event=pendingMove;pendingMove=null;
  if(event)timedMove(event);
 });
}
function cancelMove(){cancelSceneFrame(moveFrame);moveFrame=0;pendingMove=null}
document.documentElement.addEventListener('pointerleave',event=>{if(event.pointerType==='mouse'&&!stage.hasAttribute('data-daily-dive-open')){cancelMove();hide()}});
window.addEventListener('blur',cancelMove);
window.addEventListener('pointercancel',cancelMove);
window.addEventListener('pointermove',event=>{if(!stage.hasAttribute('data-daily-dive-open'))queueMove(event)},{passive:true});stage.addEventListener('pointerdown',e=>{
 cancelMove();timedMove(e);
 if(cursor.hidden||!animate()||e.button!==0)return;
 if(!seat?.sofa)cursor.dataset.cheer='true';
});
cursor.addEventListener('animationend',e=>{if(e.animationName==='hatHop')delete cursor.dataset.cheer});window.addEventListener('blur',hide);window.addEventListener('pointercancel',hide);document.addEventListener('visibilitychange',()=>{if(document.hidden)hide()});toggle.addEventListener('input',hide);motion.addEventListener('input',()=>{effects.resetTrail();cursor.dataset.animate=String(animate());resetWheel();requestFrame()});reduce.addEventListener('change',()=>{effects.discardParticles();cursor.dataset.animate=String(animate());requestFrame()});$('layered-house-select').addEventListener('change',hide);cursor.addEventListener('animationend',e=>{if(e.animationName==='cartoonWheelLand'||e.animationName==='cartoonWheelLaunch')delete cursor.dataset.driveAnim});
}
