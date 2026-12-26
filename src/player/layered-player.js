import {canvas2D} from "../engine/render/canvas-context.js";
import {runtimeOptions} from '../app/runtime-options.js';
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
import { exhaustCels, exhaustProfile, smokeProfile, trailSamples, wheelTravelAngle, cartoonWheelPose, drawExhaustCel } from "./effects/trails.js";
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
const canvas=document.createElement('canvas');canvas.id='layered-player-fx';canvas.width=W;canvas.height=H;canvas.hidden=true;canvas.setAttribute('aria-hidden','true');stage.append(canvas,cursor);const g=canvas2D(canvas);
const playerDepth=createPlayerDepth({stage,lookup:$,cursor,maskSupported,stageRect,depthGroups,
 getLayout,getRails,getLast:()=>last,getSeat:()=>seat,requestFrame,physicalLayer});
const {clearDepth,drawObjectDepth,drawRailWindow,railWindow}=playerDepth;
let travelX=0,travelY=0;
let last=null,shadow=null,particles=[],raf=null,angle=0,carry=0,lastKind=null,idleTimer=null,serial=0;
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
function trace(g,p){g.moveTo(...p[0]);for(const q of p.slice(1))g.lineTo(...q);g.closePath()}
const floorClip=new Path2D();
for(const [,points] of surfaces)trace(floorClip,points);
const profiling=runtimeOptions.debug==='1';
const coalesceInput=runtimeOptions.input==='frame'&&document.documentElement.dataset.sceneRender==='light';
const perfSamples=[];let lastFrameTime=null,perfFrameCount=0,perfPlacements=0,perfMoves=0,perfQueuedMoves=0,perfMovementMs=0;
let pendingMove=null,moveFrame=0,processingMove=false,placementSerial=0;
if(profiling)stage.playerPerformance=()=>{const a=perfSamples.slice();const sorted=a.map(v=>v.work).sort((a,b)=>a-b);return {samples:a.length,framesTotal:perfFrameCount,placementsTotal:perfPlacements,movesTotal:perfMoves,queuedMovesTotal:perfQueuedMoves,meanMoveMs:perfMoves?perfMovementMs/perfMoves:0,coalesced:coalesceInput,meanWorkMs:a.length?a.reduce((n,v)=>n+v.work,0)/a.length:0,p95WorkMs:sorted[Math.max(0,Math.ceil(sorted.length*.95)-1)]||0,slowFrames:a.filter(v=>v.gap>25&&v.gap<100).length,depthMs:a.length?a.reduce((n,v)=>n+v.depth,0)/a.length:0}};
// Work in integer scene pixels. Keep a small padded window around the
// shadow and all living trail cels, including distant particles after a dash.
let fxLeft=0,fxTop=0,paintedStaticShadow=null;
canvas.addEventListener('contextrestored',()=>{paintedStaticShadow=null;requestFrame()});
function staticShadowUnchanged(){
 // Live foreground occlusion may request a frame without changing the
 // independent floor-shadow raster. Keep that existing backing store;
 // never retain a frame containing an exhaust particle.
 return particles.length===0&&shadow&&paintedStaticShadow&&!canvas.hidden&&
  shadow.x===paintedStaticShadow.x&&shadow.y===paintedStaticShadow.y&&
  shadow.dist===paintedStaticShadow.dist&&shadow.edge===paintedStaticShadow.edge&&
  shadow.id===paintedStaticShadow.id;
}
function beginEffects(){
 let l=W,t=H,r=0,b=0;
 if(shadow){
  const radius=Math.ceil(18*(1+shadow.dist/180));
  l=shadow.x-radius;r=shadow.x+radius;t=shadow.y-radius;b=shadow.y+radius;
 }
 for(const p of particles){
  // The largest cel is 7 by 8 at 2x. Smoke also rises by eight pixels.
  l=Math.min(l,p.x-10);r=Math.max(r,p.x+10);
  t=Math.min(t,p.y-26);b=Math.max(b,p.y+2);
 }
 if(r<=l||b<=t){canvas.hidden=true;return false}
 l=Math.max(0,Math.floor(l));t=Math.max(0,Math.floor(t));
 r=Math.min(W,Math.ceil(r));b=Math.min(H,Math.ceil(b));
 // Grow immediately, shrink only after a wide trail clears.
 function fit(size,need,limit){
  if(need<=size&&need>size/3)return size;
  return Math.min(limit,Math.max(128,Math.ceil((need+32)/128)*128));
 }
 const w=fit(canvas.width,r-l,W),h=fit(canvas.height,b-t,H);
 const resized=w!==canvas.width||h!==canvas.height;
 if(w!==canvas.width){canvas.width=w;canvas.style.width=w/W*100+'%'}
 if(h!==canvas.height){canvas.height=h;canvas.style.height=h/H*100+'%'}
 if(resized||l<fxLeft||r>fxLeft+w||t<fxTop||b>fxTop+h){
  fxLeft=Math.max(0,Math.min(W-w,Math.floor((l+r-w)/2)));
  fxTop=Math.max(0,Math.min(H-h,Math.floor((t+b-h)/2)));
  canvas.style.transform='translate('+fxLeft/w*100+'%,'+fxTop/h*100+'%)';
 }
 if(canvas.hidden)canvas.hidden=false;
 g.setTransform(1,0,0,1,-fxLeft,-fxTop);
 g.clearRect(fxLeft,fxTop,w,h);
 return true;
}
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
   try{timedMove(event);moved=placementSerial!==before;}finally{processingMove=false;}
  }
 }
 const rect=stageRect();
 if(!moved&&turnTime!==null&&last&&!cursor.hidden){
  stepTurn(performance.now());
  if(rect.width&&rect.height)Object.assign(last,placePlayer(last.cx-rect.left,last.cy-rect.top,rect));
  if(turnTime!==null)requestFrame();
 }
 if(moved&&turnTime!==null&&last&&!cursor.hidden)requestFrame();
 const depthStart=profiling?performance.now():0;drawObjectDepth(rect);drawRailWindow(rect);const depthMs=profiling?performance.now()-depthStart:0;if(!enabled()||cursor.hidden){canvas.hidden=true;return}
 particles=particles.filter(p=>now-p.born<p.life);
 if(!staticShadowUnchanged()){
 paintedStaticShadow=null;
 if(beginEffects()){
 g.save();g.clip(floorClip);if(shadow){const width=17*(1+shadow.dist/180);g.save();g.translate(shadow.x,shadow.y);g.scale(1,.40);const grad=g.createRadialGradient(0,0,0,0,0,width);grad.addColorStop(0,'rgba(30,25,35,'+Math.max(.25,.7-shadow.dist/190)*(shadow.edge??1)+')');grad.addColorStop(.65,'rgba(35,29,39,.22)');grad.addColorStop(1,'rgba(35,29,39,0)');g.fillStyle=grad;g.fillRect(-width,-width,width*2,width*2);g.restore()}
// A pointer event can arrive after the frame timestamp but before its callback.
for(const p of particles){
 const elapsed=Math.max(0,now-p.born),age=elapsed/p.life,frames=exhaustCels[p.kind];
 const frame=p.kind==='smoke'?Math.min(frames.length-1,Math.floor(age*frames.length)):(Math.floor(elapsed/58)+p.seed)%frames.length;
 drawExhaustCel(g,frames[frame],p.x,p.y-(p.kind==='smoke'?8*age:0),p.kind==='smoke'?(age>.65?2:1):p.scale,p.kind==='smoke'?.4*Math.min(1,age*9)*(1-age):.92*Math.min(1,(1-age)/.32))}
g.restore();g.globalAlpha=1;
 if(!particles.length&&shadow)paintedStaticShadow={...shadow};
 }
 }
 if(profiling){perfFrameCount++;perfSamples.push({work:performance.now()-begin,gap,depth:depthMs});if(perfSamples.length>240)perfSamples.shift();canvas.dataset.fire=String(particles.filter(p=>p.kind==='flame').length);canvas.dataset.smoke=String(particles.filter(p=>p.kind==='smoke').length)}
 if(particles.length||((playerDepth.hasLiveRails()||playerDepth.hasLiveDepth())&&animate()))requestFrame()}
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
function requestFrame(){if(!processingMove&&raf===null)raf=requestAnimationFrame(drawFrame)}
let exitFrame=0,exitTarget=null,pointerLocation=null,viewportPoint=null,viewportFrame=0;
function hide(preserveDesk=false){
 if(coalesceInput)pendingMove=null;
 delete cursor.dataset.compositedFlight;
 stopPetting();stopSip();leaveViewport();pointerLocation=null;delete cursor.dataset.greenhouseExit;
 if(seat?.beanbag)releaseBeanbag();
 delete cursor.dataset.beanbagPushoff;
 seat?.release?.();
 cancelAnimationFrame(exitFrame);exitFrame=0;exitTarget=null;cursor.style.scale='';
 if(preserveDesk===true)deskInteraction.suspend();
 else if(deskInteraction.active)deskInteraction.stopDeskSwivel();
 if(seat?.wii){clearWiiLoad();setWii(false);delete cursor.dataset.wii}
 if(seat?.sofa){
  clearLanding();
  delete cursor.dataset.lounge;
  cursor.querySelector('.pointer-arrow').getAnimations().forEach(a=>a.cancel());
 }
 seat=null;delete cursor.dataset.seat;cursor.getAnimations().forEach(a=>a.cancel());turnTime=null;target=heading;stage.classList.remove('behind-chart');travelX=travelY=0;delete cursor.dataset.cheer;railWindow.hidden=true;clearObjectShadows();delete cursor.dataset.stairDirection;delete cursor.dataset.stairCorner;clearDepth();cursor.hidden=true;stage.classList.remove('player-active');document.documentElement.classList.remove('realm-mouse');shadow=null;last=null;particles=[];carry=0;lastKind=null;if(raf!==null)cancelAnimationFrame(raf);raf=null;if(idleTimer!==null)clearTimeout(idleTimer);idleTimer=null;g.clearRect(0,0,W,H);canvas.hidden=true;canvas.dataset.fire=canvas.dataset.smoke='0'}
