import {runtimeOptions} from '../app/runtime-options.js';
import {createCursorView,applyCursorFacing} from "./presentation/cursor-view.js";
import {bindPondFeedGesture} from "./interactions/feed-gesture.js";
import {createSeatLanding} from "./interactions/seat-landing.js";
import {filterTravel,stepFacing} from "./motion/facing.js";
import {createContactModel} from "../engine/scene/contact-query.js";
import { createDeskInteraction } from "./interactions/desk.js";
import { createCushionEffects,createBeanbagEffects } from "./interactions/fabric.js";
import { createWiiInteraction } from "./interactions/wii.js";
import { createCatInteraction } from "./interactions/cat.js";
import { createMugInteraction } from "./interactions/mugs.js";
import { cushionAt,beanbagSeat,wiiConsoleArea,seats } from "./interactions/seats.js";
import { createArtworkHitTester,createFocusTarget,within } from "./input/hit-testing.js";
import { createObjectShadows } from "./depth/shadows.js";
import { createPlayerDepth } from "./depth/occlusion.js";
import { createLoungeMediaControls } from "./interactions/lounge-media.js";
import { exhaustCels, exhaustProfile, smokeProfile, trailSamples, wheelTravelAngle, cartoonWheelPose, drawExhaustCel } from "./effects/trails.js";
import { createSceneGeometry } from "../engine/scene/placement-data.js";
import { SCENE_WIDTH, SCENE_HEIGHT, frontGap, createBoxProjection } from "../engine/core/scene-space.js";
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

// Contacts and visual depth profiles share one source of model-space geometry.
const {surfaces,baseFootprints,layoutBases,railPaths,depthGroups}=createSceneGeometry(!!$('layered-kitchen'));
let footprints=baseFootprints;
function behindSprite(id,x,y){
 const group=depthGroups.find(row=>row.ids.includes(id));
 const box=group&&shadowLayout[group.ids[0]];
 return box&&frontGap(box,group.front,x,y)>0;
}
let shadowLayout=layoutBases;
function railSegments(layout){
 const extra=Object.entries(stage.terraceSpans||{}).map(([id,{box,paths,contactPaths}])=>({id,box,paths:contactPaths||paths}));
 return [...railPaths,...extra].map(({id,z,paths,box})=>{
  const b=box||layoutBases[id],q=layout[id]||b;
  const {sx,sy,project}=createBoxProjection(b,q,layout.rotations?.[id]||0);
  return {id,z,box:b,width:Math.max(3,6*Math.min(sx,sy)),height:Math.max(15,(stage.terraceSpans?.[id]?.lamp?94:46)*sy),segments:paths.flatMap(path=>{const p=path.map(project);return p.slice(1).map((v,i)=>[p[i],v])})}
 })
}
let activeRails=railSegments(layoutBases);
stage.addEventListener('layered-layout-change',e=>{const boxes=e.detail;shadowLayout=boxes;activeRails=railSegments(boxes);footprints=baseFootprints.map(([id,p,front,z])=>{const b=layoutBases[id],q=boxes[id];if(!b||!q)return [id,p,front,z];const {sy,project}=createBoxProjection(b,q,boxes.rotations?.[id]||0);const points=p.map(project);const delta=(front-Math.max(...p.map(v=>v[1])))*sy;return [id,points,Math.max(...points.map(v=>v[1]))+delta,z]})});
function layerDepth(id){const el=$('layered-'+id);return el?Number(el.style.zIndex||getComputedStyle(el).zIndex)||0:0}
function physicalLayer(id){return !!$('layered-'+id)&&!$('layered-'+id).hidden&&layerDepth(id)>layerDepth('house')}
let contactModel,contactFootprints,contactRails;
function contacts(){
 if(!contactModel||contactFootprints!==footprints||contactRails!==activeRails){
  contactFootprints=footprints;contactRails=activeRails;
  contactModel=createContactModel({surfaces,footprints,rails:activeRails});
 }
 const houseDepth=layerDepth('house');
 return contactModel.snapshot(id=>{
  const el=$('layered-'+id);
  return !!el&&!el.hidden&&(Number(el.style.zIndex||getComputedStyle(el).zIndex)||0)>houseDepth;
 });
}
const cursor=createCursorView();
const {clearWiiLoad,setWii,startWiiLoad}=createWiiInteraction({stage,cursor,stageRect,
 animate,getSeat:()=>seat,compressBeanbag:(...args)=>compressBeanbag(...args)});
