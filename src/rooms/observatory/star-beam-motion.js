// Literal original 465a3e04 starlight beam painter and drawing primitives.
import {paintRadialHalo} from "../../engine/render/radial-light.js";
export const STAR_BEAM_BOX=Object.freeze([712,192,84,137]);
export function paintStarBeam(g,t,a){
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

 const flare=Math.exp(-a*2);
 g.translate(42,110);
 // A warm contact at the brass tip ionizes into the blue column. Both
 // the outer sheath and narrow core soften into the coupler at the top.
 const emission=new Path2D('M0 -102C4 -96 3 -89 5 -83L11 0H-11L-5 -83C-3 -89 -4 -96 0 -102Z');
 const glow=ramp(-11,0,11,0,'#1264ff00','#218fff58','#7ce9ffc0','#218fff58','#1264ff00');
 g.save();g.clip(emission);g.fillStyle=glow;g.fillRect(-11,-103,22,103);g.restore();
 const conductor=ramp(0,-102,0,-77,'#ffc98100','#ffdb98','#8eefff','#f4ffff');
 const connection=new Path2D('M0 -101V0');
 g.strokeStyle=conductor;g.lineWidth=1.55+flare*.9;g.stroke(connection);
 halo(0,-97,8,'#ffb64a',.26);
 halo(0,-93,9,'#59ceff',.19);
 for(let i=0;i<26;i++){
  const f=(i*.618+t*.15+flare*.1)%1;
  g.globalAlpha=sin(PI*f)*.85;
  const x=sin(i*44+t*.48)*(3+(1-f)*16);
  star(x,-94*f,.6+(i%5)*.22,'#aafaff');
 }
 g.globalAlpha=1;halo(0,0,27,'#1eeaff',.56+.32*flare);
 oval(0,0,8,2.6,'#e2ffff');

}
