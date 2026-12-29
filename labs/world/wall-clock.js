// Original authored clock projection and colors from kitchen-legacy-motion.
// Paint the face only when preparing a static image; hands use the wall clock
// and one shared world render cadence. No timers or independent canvas.
const tau=2*Math.PI;
function line(g,color,width,x,y,a,b){g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke();}
function dot(g,x,y,r,color){g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,tau);g.fill();}
function projection(g){g.translate(17,23);g.transform(.68,-.17,0,1,0,0);}
export function clockHands(now){
 const sec=now.getSeconds()+now.getMilliseconds()/1000,min=now.getMinutes()+sec/60,hr=now.getHours()+min/60;
 return [hr/12,min/60,sec/60];
}
export function paintClockFace(g){
 g.save();projection(g);dot(g,0,0,18,'#ffdfa1');
 for(let i=0;i<12;i++){line(g,'#703626',i%3?1.3:2.4,0,-17,0,i%3?-15:-13);g.rotate(tau/12);}
 g.restore();
}
export function paintClockHands(g,now){
 g.save();projection(g);g.lineCap='round';
 const hands=[[9,3.1,'#39192c'],[14,2.2,'#321b34'],[16,1.4,'#e02f26']];
 for(const [i,f] of clockHands(now).entries()){const [len,width,color]=hands[i];g.save();g.rotate(f*tau);line(g,color,width,0,3,0,-len);g.restore();}
 dot(g,0,0,2.1,'#832833');g.restore();
}
export function paintClock(g,now){paintClockFace(g);paintClockHands(g,now);}