const maskSupported=CSS.supports('mask-image','url("x")')||CSS.supports('-webkit-mask-image','url("x")');
const {clearObjectShadows,updateObjectShadows}=createObjectShadows({stage,lookup:$,cursor,
 layoutBases,maskSupported,getLayout:()=>shadowLayout,getLast:()=>last,enabled,layerDepth,
 behindSprite,getContacts:contacts,requestFrame});
const canvas=document.createElement('canvas');canvas.id='layered-player-fx';canvas.width=W;canvas.height=H;canvas.hidden=true;canvas.setAttribute('aria-hidden','true');stage.append(canvas,cursor);const g=canvas.getContext('2d');
const playerDepth=createPlayerDepth({stage,lookup:$,cursor,maskSupported,stageRect,depthGroups,
 getLayout:()=>shadowLayout,getRails:()=>activeRails,getLast:()=>last,getSeat:()=>seat,requestFrame,physicalLayer});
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
let fxLeft=0,fxTop=0;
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
 if(beginEffects()){
 g.save();g.clip(floorClip);if(shadow){const width=17*(1+shadow.dist/180);g.save();g.translate(shadow.x,shadow.y);g.scale(1,.40);const grad=g.createRadialGradient(0,0,0,0,0,width);grad.addColorStop(0,'rgba(30,25,35,'+Math.max(.25,.7-shadow.dist/190)*(shadow.edge??1)+')');grad.addColorStop(.65,'rgba(35,29,39,.22)');grad.addColorStop(1,'rgba(35,29,39,0)');g.fillStyle=grad;g.fillRect(-width,-width,width*2,width*2);g.restore()}
// A pointer event can arrive after the frame timestamp but before its callback.
for(const p of particles){
 const elapsed=Math.max(0,now-p.born),age=elapsed/p.life,frames=exhaustCels[p.kind];
 const frame=p.kind==='smoke'?Math.min(frames.length-1,Math.floor(age*frames.length)):(Math.floor(elapsed/58)+p.seed)%frames.length;
 drawExhaustCel(g,frames[frame],p.x,p.y-(p.kind==='smoke'?8*age:0),p.kind==='smoke'?(age>.65?2:1):p.scale,p.kind==='smoke'?.4*Math.min(1,age*9)*(1-age):.92*Math.min(1,(1-age)/.32))}
g.restore();g.globalAlpha=1;
 }
 if(profiling){perfFrameCount++;perfSamples.push({work:performance.now()-begin,gap,depth:depthMs});if(perfSamples.length>240)perfSamples.shift();canvas.dataset.fire=String(particles.filter(p=>p.kind==='flame').length);canvas.dataset.smoke=String(particles.filter(p=>p.kind==='smoke').length)}
 if(particles.length||((playerDepth.hasLiveRails()||playerDepth.hasLiveDepth())&&animate()))requestFrame()}
