// Same native landing, momentum-preserving swivel and departure, in world
// coordinates and seconds. The chair angle and avatar share one state clock.
import {deskClamp as clamp,deskEase as ease,deskMix as mix,deskTurnDelta as turnDelta} from '../../src/player/motion/math.js';
const TAU=2*Math.PI,seat=[987,429],dir=-2;
const ingress=(p,a,b,v)=>{const d=b-a,m=Math.sign(d)===Math.sign(v)?Math.sign(d)*Math.min(Math.abs(d)*1.25,Math.abs(v)):0;return a+d*ease(p)+m*p*(1-p)*(1-p);};
export function createDeskMotion(){
 let action=null,pose=null,angle=0,omega=0,coast=null;
 const settle=(t,from,speed)=>{
  const end=from<.46&&speed<.003?0:TAU,distance=end-from,duration=Math.min(900,Math.max(340,Math.abs(distance)/Math.max(.003,speed)*1.1));
  return {start:t,from,end,duration,impulse:distance>0?Math.min(distance*2.8,speed*duration):0};
 };
 function update(t){
  if(coast){const s=clamp((t-coast.start)*1000/coast.duration);
   angle=s<1?mix(coast.from,coast.end,ease(s))+coast.impulse*s*(1-s)**2:0;
   omega=0;if(s===1)coast=null;}
  if(!action)return pose;
  const a=action,ms=Math.max(0,(t-a.start)*1000);
  if(a.kind==='landing'){
   if(a.still){pose={kind:'settled',point:seat.slice(),heading:dir,scale:[1,1],seated:true,occlude:true};angle=omega=0;action.kind='settled';return pose;}
   const p=clamp(ms/a.land),v=Math.max(0,ms-a.land),q=clamp(v/1420),phase=q*q*(3-2*q)+.23*q*(1-q)*(1-q);
   const spin=TAU*phase,hop=4*a.lift*p*(1-p),compression=(4*a.lift/a.land)*v*(1-clamp(v/132))**2;
   const x=ingress(p,a.from[0],seat[0],a.travel[0])+2.6*Math.sin(spin)+3.6*(1-Math.cos(spin));
   const y=ingress(p,a.from[1],seat[1],a.travel[1])-hop+compression+.9*(1-Math.cos(spin));
   const heading=a.heading+turnDelta(a.heading,dir)*ease(p)+spin;
   if(p<1&&a.early){angle=mix(a.early,a.earlyEnd,ease(p))+a.earlyImpulse*p*(1-p)**2;omega=0;}
   else if(p>.87){angle=q<1?spin:0;omega=q<1?TAU*(6*q*(1-q)+.23*(1-q)*(1-3*q))/1420:0;}
   const prev=pose,dt=Math.max(1,(t-(prev?.time??t))*1000);
   pose={kind:p<.83?'approach':p<1||v<132?'contact':q<1?'swivel':'settled',point:[x,y],heading,
    scale:[1+.028*compression-.024*hop/a.lift,1-.034*compression+.041*hop/a.lift],seated:p>=.83,occlude:p>.87,time:t,
    vx:prev?(x-prev.point[0])/dt:0,vy:prev?(y-prev.point[1])/dt:0};
   if(q===1){action.kind='settled';pose={...pose,point:seat.slice(),heading:dir,scale:[1,1],kind:'settled'};}
  }else if(a.kind==='depart'){
   const p=a.still?1:clamp(ms/650),q=ease(p),hold=1-p,push=4*p*hold;
   const targetHeading=Math.atan2(a.target[1]-a.from[1],a.target[0]-a.from[0]);
   const heading=a.heading+turnDelta(a.heading,targetHeading)*ease(clamp((p-.10)/.70));
   const x=mix(a.from[0],a.target[0],q)+a.drift[0]*p*hold**2+a.sign*8*push*hold;
   const y=mix(a.from[1],a.target[1],q)+a.drift[1]*p*hold**2+(17*hold-3)*push-Math.sin(Math.PI*p)*10;
   pose={kind:p<.22?'push':'depart',point:[x,y],heading,scale:[mix(a.scale[0],1,q)+.052*push*hold,mix(a.scale[1],1,q)-.065*push*hold],seated:p<.22,occlude:p<.24};
   if(p===1){action=null;pose=null;}
  }
  return pose;
 }
 return {
  start(point,heading,t,travel=[0,0],still=false,anchor=point){
   const old=update(t);
   if(action?.kind==='settled'||action?.kind==='landing')return false;
   const from=old?.point??point,span=Math.hypot(seat[0]-from[0],seat[1]-from[1]),land=430+Math.min(140,span*.75),early=angle;
   action={kind:'landing',start:t,from:from.slice(),heading:old?.heading??heading,travel,land,lift:12+Math.min(11,span*.105),anchor:anchor.slice(),still,
    early,earlyEnd:early>TAU/2?TAU:0,earlyImpulse:Math.min(1.65,omega*land)};
   coast=null;update(t);return true;
  },
  move(point,t,still=false){
   if(!action)return;
   if(action.kind==='depart'){action.target=point.slice();return;}
   if(Math.hypot(point[0]-action.anchor[0],point[1]-action.anchor[1])<18)return;
   const p=update(t);if(!p)return;
   coast=settle(t,angle,Math.max(0,omega));
   action={kind:'depart',start:t,from:p.point.slice(),target:point.slice(),heading:p.heading,scale:p.scale.slice(),sign:Math.sign(point[0]-p.point[0])||1,
    drift:[Math.max(-5,Math.min(5,(p.vx||0)*78)),Math.max(-4,Math.min(4,(p.vy||0)*68))],still};
   update(t);
  },
  detach(t){if(action){update(t);coast=settle(t,angle,Math.max(0,omega));action=null;pose=null;}},
  update,
  snapshot(){return {angle,omega,pose,coasting:!!coast};},
  get angle(){return angle;},get active(){return !!action||!!coast;}
 };
}