const mugs=createMugInteraction({stage,lookup:$,cursor,stageRect,enabled,hide,animate,resetWheel,
 setFacing:angle=>{heading=target=angle;applyPlayerFacing(heading)}});
const {loungeMugs,drinkLoungeMug,stopSip}=mugs;
function resetWheel(){for(const k of ['--tire-wide','--tire-tall','--body-wide','--body-tall'])cursor.style.setProperty(k,'1');cursor.style.setProperty('--wheel-suspension','0px');cursor.dataset.dashing='false'}
function emit(from,to,speed,now,receiver){const fire=exhaustProfile(speed),smoke=smokeProfile(speed),kind=fire.fire?'flame':smoke.active?'smoke':null;if(!kind||!from||from.id!==to.id||Math.hypot(to.x-from.x,to.y-from.y)>180){carry=0;lastKind=null;return}if(kind!==lastKind)carry=0;lastKind=kind;const result=trailSamples(from,to,kind==='flame'?fire.spacing:smoke.spacing,carry,48);carry=result.carry;for(const p of result.points){if(receiver(p.x,p.y)!==to.id)continue;particles.push({x:p.x,y:p.y,kind,born:now,life:kind==='flame'?430+fire.fire*180:480+smoke.energy*180,scale:kind==='flame'?Math.round(fire.size):1,seed:serial++%12})}if(particles.length>120)particles.splice(0,particles.length-120)}
// Recompute the axle and all depth tests during turns, even after the
// mouse stops. Only real pointer movement emits particles.
function placePlayer(u,v,rect,contact=contacts()){
 placementSerial++;
 if(profiling)perfPlacements++;
const left=u-15-19*Math.cos(heading),top=v-14-19*Math.sin(heading);
const x=(left+14)*W/rect.width,y=(top+32)*H/rect.height;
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
if(!roll||!animate()){particles=[];carry=0;lastKind=null;resetWheel()}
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
 cancelAnimationFrame(viewportFrame);viewportFrame=0;viewportPoint=null;
}
function drawViewportFacing(now){
 viewportFrame=0;
 if(!viewportPoint||cursor.parentElement!==document.body)return;
 if(turnTime!==null)stepTurn(now);
 const {x,y}=viewportPoint;
 cursor.style.left=(x-15-19*Math.cos(heading))+'px';
 cursor.style.top=(y-14-19*Math.sin(heading))+'px';
 if(turnTime!==null)viewportFrame=requestAnimationFrame(drawViewportFacing);
}
function placeViewport(x,y,e){
 if(cursor.parentElement!==document.body){
  if(seat||exitTarget)hide();
  delete cursor.dataset.compositedFlight;
  last=null;particles=[];carry=0;shadow=null;clearDepth();clearObjectShadows();railWindow.hidden=true;canvas.hidden=true;
  cursor.dataset.animate=String(animate());cursor.dataset.drive='flight';cursor.dataset.flight='hover';
  delete cursor.dataset.driveAnim;delete cursor.dataset.cheer;
  cursor.dataset.viewportOnly='';document.body.append(cursor);stage.classList.remove('player-active');
 }
 const now=performance.now();
 if(viewportPoint&&e.type==='pointermove')steer(x-viewportPoint.x,y-viewportPoint.y,now);
 viewportPoint={x,y};pointerLocation={x,y};cursor.hidden=false;document.documentElement.classList.add('realm-mouse');
 cancelAnimationFrame(viewportFrame);drawViewportFacing(now);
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
const contact=contacts(),{x,y,id}=placePlayer(u,v,rect,contact),roll=!!id;
if(last){const dx=e.clientX-last.cx,dy=e.clientY-last.cy,dt=Math.max(8,now-last.t),speed=Math.hypot(dx,dy)/dt;if(roll&&last.id&&animate()){angle=wheelTravelAngle(angle,dx,dy);const pose=cartoonWheelPose(angle),energy=Math.min(1,.35+speed*.8);cursor.dataset.wheelFrame=String(pose.frame);for(const [k,v] of Object.entries({'--wheel-pose':pose.rotation+'deg','--tread-y':pose.tread+'px','--tire-wide':1+(pose.wide-1)*energy,'--tire-tall':1+(pose.tall-1)*energy,'--wheel-suspension':pose.bounce*energy+'px','--body-wide':1+(pose.wide-1)*energy*.22,'--body-tall':1+(pose.tall-1)*energy*.22}))cursor.style.setProperty(k,String(v));emit(last,{x,y,id},speed,now,contact.receiver)}}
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
 if(!moveFrame)moveFrame=requestAnimationFrame(()=>{
  moveFrame=0;const event=pendingMove;pendingMove=null;
  if(event)timedMove(event);
 });
}
function cancelMove(){cancelAnimationFrame(moveFrame);moveFrame=0;pendingMove=null}
document.documentElement.addEventListener('pointerleave',event=>{if(event.pointerType==='mouse'&&!stage.hasAttribute('data-daily-dive-open')){cancelMove();hide()}});
window.addEventListener('blur',cancelMove);
window.addEventListener('pointercancel',cancelMove);
window.addEventListener('pointermove',event=>{if(!stage.hasAttribute('data-daily-dive-open'))queueMove(event)},{passive:true});stage.addEventListener('pointerdown',e=>{
 cancelMove();timedMove(e);
 if(cursor.hidden||!animate()||e.button!==0)return;
 if(!seat?.sofa)cursor.dataset.cheer='true';
});
cursor.addEventListener('animationend',e=>{if(e.animationName==='hatHop')delete cursor.dataset.cheer});window.addEventListener('blur',hide);window.addEventListener('pointercancel',hide);document.addEventListener('visibilitychange',()=>{if(document.hidden)hide()});toggle.addEventListener('input',hide);motion.addEventListener('input',()=>{particles=[];carry=0;lastKind=null;cursor.dataset.animate=String(animate());resetWheel();requestFrame()});reduce.addEventListener('change',()=>{particles=[];cursor.dataset.animate=String(animate());requestFrame()});$('layered-house-select').addEventListener('change',hide);cursor.addEventListener('animationend',e=>{if(e.animationName==='cartoonWheelLand'||e.animationName==='cartoonWheelLaunch')delete cursor.dataset.driveAnim});
}
