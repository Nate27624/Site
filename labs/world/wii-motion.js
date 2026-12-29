// Authored console approach, insert and return. One scene clock owns the
// player's trajectory, CRT loading phase, and remote swing.
export const wiiTiming=Object.freeze({approach:.6,insert:1.06,boot:.88,seat:1.64,ready:2.26,compress:1.88,shot:4.4});
export const discDock=Object.freeze([268,480]);
const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const mix=(a,b,t)=>a+(b-a)*t;
const angle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
export function wiiPose(from,to,facing,seatFacing,elapsed){
 const t=wiiTiming,dock=discDock,face=Math.atan2(462-dock[1],259-dock[0]);
 if(elapsed<t.approach){
  const p=clamp(elapsed/t.approach),q=ease(p);
  return {phase:'approach',point:[mix(from[0],dock[0],q),mix(from[1],dock[1],q)-5*Math.sin(Math.PI*p)],heading:angle(facing,face,q),slide:0,show:1,pulse:0,pressure:0,seated:false};
 }
 if(elapsed<t.insert){
  const p=clamp((elapsed-t.approach)/(t.insert-t.approach)),slide=ease(p/.61);
  return {phase:'insert',point:[...dock],heading:face,slide,show:1-Math.max(0,(slide-.52)/.48),pulse:p>.56?Math.sin(Math.PI*(p-.56)/.44):0,pressure:0,seated:false};
 }
 if(elapsed<t.seat){
  const p=clamp((elapsed-t.insert)/(t.seat-t.insert)),q=ease(p);
  return {phase:'return',point:[mix(dock[0],to[0],q),mix(dock[1],to[1],q)-10*Math.sin(Math.PI*p)+1.15*Math.sin(2*Math.PI*p)],heading:angle(face,seatFacing,q),slide:1,show:0,pulse:0,pressure:0,seated:false};
 }
 return {phase:elapsed<t.ready?'boot':'bowling',point:to.slice(),heading:seatFacing,show:0,slide:1,pulse:0,pressure:.73+.27*clamp((elapsed-t.seat)/(t.compress-t.seat)),seated:true};
}
export function remoteSwing(elapsed,still){
 if(still||elapsed<0)return 0;
 const p=(elapsed%wiiTiming.shot)/wiiTiming.shot;
 const frames=[[0,0],[.05,0],[.13,-29],[.23,37],[.31,11],[.42,0],[1,0]];
 for(let i=1;i<frames.length;i++){
  const [x,a]=frames[i-1],[y,b]=frames[i];
  if(p<=y)return mix(a,b,ease((p-x)/(y-x)))*Math.PI/180;
 }
 return 0;
}
