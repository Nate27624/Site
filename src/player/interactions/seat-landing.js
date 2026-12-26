// Presentation-only landing envelopes. Pose selection and cancellation
// remain owned by the player composition root.
export function createSeatLanding({cursor,animate,pressCushion,compressBeanbag}){
function landOnSofa(seat,from,angle,prev){
 const bounds=cursor.getBoundingClientRect();
 const dx=from?from.left+from.width/2-bounds.left-bounds.width/2:0;
 const dy=from?from.top+from.height/2-bounds.top-bounds.height/2:-12;
 const span=Math.hypot(dx,dy);
 const duration=animate()?Math.round(640+Math.min(220,span*1.05)):0;
 cursor.style.setProperty('--sit-time',duration+'ms');
 pressCushion(seat,duration);
 if(!duration)return 0;
 const lift=prev?Math.min(28,8+span*.14):Math.min(22,11+span*.09);
 const sign=dx>0?-1:1;
 // Use the displayed position on each click, even halfway through a hop.
 // Arrive at 69% of the motion, in sync with the cushion compression.
 const frame=(offset,x,y,turn,sx,sy,easing='ease-in-out')=>({
  offset,translate:x+'px '+y+'px',rotate:turn+'deg',scale:sx+' '+sy,easing
 });
 const timing={duration};
 cursor.animate([
  frame(0,dx,dy,0,1,1,'cubic-bezier(.3,0,.36,1)'),
  frame(.30,dx*.65,dy*.65-lift*.8,sign*4,.98,1.035,'ease-in-out'),
  frame(.46,dx*.32,dy*.32-lift,sign*3,.98,1.035,'cubic-bezier(.42,0,.8,.7)'),
  frame(.69,0,2.1,-sign*2,1.075,.925,'ease-out'),
  frame(.84,0,-1,sign*1.5,.984,1.02),
  frame(1,0,0,0,1,1)
 ],timing);
 const arrow=cursor.querySelector('.pointer-arrow');
 const delta=Math.atan2(Math.sin(angle-seat.dir),Math.cos(angle-seat.dir));
 arrow.animate([{transform:'rotate('+(seat.dir+Math.PI/2+delta)+'rad)'},{transform:'rotate('+(seat.dir+Math.PI/2)+'rad)'}],
  {duration:duration*.72,easing:'cubic-bezier(.21,.59,.29,1)'});
 return duration;
}
function landOnBeanbag(from){
 if(!animate())return;
 const box=cursor.getBoundingClientRect();
 const dx=from?from.left-box.left:0,dy=from?from.top-box.top:-5;
 const span=Math.hypot(dx,dy);
 const duration=360+Math.min(155,span*.63),land=duration*.73;
 const lift=Math.min(16,9+span*.043);
 cursor.animate([
  {translate:dx+'px '+dy+'px',easing:'cubic-bezier(.25,.02,.40,1)'},
  {translate:dx*.44+'px '+(dy*.44-lift)+'px',scale:'.99 1.035',offset:.38,easing:'ease-in'},
  {translate:'0px 2.9px',scale:'1.06 .94',offset:.73,easing:'ease-out'},
  {translate:'0px 1.6px',scale:'1 1',offset:1}
 ],{duration,fill:'forwards'});
 compressBeanbag(land);
}
function landOnStool(seat,from){
  if(animate()){
   const box=cursor.getBoundingClientRect(),dx=from?from.left-box.left:0,dy=from?from.top-box.top:-8;
   cursor.animate([
    {translate:dx+'px '+dy+'px',easing:'cubic-bezier(.24,.2,.44,1)'},
    {translate:dx*.29+'px '+(dy*.29-12)+'px',offset:.43,easing:'cubic-bezier(.5,0,.9,.8)'},
    {translate:'0 2px',scale:'1.05 .94',offset:.78,easing:'ease-out'},
    {translate:'0 0',scale:'1 1'}
   ],{duration:440});
   seat.settle();
  }
}
 return {landOnSofa,landOnBeanbag,landOnStool};
}
