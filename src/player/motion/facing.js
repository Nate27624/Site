// Screen-space travel filtering and angular interpolation. No DOM or clock
// ownership: the player passes its current state and actual elapsed time.
export function filterTravel(x,y,dx,dy){
 const distance=Math.hypot(dx,dy);
 if(!distance)return null;
 const decay=Math.exp(-distance/3.5);
 x=x*decay+dx/distance*(1-decay);
 y=y*decay+dy/distance*(1-decay);
 return {x,y,target:Math.hypot(x,y)<.14?null:Math.atan2(y,x)};
}
export function stepFacing(heading,target,elapsed,animated){
 const dt=Math.max(0,Math.min(50,elapsed));
 const delta=Math.atan2(Math.sin(target-heading),Math.cos(target-heading));
 const step=animated?delta*(1-Math.exp(-dt/45)):delta;
 return Math.abs(delta-step)<.003?{heading:target,done:true}:{heading:heading+step,done:false};
}
