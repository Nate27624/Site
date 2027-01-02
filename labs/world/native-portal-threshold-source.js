// Private literal original portal threshold callback from 465a3e04.
// Historical raw source oracle 84118/c2d1b5; no current runtime admission.
const {sin,cos,PI,abs,min,max}=Math,TAU=2*PI;
const clamp=x=>max(0,min(1,x)),ease=x=>(1-cos(PI*clamp(x)))/2;
export const THRESHOLD_BOX=Object.freeze([365,151,184,225]);
const line=(g,color,width,...coords)=>{g.strokeStyle=color;g.lineWidth=width;g.beginPath();for(let i=0;i<coords.length;i+=2)g.lineTo(coords[i],coords[i+1]);g.stroke();};
const dot=(g,x,y,r,color)=>{g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();};
const ramp=(g,x,y,u,v,...colors)=>{const a=g.createLinearGradient(x,y,u,v);colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a;};
const halo=(g,x,y,r,color,strength)=>{const grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,color);grad.addColorStop(1,color+'00');g.save();g.globalAlpha*=strength;g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);g.restore();};
const contact=(g,x,y,w,h)=>{g.save();g.translate(x,y);g.scale(w,h);const shade=g.createRadialGradient(0,0,0,0,0,1);shade.addColorStop(0,'#23132fcc');shade.addColorStop(.68,'#31142e66');shade.addColorStop(1,'#31142e00');g.fillStyle=shade;g.fillRect(-1,-1,2,2);g.restore();};
const star=(g,x,y,r,c)=>{g.save();g.translate(x,y);g.fillStyle=c;g.beginPath();for(let j=0;j<8;j++){const d=j%2?r*.23:r;g.lineTo(d*cos(j*PI/4),d*sin(j*PI/4)*1.38)}g.fill();g.restore();};
export const thresholdPulse=age=>age>=0&&age<2.4?sin(PI*age/2.4)**2:0;
// Exact outer threshold artwork and reflection. Original native sprite is
// 184x225 logical source pixels; frame pulse zero is immutable and cacheable.
export function drawNativePortalThreshold(g,age=100){
 const pulse=thresholdPulse(age);
 g.save();g.lineJoin='round';g.lineCap='round';g.translate(-365,-151);
 halo(g,387,222,22,'#ff9839',.21);halo(g,453,181,24,'#ffb749',.18);
 halo(g,405.7,278.5,9,'#94caff',.24+.55*pulse);
 star(g,405.7,278.5,1.7+1.5*pulse,'#edffff');
 g.save();g.translate(454,327);g.transform(1,-16/71,1,.28,0,0);
 contact(g,6,4,46,10);g.beginPath();g.rect(-37,0,74,57);g.clip();
 g.fillStyle=ramp(g,0,0,0,56,'#57418094','#a272ea60','#d394fc25','#9966ff00');g.fillRect(-37,0,74,57);
 g.globalCompositeOperation='lighter';halo(g,0,5,39,'#644dad',.37+.36*pulse);halo(g,-6,12,19,'#498aff',.18+.25*pulse);g.restore();
 g.save();g.translate(419,334);g.transform(1,-16/71,0,1,0,0);contact(g,46,11,45,5);
 function stone(d,fill,edge='#482335',width=.9){const p=new Path2D(d);g.fillStyle=fill;g.fill(p);if(edge){g.strokeStyle=edge;g.lineWidth=width;g.stroke(p)}}
 stone('M0 0L10 5.4H81V10L10 10 0 5Z',ramp(g,0,1,0,10,'#43233d','#845468','#60384a'));
 stone('M0 0L10 5.4V10L0 5Z','#502a40');
 const w=71/4;
 for(let j=0;j<4;j++){
  g.save();g.translate(j*w,0);
  stone('M0 0H17.75L27.75 5.4H10Z',ramp(g,0,0,0,5.5,'#7354a7','#bb9ee4','#ead5ef','#b89391'));
  line(g,'#ffe1b7',.8,10.5,5.6,26.6,5.6);
  line(g,'#452138',.9,10,6,10,9.6);
  line(g,'#ffc77e61',.65,11,6.4,11,8.7);g.restore();
 }
 line(g,'#dcb4ff',1.1,.5,.1,70,.1);g.restore();
 halo(g,435,329,23,'#8647ee',.26+.18*pulse);halo(g,477,319,20,'#926bff',.22+.18*pulse);
 g.restore();
}

// Source model only: original portal-enter event starts threshold room time;
// the full passage has a separate original wall-clock owner.
export function createPortalThresholdSource(){
 let at=-1e10,last=-1,serial=0,pose=null;
 function activate(t,reduced){if(reduced)return false;if(!Number.isFinite(t)||t<last)throw Error("Original threshold room clock reversed");at=t;return true;}
 function capture(t,reduced){if(!Number.isFinite(t)||t<last)throw Error("Original threshold room clock reversed");last=t;if(reduced)at=-1e10;const age=t-at,pulse=reduced?0:thresholdPulse(age);if(!pose||pose.pulse!==pulse)pose=Object.freeze({age:reduced?100:age,pulse,paintSerial:++serial});return pose;}
 return Object.freeze({activate,capture,snapshot:()=>Object.freeze({pose,serial,actualRuntimeQualified:false})});
}
