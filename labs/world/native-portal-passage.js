// Literal authored native portal threshold and passage callback from
// 465a3e04. Source-only benchmark design, not imported by the live site.
const {sin,cos,PI,abs,min,max}=Math,TAU=2*PI;
const clamp=x=>max(0,min(1,x)),ease=x=>(1-cos(PI*clamp(x)))/2;
export const THRESHOLD_BOX=Object.freeze([365,151,184,225]);
export const PASSAGE_DURATION=3.4;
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
 g.save();g.translate(-365,-151);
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
// Exact original night(g,t) callback. Preserve every star, mountain, and
// water line in the first full-fidelity baseline. No quality degradation.
export function drawNativeNight(g,t){
 const sky=g.createLinearGradient(0,-120,0,120);
 ['#100937','#32207b','#9880ff','#ffc0ca','#53399c','#15113e'].forEach((c,i)=>sky.addColorStop([0,.32,.51,.59,.62,1][i],c));
 g.fillStyle=sky;g.fillRect(-230,-135,460,270);
 for(let i=0;i<240;i++){const x=(i*137.33)%446-223,y=-118+(i*43.737)%132;g.globalAlpha=.65+.29*sin(i+t*1.2);dot(g,x,y,i%9?.45:1,'#d6ffff');}
 g.globalAlpha=1;halo(g,2,-12,37,'#95eeff',.92);dot(g,2,-12,10,'#eeffff');
 for(let j=0;j<3;j++){
  g.beginPath();g.moveTo(-230,24);
  for(let x=-230;x<=230;x+=2){const h=12+5*j+sin(x*.12+j)*4+sin(x*.37)*1.3-min(19,abs(x)*.55);g.lineTo(x,h);}
  g.lineTo(230,25);g.fillStyle=['#7152b4','#462d91','#201257'][j];g.fill();
 }
 for(let i=0;i<40;i++){const y=26+i*2.4,x=sin(i*78+t)*(.08*y);line(g,i%3?'#b390ff88':'#ffe7edcc',1.1,x-y*.13,y,x+y*.13,y);}
}
export function passagePose(age,center){
 if(age<0||age>=PASSAGE_DURATION)return null;
 const f=ease((age-.45)/1.1)*ease((3.4-age)/.94);if(f<=0)return null;
 const [cx,cy]=center;
 return {age,f,x:cx+(672-cx)*f,y:cy+(378-cy)*f,scale:1+2.2*f,rx:26+230*f,ry:60+185*f};
}
export function passageBounds(p){
 if(!p)return null;
 const rx=p.rx*p.scale+2,ry=p.ry*p.scale+2;
 const l=max(0,p.x-rx),t=max(0,p.y-ry),r=min(1344,p.x+rx),b=min(756,p.y+ry);
 return r>l&&b>t?[l,t,r-l,b-t]:null;
}
export function unionPassageDamage(old,next){const a=passageBounds(old),b=passageBounds(next);if(!a)return b;if(!b)return a;const l=min(a[0],b[0]),t=min(a[1],b[1]),r=max(a[0]+a[2],b[0]+b[2]),d=max(a[1]+a[3],b[1]+b[3]);return [l,t,r-l,d-t];}
export function drawNativePassage(g,pose,wallSeconds){
 if(!pose)return;
 const {x,y,scale,rx,ry,age}=pose;
 g.save();g.beginPath();g.rect(0,0,1344,756);g.clip();
 g.translate(x,y);g.scale(scale,scale);g.beginPath();g.ellipse(0,0,rx,ry,0,0,TAU);g.clip();
 drawNativeNight(g,wallSeconds);g.globalCompositeOperation='lighter';
 for(let i=0;i<140;i++){const b=i*2.4+age*.22,r=16+250*((i*.618+age*.5)%1)**2;line(g,'#81eaff99',.6,r*cos(b),r*sin(b),r*1.07*cos(b),r*1.07*sin(b));}
 g.restore();
}
// WAAPI ease-in-out=(.42,0,.58,1). Verify actual native computed matrix
// at authoring time before using this equivalent in a restored avatar draw.
export function nativeFlightEase(progress){
 const p=clamp(progress);let lo=0,hi=1;
 for(let i=0;i<28;i++){const u=(lo+hi)/2,v=1-u,x=3*v*v*u*.42+3*v*u*u*.58+u*u*u;if(x<p)lo=u;else hi=u;}
 const u=(lo+hi)/2,v=1-u;return 3*v*u*u+u**3;
}
export function nativeFlightPose(age,delta){
 if(age<=0||age>=PASSAGE_DURATION)return {translate:[0,0],scale:1,opacity:1};
 const p=nativeFlightEase(age/PASSAGE_DURATION);
 const fade=p<.24?1-p/.24:p<=.83?0:(p-.83)/.17;
 // WAAPI omitted translate at .83; its property interpolation spans .24→1.
 const travel=p<.24?p/.24:(1-p)/.76;
 return {translate:[delta[0]*travel,delta[1]*travel],scale:.06+.94*fade,opacity:fade};
}
// Native enter() does not start a second passage; repeated clicks still
// reset opening pull and threshold pulse. Caller supplies exact wall/room
// clocks, no independent RAF or hidden activity.
export function createPassageClock(center){
 let passageAt=-Infinity,openingAt=-Infinity,thresholdAt=-Infinity,delta=[0,0],prior=null;
 return {enter(wall,room,flightDelta,still){
  if(still)return false;
  openingAt=wall;thresholdAt=room;
  if(wall-passageAt>=PASSAGE_DURATION){passageAt=wall;delta=flightDelta.slice();}
  return true;
 },update(wall,room,still){
  if(still){passageAt=-Infinity;openingAt=-Infinity;thresholdAt=-Infinity;}
  const age=wall-passageAt,next=still?null:passagePose(age,center),damage=unionPassageDamage(prior,next);prior=next;
  return {openingAge:wall-openingAt,thresholdAge:room-thresholdAt,passage:next,damage,flight:still?nativeFlightPose(0,delta):nativeFlightPose(age,delta),active:!still&&age>=0&&age<PASSAGE_DURATION};
 }};
}
