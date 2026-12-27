// Original authored orrery before retained decomposition. Test reference only.
export function paintOriginalOrrery(g,accents,t,sweepInput,gold='#ffe58a'){
const {sin,cos,PI}=Math,tau=2*PI;
const orrerySweep=()=>sweepInput;
function halo(x,y,r,color,a=1){const grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,color);grad.addColorStop(1,color+'00');g.save();g.globalAlpha*=a;g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);g.restore();}
function star(x,y,r,c){g.save();g.translate(x,y);g.fillStyle=c;g.beginPath();for(let j=0;j<8;j++){const d=j%2?r*.23:r;g.lineTo(d*cos(j*PI/4),d*sin(j*PI/4)*1.38);}g.fill();g.restore();}
function gleam(x,y,r,t){halo(x,y,r,'#ffb535',.28+.025*sin(t));halo(x,y,r*.37,'#fffacb',.23);}

 if(!accents.naturalWidth)return;
 g.translate(113,0);g.scale(.805,.805);
 function sample(d){
  g.save();g.clip(new Path2D(d),'evenodd');g.drawImage(accents,878,0,88,257,-44,0,88,257);g.restore();
 }
 sample('M-6 0H6V44C23 48 26 78 7 85L6 166H-6V85C-26 78 -23 48 -6 44Z M-5 53Q-20 65 -5 78Z M5 53Q20 65 5 78Z');
 halo(0,66,34,'#ff7623',.36);
 const sweep=orrerySweep(t);
 function orbit(i,front){
  const tilt=i ? .105 : -.235,r=i?117:111,b=i?42:35;
  g.save();g.translate(0,174);g.rotate(tilt);
  g.beginPath();g.ellipse(0,0,r,b,0,front?0:PI,front?PI:tau);
  for(const [w,c] of [[5,'#ff601e36'],[2.6,'#dd6416'],[1.3,'#ffe46e']]){
   g.lineWidth=w;g.strokeStyle=c;g.stroke();
  }
  const angle=(i?.86:5.52)+t*.085*(i?1.45:1)+sweep;
  if((sin(angle)>=0)===front){
   g.translate(r*cos(angle),b*sin(angle));g.rotate(-tilt);
   const radius=i?14.6:16.6;
   halo(0,0,30,i?'#ff901f':'#bd79ff',.48);
   g.beginPath();g.arc(0,0,radius,0,tau);g.clip();
   g.drawImage(accents,(i?993:992)-18,(i?214:152)-18,36,36,-18,-18,36,36);
  }
  g.restore();
 }
 orbit(0,false);orbit(1,false);
 halo(0,189,90,'#ff7729',.62);
 sample('M-6 155H6Q24 159 33 181Q47 187 33 194Q30 215 6 223L5 255H-5L-6 223Q-30 216 -33 194Q-48 187 -33 181Q-29 163 -6 155Z');
 gleam(0,187,42,t);
 orbit(1,true);orbit(0,true);
 for(let i=0;i<11;i++)star(108*cos(i*5.9+t*.08),174+48*sin(i*2.2+t*.09),1.15+.65*sin(t+i),gold);

}
