import {requestSceneFrame} from '../../engine/animation/frame-dispatcher.js';
// Shared sofa, beanbag, stool and greenhouse departure animation. The
// player controller supplies its live target, facing and placement callbacks;
// this module owns only the continuous pose trajectory and departure timing.
export function createCushionExit({stage,cursor,stageRect,enabled,animate,hide,placePlayer,requestFrame,resetWheel,
 getSeat,getHeading,getExitTarget,setExitTarget,setExitFrame,setLast}){
function leaveCushion(e,rect){
 const b=cursor.getBoundingClientRect(),startX=b.left-rect.left,startY=b.top-rect.top;
 const seat=getSeat();
 const loungeBag=seat?.beanbag===true;
 const lowSeat=loungeBag||seat?.kitchenStool!=null;
 const greenhouse=seat?.greenhouse===true;
 const face=getHeading();
 hide();setExitTarget({cx:e.clientX,cy:e.clientY});
 cursor.hidden=false;if(!stage.classList.contains('player-active'))stage.classList.add('player-active');
 cursor.dataset.animate='true';cursor.dataset.drive='rest';
 if(greenhouse){cursor.dataset.seat='seated';cursor.dataset.greenhouseExit='seat';}
 if(loungeBag)cursor.dataset.beanbagPushoff='';
 cursor.style.left=startX+'px';cursor.style.top=startY+'px';
 const start=performance.now(),duration=greenhouse?660:lowSeat?480:520;
 const smooth=t=>t*t*(3-2*t);
 function tick(now){
  const target=getExitTarget();
  if(!target||!enabled()){hide();return}
  const r=stageRect(),{cx,cy}=target,heading=getHeading();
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
   setLast({...pos,cx,cy,t:now});requestFrame();
   if(t<1)setExitFrame(requestSceneFrame(tick));
   else{setExitFrame(0);setExitTarget(null);cursor.style.scale='';delete cursor.dataset.greenhouseExit;resetWheel()}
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
  setLast({...pos,cx,cy,t:now});requestFrame();
  if(t<1)setExitFrame(requestSceneFrame(tick));
  else{setExitFrame(0);setExitTarget(null);cursor.style.scale='';resetWheel()}
 }
 setExitFrame(requestSceneFrame(tick));
}
 return {leaveCushion};
}
