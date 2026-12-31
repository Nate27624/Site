// Authored koi poses and drawing, independent of feeding state or renderer.
const {sin,cos,PI}=Math;
export function pondRoute(t,i){
 const phase=t*(i?.217:.188)+i*1.4+.55;
 const rx=i?50:64,ry=i?10:9;
 const x=(i?408:271)+rx*cos(phase),y=(i?726:703)+ry*sin(phase)+.053*rx*cos(phase);
 const dx=-rx*sin(phase),dy=ry*cos(phase)+.053*dx;
 return {x,y,angle:Math.atan2(dy/.56,dx)};
}
export function easedKoiTail(previous,mode,step){
 const target=mode==='linger'?1.55:4.1;
 return (previous??4.1)+(target-(previous??4.1))*(1-Math.exp(-5.6*step));
}
export function koiPose(t,i,{x,y,angle,bite=-99},tailAmplitude=4.1){
 return {time:t,index:i,x,y,angle,chew:Math.max(0,1-(t-bite)*4.8),tailAmplitude};
}
// Paint a completed simulation pose. No mutation of the food, route,
// or tail clock occurs here; native redraw/fallback can safely reuse it.
export function paintKoi(g,fish,{time:t,index:i,x,y,angle,chew,tailAmplitude}){
 g.save();g.translate(x,y);g.scale(1,.56);g.rotate(angle+PI+.30);
 const s=i?.60:.64;g.scale(s*(1+.04*chew),s*1.48*(1-.06*chew));
 g.shadowColor='#042e52a0';g.shadowOffsetY=3;g.shadowBlur=3;
 const segments=i===1?15:14;
 for(let j=0;j<segments;j++){
  const q=j/(segments-1),tail=q*q*tailAmplitude*sin(t*4.5+.25*sin(t*.9+i)-4*q+i);
  g.drawImage(fish,j*6,0,6,47,j*6-41,tail-23,6.55,47);
 }
 g.restore();
}
