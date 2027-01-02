// Original source grid: base is 152x120, glass 304x240 with the base's
// transform inherited verbatim (authored half-scale glass). Do not normalize.
import {paintRadialHalo} from "../../engine/render/radial-light.js";
const F=Object.freeze;
export const PROJECTOR_BASE_BOX=F([663,232,152,120]),PROJECTOR_GLASS_BOX=F([663,231.984375,151.984375,119.984375]);
export const PROJECTOR_BASE_SIZE=F([152,120]),PROJECTOR_GLASS_SIZE=F([304,240]);
export const PROJECTOR_BASE_CROP=F([43,20,64,62]),PROJECTOR_GLASS_CROP=F([24,6,104,58]);
export const PROJECTOR_MATRIX=F([0.8444444537162781,0,0,0.8108108043670654,-730.4444524645805,-205.13513350486755]);
export const projectorReveal=a=>Math.exp(-Math.max(0,a)*.9),projectorBaseAlpha=a=>.08+.28*projectorReveal(a);
export function paintProjectorBase(g,alpha=1,crop=PROJECTOR_BASE_CROP){
 g.resetTransform();g.clearRect(0,0,g.canvas.width,g.canvas.height);
 const m=PROJECTOR_MATRIX;g.setTransform(m[0],0,0,m[3],m[4]-crop[0],m[5]-crop[1]);
 paintRadialHalo(g,954,316,35,"#56ebff",alpha);
}
export function paintProjectorGlass(g,chart,t,a,crop=PROJECTOR_GLASS_CROP){
 if(!Number.isFinite(t)||!Number.isFinite(a)||chart.width!==114||chart.height!==54)throw Error("Exact original projector chart and phase");
 const reveal=projectorReveal(a),{sin,cos,PI}=Math;
 g.resetTransform();g.clearRect(0,0,g.canvas.width,g.canvas.height);g.save();
 const m=PROJECTOR_MATRIX;g.setTransform(m[0],0,0,m[3],m[4]-crop[0],m[5]-crop[1]);
 g.globalAlpha=.48+.52*reveal;g.translate(-8,1.4*sin(t)-5*Math.exp(-a));
 const ramp=g.createLinearGradient(0,270,0,327);["#32bdff4f","#1465c788","#285fb15e"].forEach((c,i)=>ramp.addColorStop(i/2,c));g.fillStyle=ramp;g.fillRect(906,272,114,54);
 g.globalCompositeOperation="lighter";g.drawImage(chart,906,272);
 g.lineJoin=g.lineCap="round";g.beginPath();g.moveTo(906,274+(t*7)%50);g.lineTo(1020,274+(t*7)%50);g.strokeStyle="#7bffff70";g.lineWidth=.65;g.stroke();
 for(let i=0;i<3;i++){
  const x=924+i*34+9*cos(t+i),y=300+10*sin(t+i),r=1.6;
  g.save();g.translate(x,y);g.fillStyle="#a5fbff";g.beginPath();for(let j=0;j<8;j++){const d=j%2?r*.23:r;g.lineTo(d*cos(j*PI/4),d*sin(j*PI/4)*1.38);}g.fill();g.restore();
 }
 g.restore();
}
export function projectorCropBox(box,size,crop){
 const [x,y,w,h]=box,[sw,sh]=size,[l,t,cw,ch]=crop;
 return [x+l*w/sw,y+t*h/sh,cw*w/sw,ch*h/sh];
}
