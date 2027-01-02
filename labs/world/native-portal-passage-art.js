// Literal original 465a3e04 passage artwork, prior native raw oracle passed
// every tested source phase (22/22). Browser reference only for qualification.
import {paintRadialHalo as halo} from "../../src/engine/render/radial-light.js";
const {sin,cos,PI,abs,min,max}=Math,TAU=2*PI;
const clamp=x=>max(0,min(1,x)),ease=x=>(1-cos(PI*clamp(x)))/2;
export const PASSAGE_DURATION=3.4;
const line=(g,color,width,...coords)=>{g.strokeStyle=color;g.lineWidth=width;g.beginPath();for(let i=0;i<coords.length;i+=2)g.lineTo(coords[i],coords[i+1]);g.stroke();};
const dot=(g,x,y,r,color)=>{g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();};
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
