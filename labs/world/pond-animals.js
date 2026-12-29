// Room clock owns all animation; no per-actor requestAnimationFrame.
// Frog locks on the first click and remains underwater for this visit.
export function createPondAnimals(){
 let frogJump=null,frogDone=false;
 let turtle={pose:0,target:0,velocity:0,start:0,duration:0,from:0,carry:0};
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
 function frogAt(t){
  if(frogJump===null)return {state:frogDone?"water":"perched",phase:null,active:false};
  const phase=Math.max(0,t-frogJump);
  if(phase>=1.28){frogDone=true;frogJump=null;return {state:"water",phase:null,active:false};}
  return {state:phase<.7?"jumping":"water",phase,active:true};
 }
 function jump(t,still=false){
  if(frogDone||frogJump!==null)return false;
  if(still)frogDone=true;else frogJump=t;
  return true;
 }
 function turtleAt(t){
  if(!turtle.duration)return {pose:turtle.pose,target:turtle.target,state:turtle.target?"posed":"bank",active:false};
  const p=clamp((t-turtle.start)/turtle.duration),q=1-p,distance=turtle.target-turtle.from;
  turtle.pose=clamp(turtle.from+distance*p*p*(3-2*p)+turtle.carry*p*q*q);
  turtle.velocity=(distance*6*p*q+turtle.carry*q*(1-3*p))/turtle.duration;
  if(p>=1){turtle.velocity=0;turtle.duration=0;}
  return {pose:turtle.pose,target:turtle.target,state:turtle.duration?(turtle.target?"posing":"resting"):(turtle.target?"posed":"bank"),active:!!turtle.duration};
 }
 function toggle(t,still=false){
  turtleAt(t);
  turtle.target=1-turtle.target;
  const d=turtle.target-turtle.pose;
  if(still||Math.abs(d)<.001){turtle.pose=turtle.target;turtle.duration=0;turtle.velocity=0;return;}
  turtle.from=turtle.pose;turtle.start=t;turtle.duration=Math.max(.18,.98*Math.abs(d));
  turtle.carry=clamp(turtle.velocity*turtle.duration,-.23,.23);
 }
 return {jump,toggle,update(t){return {frog:frogAt(t),turtle:turtleAt(t)};}};
}