stage.addEventListener('layered-layout-change',requestFrame);
const railObserver=new MutationObserver(requestFrame);
function watchRails(){
 for(const {ids} of depthGroups)for(const id of ids){
  const el=$('layered-'+id);
  if(el){railObserver.observe(el,{attributes:true,attributeFilter:['hidden','src']});el.addEventListener('load',requestFrame);}
 }
 for(const r of activeRails){
  const el=$('layered-'+r.id);
  if(el){railObserver.observe(el,{attributes:true,attributeFilter:['hidden','src']});el.addEventListener('load',requestFrame);}
 }
}
watchRails();stage.addEventListener('layered-layout-change',watchRails);
document.addEventListener('input',requestFrame);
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
const box=shadowLayout['star-projector'];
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
const focusTarget=createFocusTarget(stage);
for(const [i,place] of seats.entries()){
 focusTarget(['Sit on beanbag','Sit on sofa','Sit in desk chair','Sit in greenhouse'][i],place.area,()=>sitAt(place));
}
const {leftSpeaker,rightSpeaker,tvBox,cabinetVisible,playGuitarRiff,toggleLoungeTv,setLoungeTv}
 =createLoungeMediaControls({stage,lookup:$,focusTarget});
const playWii=(x=258,y=463)=>{
 if(stage.dataset.loungeTv==='off')setLoungeTv(true);
 sitAt({...beanbagSeat,wii:true,pointer:{x,y}});
};
focusTarget('Load Wii disc and play bowling',wiiConsoleArea,()=>playWii());
for(const [i,x,y] of [[0,271,327],[1,304,320],[2,339,312]]){
 focusTarget('Sit on kitchen stool '+(i+1),[x-17,y-11,x+17,y+20],()=>{
  const place=stage.kitchenStoolSeat?.(i);if(place)sitAt(place);
 });
}
for(const mug of loungeMugs)focusTarget('Drink from the '+mug.name+' coffee mug',mug.box,()=>drinkLoungeMug(mug));
function sitBesideCat(side='left',pointer=null){
 const cat=$('layered-napping-cat');
 if(!cat||cat.hidden)return;
 if(seat?.catPet===side)return;
 const place=cushionAt(side==='right'?494:412,side==='right'?385:402);
 sitAt({...place,catPet:side,...(pointer?{pointer}:{})});
}
focusTarget('Sit beside and pet the cat',[403,365,425,410],()=>sitBesideCat());
focusTarget('Open mailbox',[701,646,766,735],()=>stage.dispatchEvent(new Event('open-mailbox')));
stage.addEventListener('click',e=>{
 if(e.target.closest('button,input,select,details'))return;
 const rect=stageRect(),x=(e.clientX-rect.left)*W/rect.width,y=(e.clientY-rect.top)*H/rect.height;
 if(cabinetVisible()){
  if((within(leftSpeaker,x,y)||within(rightSpeaker,x,y))&&onArt('media-console',e)){
   playGuitarRiff();return;
  }
  if(within(tvBox,x,y)&&(onArt('mountain-screen',e)||onArt('media-console',e))){
   toggleLoungeTv();return;
  }
 }
 if(!enabled())return;
 const mug=loungeMugs.find(m=>within(m.box,x,y));
 if(mug&&onArt('coffee-table',e)){e.stopImmediatePropagation();drinkLoungeMug(mug);return}
 if(onArt('napping-cat',e)){
  const cat=$('layered-napping-cat').getBoundingClientRect();
  sitBesideCat(e.clientX<cat.left+cat.width/2?'left':'right',{x,y});return;
 }
 if(onArt('lounge-wii-console',e)){playWii(x,y);return}
 const stool=stage.kitchenStoolSeat?.(e);
 if(stool){sitAt(stool);return}
 for(const place of seats){
  const [l,t,r,b]=place.area;
  if(!place.sofa&&(x<l||x>r||y<t||y>b))continue;
  if(place.beanbag&&!onArt('lounge-beanbag',e))continue;
  if(place.sofa){
   if(!onArt('sofa',e))continue;
   if(onArt('coffee-table',e)||onArt('lounge-books',e))return;
   sitAt({...cushionAt(x,y),pointer:{x,y}});
  }else sitAt(place);
  break;
 }
});
function leaveCushion(e,rect){
 const b=cursor.getBoundingClientRect(),startX=b.left-rect.left,startY=b.top-rect.top;
 const loungeBag=seat?.beanbag===true;
 const lowSeat=loungeBag||seat?.kitchenStool!=null;
 const greenhouse=seat?.greenhouse===true;
 const face=heading;
 hide();exitTarget={cx:e.clientX,cy:e.clientY};
 cursor.hidden=false;if(!stage.classList.contains('player-active'))stage.classList.add('player-active');
 cursor.dataset.animate='true';cursor.dataset.drive='rest';
 if(greenhouse){cursor.dataset.seat='seated';cursor.dataset.greenhouseExit='seat';}
 if(loungeBag)cursor.dataset.beanbagPushoff='';
 cursor.style.left=startX+'px';cursor.style.top=startY+'px';
 const start=performance.now(),duration=greenhouse?660:lowSeat?480:520;
 const smooth=t=>t*t*(3-2*t);
 function tick(now){
  if(!exitTarget||!enabled()){hide();return}
  const r=stageRect(),{cx,cy}=exitTarget;
  const u=cx-r.left,v=cy-r.top,t=animate()?Math.max(0,Math.min(1,(now-start)/duration)):1;
  if(greenhouse){
   // Gather on the cushion, push forward past the chair arms, then steer to
   // the pointer. Keep the seated silhouette until the actual push-off.
   const push=Math.min(1,t/.24),p=smooth(Math.max(0,(t-.15)/.85));
   const tx=u-15-19*Math.cos(face),ty=v-14-19*Math.sin(face);
   const front=Math.sign(tx-startX)||1,release=Math.sin(Math.PI*p);
   const squash=t<.24?Math.sin(Math.PI*push):0;
   const left=startX+(tx-startX)*p+front*3.5*release;
   const top=startY+(ty-startY)*p+3.6*squash+Math.sin(Math.PI*p)*(10*(1-p)-7*p);
   if(t>=.18)delete cursor.dataset.seat;
   if(t>=.34)cursor.dataset.greenhouseExit='depart';
   const pos=placePlayer(left+15+19*Math.cos(heading),top+14+19*Math.sin(heading),r);
   if(t<.18)cursor.dataset.drive='rest';
   else if(t<.69){cursor.dataset.drive='flight';cursor.dataset.flight='hover'}
   cursor.style.scale=(1+.067*squash-.033*release)+' '+(1-.075*squash+.064*release);
   last={...pos,cx,cy,t:now};requestFrame();
   if(t<1)exitFrame=requestAnimationFrame(tick);
   else{exitFrame=0;exitTarget=null;cursor.style.scale='';delete cursor.dataset.greenhouseExit;resetWheel()}
   return;
  }
  if(loungeBag&&t>=.32)delete cursor.dataset.beanbagPushoff;
  const tx=u-15-19*Math.cos(heading),ty=v-14-19*Math.sin(heading);
  const p=smooth(Math.max(0,(t-.13)/.87));
  const lift=(lowSeat?18:23)*Math.sin(Math.PI*p);
  const squash=t<.16?Math.sin(Math.PI*t/.16):0;
  const left=startX+(tx-startX)*p,top=startY+(ty-startY)*p-lift+3*squash;
  const pos=placePlayer(left+15+19*Math.cos(heading),top+14+19*Math.sin(heading),r);
  cursor.style.scale=(1+.075*squash-.035*Math.sin(Math.PI*p))+' '+(1-.09*squash+.055*Math.sin(Math.PI*p));
  if(t<.16)cursor.dataset.drive='rest';
  else if(t<.85){cursor.dataset.drive='flight';cursor.dataset.flight='hover'}
  last={...pos,cx,cy,t:now};requestFrame();
  if(t<1)exitFrame=requestAnimationFrame(tick);
  else{exitFrame=0;exitTarget=null;cursor.style.scale='';resetWheel()}
 }
 exitFrame=requestAnimationFrame(tick);
}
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
