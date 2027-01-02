// Original 465a3e04 brass vault, exact source vector and primitive behavior.
import {paintRadialHalo} from "../../engine/render/radial-light.js";
export const STUDY_VAULT_ID="wall-vault", STUDY_VAULT_SIZE=Object.freeze([94,145]);
export function paintStudyVault(g,a){
 const {sin,cos,PI}=Math,tau=2*PI;
 function oval(x,y,w,h,fill,stroke=null,l=1){
 g.beginPath();g.ellipse(x,y,w,h,0,0,tau);
 if(fill){g.fillStyle=fill;g.fill()}
 if(stroke){g.strokeStyle=stroke;g.lineWidth=l;g.stroke()}
}
function path(color,width,...p){
 g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
 g.strokeStyle=color;g.lineWidth=width;g.stroke();
}
function ramp(x,y,u,v,...colors){
 const a=g.createLinearGradient(x,y,u,v);colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a;
}
function halo(x,y,r,color,a=1){paintRadialHalo(g,x,y,r,color,a);}
function star(x,y,r,c){
 g.save();g.translate(x,y);g.fillStyle=c;
 g.beginPath();for(let j=0;j<8;j++){const d=j%2?r*.23:r;g.lineTo(d*cos(j*PI/4),d*sin(j*PI/4)*1.38)}g.fill();g.restore();
}
// All of these sprites use contours in the original, unscaled 1670 x 941 concept.

 g.save();g.translate(43,78);g.transform(.73,-.32,0,1,0,0);
 const ink='#301a26',brass=ramp(-20,-32,16,30,'#a15029','#ffdc84','#ce702e','#743020','#f3a643');
 function plate(d,fill,stroke=ink,w=1.6){
  const p=new Path2D(d);g.fillStyle=fill;g.fill(p);g.strokeStyle=stroke;g.lineWidth=w;g.stroke(p);
 }
 const arch='M-46 48V-24A46 46 0 0 1 46 -24V48Z';
 plate(arch,'#271723');
 for(let j=0;j<9;j++){
  g.save();g.translate(0,-24);g.rotate((j-4)*PI/9);
  plate('M-8 -46L8 -46 6 -36H-6Z',ramp(0,-46,0,-36,'#efb373','#a45a41','#663331'));
  g.restore();
 }
 for(const side of [-1,1]){
  g.save();g.scale(side,1);
  for(let j=0;j<4;j++){
   g.save();g.translate(36,-24+j*18);
   plate('M0 0H10V18H0Z',ramp(0,0,10,16,'#c97f51','#794033','#593036'));
   path('#e2a263',.9,1,1,9,1);g.restore();
  }
  g.restore();
 }
 plate('M-35 43V-24A35 35 0 0 1 35 -24V43Z',ramp(-35,-28,35,28,'#48252b','#865043','#482533','#2c1b28'),'#b96a3a');
 for(let x=-24;x<=24;x+=12)path('#321b25',1,x,-30,x,42);
 plate('M-47 43H46L51 48V53H-42L-47 49Z','#63332c');
 path('#ffbe65',2,-44,44,45,44,49,48,-41,48);
 for(const y of [-16,23]){
  plate('M-38 '+y+'h16v8h-16Z',brass);
  path('#281924',8,-35,y-2,-35,y+10);path('#bd6732',5,-35,y-2,-35,y+10);path('#ffd188',1.4,-36,y-2,-36,y+9);
 }
 g.translate(2,5);
 oval(0,2,33,33,'#231526');
 oval(0,0,32,32,brass,ink,2);
 oval(0,0,26,26,ramp(0,-27,0,26,'#291826','#733528','#321c28'),'#51221d',2);
 for(let i=0;i<12;i++){
  const x=29*cos(i*PI/6),y=29*sin(i*PI/6);
  oval(x,y,1.6,1.6,'#663022',ink,.6);oval(x-.4,y-.5,.9,.8,'#ffdb86');
 }
 const turn=Math.min(1,a/1.45),glint=sin(PI*turn);
 g.save();g.rotate(tau*turn*turn*(3-2*turn));
 for(let i=0;i<8;i++){
  g.rotate(PI/4);path('#2c1521',6,0,0,0,-20);path('#d47731',3.6,0,0,0,-20);path('#ffdc87',1,-1,-5,-1,-19);
 }
 g.restore();
 oval(0,0,20,20,null,ink,7);oval(0,0,20,20,null,brass,4.5);
 oval(0,0,9,9,brass,ink,1.8);oval(0,0,5,5,'#743022','#ffe094',1);
 star(0,0,3.5,'#ffdf8c');halo(0,0,22,'#ffa126',.18+.43*glint);
 if(glint>0)star(20*cos(turn*tau),20*sin(turn*tau),4*glint,'#fff5b7');
 g.restore();

}
