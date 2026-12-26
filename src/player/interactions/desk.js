import {requestSceneFrame,cancelSceneFrame} from '../../engine/animation/frame-dispatcher.js';
import { SCENE_WIDTH,SCENE_HEIGHT } from "../../engine/core/scene-space.js";
import { newDeskModel } from "../models/desk-chair.js";
import { deskClamp,deskEase,deskMix,deskTurnDelta } from "../motion/math.js";

// The chair interaction owns its pose and angular momentum. The player
// supplies facing, seat, latest pointer target and movement callbacks.
export function createDeskInteraction({stage,lookup,cursor,stageRect,animate,enabled,
 getSeat,getHeading,setFacing,hide,getExitTarget,setExitTarget,setExitFrame,
 placePlayer,setLast,requestFrame,resetWheel}) {
 const $=lookup,W=SCENE_WIDTH,H=SCENE_HEIGHT;
// One permanently mounted chair, with the same upholstery at home and at
// every point of the swivel. Keep the original image as its material atlas.
const deskModelChair=$('layered-desk-chair');
const deskCircle=2*Math.PI;
let deskSwivel=0,deskModel=null,deskAngle=0,deskAngularSpeed=0,deskRider=null;
function ensureDeskModel(){
 if(deskModel||!deskModelChair?.naturalWidth)return deskModel;
 deskModel=newDeskModel(deskModelChair,{stage,getRider:()=>deskRider});
 deskModel.draw(0);
 deskModelChair.style.opacity='0';
 return deskModel;
}
deskModelChair?.addEventListener('load',ensureDeskModel);
if(deskModelChair?.complete)ensureDeskModel();
function deskPose(angle,speed=0,occlude=false){
 deskAngle=angle;deskAngularSpeed=speed;
 if(deskRider)deskRider.occlude=occlude;
 deskModel?.draw(angle,occlude);
}
function stopDeskSwivel(){
 cancelSceneFrame(deskSwivel);deskSwivel=0;deskRider=null;
 if(deskModel){
  deskModel.canvas.classList.remove('desk-chair-swivel');
  deskPose(0);
 }
 delete cursor.dataset.deskMotion;
}
function startDeskSwivel(place,from,approach,travel,resume){
 const model=ensureDeskModel();
 if(!model||deskModelChair.hidden)return;
 const bounds=stageRect(),ox=place.x/W*bounds.width-19,oy=place.y/H*bounds.height-30;
 if(!animate()){
  cursor.style.left=ox+'px';cursor.style.top=oy+'px';
  cursor.dataset.deskMotion='settled';deskRider={occlude:true};deskPose(0,0,true);return;
 }
 const sx=from?from.left-bounds.left:ox,sy=from?from.top-bounds.top:oy-9,span=Math.hypot(ox-sx,oy-sy);
 const land=430+Math.min(140,span*.75),turn=1420,start=performance.now();
 const lift=12+Math.min(11,span*.105),absorb=132;
 const early=resume?.angle||0,earlyEnd=early>deskCircle/2?deskCircle:0;
 const earlyImpulse=Math.min(1.65,(resume?.speed||0)*land);
 const ingress=(p,from,to,velocity)=>{
  const d=to-from,m=Math.sign(d)===Math.sign(velocity)?Math.sign(d)*Math.min(Math.abs(d)*1.25,Math.abs(velocity)):0;
  return from+d*deskEase(p)+m*p*(1-p)*(1-p);
 };
 const landFacing=approach+deskTurnDelta(approach,place.dir);
 model.canvas.classList.add('desk-chair-swivel');
 deskRider={occlude:false};
 // Mutate position, facing and chair together: there is no second landing
 // animation to restart when momentum is handed to the swivel.
 function frame(now){
  if(!deskRider||getSeat()!==place)return;
  if(!animate()||deskModelChair.hidden){
   stopDeskSwivel();setFacing(place.dir);
   cursor.style.left=ox+'px';cursor.style.top=oy+'px';cursor.style.scale='';
   cursor.dataset.deskMotion='settled';deskRider={occlude:true};deskPose(0,0,true);return;
  }
  const elapsed=Math.max(0,now-start),p=deskClamp(elapsed/land),v=Math.max(0,elapsed-land),q=deskClamp(v/turn);
  const phase=q*q*(3-2*q)+.23*q*(1-q)*(1-q);
  const omega=deskCircle*(6*q*(1-q)+.23*(1-q)*(1-3*q))/turn;
  const angle=deskCircle*phase,hop=4*lift*p*(1-p);
  const compression=(4*lift/land)*v*(1-deskClamp(v/absorb))**2;
  const x=ingress(p,sx,ox,travel.x)+2.6*Math.sin(angle)+3.6*(1-Math.cos(angle));
  const y=ingress(p,sy,oy,travel.y)-hop+compression+.9*(1-Math.cos(angle));
  const priorX=deskRider.x??x,priorY=deskRider.y??y,dt=Math.max(1,now-(deskRider.time??now));
  deskRider={x,y,time:now,vx:(x-priorX)/dt,vy:(y-priorY)/dt,occlude:p>.87};
  cursor.style.left=x+'px';cursor.style.top=y+'px';
  cursor.style.scale=(1+.028*compression-.024*hop/lift)+' '+(1-.034*compression+.041*hop/lift);
  cursor.dataset.deskMotion=p<.83?'approach':p<1||v<absorb?'contact':q<1?'swivel':'settled';
  cursor.dataset.drive=p<.83?'flight':'rest';
  if(p<.83)cursor.dataset.flight='hover';
  setFacing(deskMix(approach,landFacing,deskEase(p))+angle);
  if(p<1&&early){
   const coast=deskMix(early,earlyEnd,deskEase(p))+earlyImpulse*p*(1-p)**2;
   deskPose(coast,0,p>.87);
  }else if(p>.87)deskPose(q<1?angle:0,q<1?omega:0,true);
  if(q<1)deskSwivel=requestSceneFrame(frame);
  else{
   deskSwivel=0;model.canvas.classList.remove('desk-chair-swivel');
   setFacing(place.dir);cursor.style.scale='';
  }
 }
 frame(start);
}
function leaveDesk(e,rect){
 const bounds=cursor.getBoundingClientRect(),sx=parseFloat(cursor.style.left),sy=parseFloat(cursor.style.top);
 const startX=Number.isFinite(sx)&&!cursor.style.left.includes('calc')?sx:bounds.left-rect.left;
 const startY=Number.isFinite(sy)&&!cursor.style.top.includes('calc')?sy:bounds.top-rect.top;
 const [scaleX=1,scaleY=1]=cursor.style.scale.split(' ').map(Number).filter(Boolean);
 const face=getHeading(),a=deskAngle,w=Math.max(0,deskAngularSpeed),prior=deskRider;
 const exitAngle=a<.46&&w<.003?0:deskCircle;
 const distance=exitAngle-a;
 const settle=Math.min(900,Math.max(340,Math.abs(distance)/Math.max(.003,w)*1.1));
 const angularIn=distance>0?Math.min(distance*2.8,w*settle):0;
 hide(true);setExitTarget({cx:e.clientX,cy:e.clientY});
 cursor.hidden=false;stage.classList.add('player-active');
 cursor.dataset.seat='seated';cursor.dataset.deskMotion='push';
 cursor.dataset.drive='rest';
 deskRider={occlude:true};
 const start=performance.now(),duration=650;
 const initialDX=e.clientX-rect.left-startX-15,sign=Math.sign(initialDX)||1;
 const driftX=Math.max(-5,Math.min(5,(prior?.vx||0)*78));
 const driftY=Math.max(-4,Math.min(4,(prior?.vy||0)*68));
 function tick(now){
  if(!getExitTarget()||!enabled()){hide();return}
  const r=stageRect(),{cx,cy}=getExitTarget(),elapsed=Math.max(0,now-start);
  const p=animate()?deskClamp(elapsed/duration):1,s=animate()?deskClamp(elapsed/settle):1;
  const q=deskEase(p),hold=1-p,push=4*p*hold;
  const targetFacing=Math.atan2(cy-r.top-startY-14,cx-r.left-startX-15);
  const heading=face+deskTurnDelta(face,targetFacing)*deskEase(deskClamp((p-.10)/.70));
  setFacing(heading);
  const tx=cx-r.left-15-19*Math.cos(heading),ty=cy-r.top-14-19*Math.sin(heading);
  const x=deskMix(startX,tx,q)+driftX*p*hold**2+sign*8*push*hold;
  const lift=Math.sin(Math.PI*p)*10;
  const y=deskMix(startY,ty,q)+driftY*p*hold**2+(17*hold-3)*push-lift;
  if(p>=.22){delete cursor.dataset.seat;cursor.dataset.deskMotion='depart'}
  {
   const pos=placePlayer(x+15+19*Math.cos(heading),y+14+19*Math.sin(heading),r);
   if(p<.22)cursor.dataset.drive='rest';
   else if(p<.75){cursor.dataset.drive='flight';cursor.dataset.flight='hover'}
   cursor.style.scale=(deskMix(scaleX,1,q)+.052*push*hold)+' '+(deskMix(scaleY,1,q)-.065*push*hold);
   setLast({...pos,cx,cy,t:now});requestFrame();
  }
  deskPose(s<1?deskMix(a,exitAngle,deskEase(s))+angularIn*s*(1-s)**2:0,0,p<.24);
  if(p<1)setExitFrame(requestSceneFrame(tick));
  else{
   setExitFrame(0);setExitTarget(null);cursor.style.scale='';delete cursor.dataset.deskMotion;resetWheel();
   function rollOut(time){
    if(!animate()||!deskRider){stopDeskSwivel();return}
    const f=deskClamp((time-start)/settle);
    deskPose(f<1?deskMix(a,exitAngle,deskEase(f))+angularIn*f*(1-f)**2:0);
    if(f<1)deskSwivel=requestSceneFrame(rollOut);else stopDeskSwivel();
   }
   if(s<1)deskSwivel=requestSceneFrame(rollOut);else stopDeskSwivel();
  }
 }
 tick(start);
}
 return {
  startDeskSwivel,leaveDesk,stopDeskSwivel,
  get active(){return !!(deskRider||deskSwivel)},
  resumeState:()=>deskAngle!==0?{angle:deskAngle,speed:deskAngularSpeed}:null,
  suspend:()=>{
   cancelSceneFrame(deskSwivel);deskSwivel=0;
   deskModel?.canvas.classList.remove('desk-chair-swivel');
  }
 };
}
