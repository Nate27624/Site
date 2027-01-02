// Independent exact authored registration versus product painter.
import {registerObservatoryInstruments} from "../../src/rooms/observatory/.beam-original-proof.js";
import {createStarBeamPainter} from "./native-star-beam-room.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
const {sin,cos,PI}=Math,tau=2*PI;
const canvas=new OffscreenCanvas(84,137),g=canvas.getContext("2d",{alpha:true,colorSpace:"srgb",willReadFrequently:true});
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
function main(){
 const candidate=createStarBeamPainter();let original=null,at=-100;
 const fake={style:{},addEventListener(){}};
 registerObservatoryInstruments({registerSprite(id,_label,_box,draw){if(id==="star-beam")original=draw;},getContext:()=>g,setContext(){},lookup:()=>fake,getAccents:()=>({}),cacheTimber:()=>()=>{},timberBeam:()=>[],ramp,path,oval,star,halo});
 if(!original)throw Error("missing exact original draw registration");
 let count=0,active=0,peak=0,pixelDiffs=0,transitions=0;const times=new Set([5,11,19,37,96,122,131,155,210,234,239,257]);
 for(let i=0;i<330;i++){const t=i/60;if(times.has(i)){at=t;transitions++;}
 g.resetTransform();g.clearRect(0,0,84,137);g.save();g.lineCap=g.lineJoin="round";original(t,t-at);g.restore();candidate.paint(t,t-at);
 const a=g.getImageData(0,0,84,137).data,b=candidate.canvas.getContext("2d").getImageData(0,0,84,137).data;
 for(let k=0;k<a.length;k++){const d=Math.abs(a[k]-b[k]);if(d){pixelDiffs++;peak=Math.max(d,peak);}}count++;if(t-at<2.6)active++;
 }
 window.__sourceProof={count,active,peak,pixelDiffs,transitions,paints:candidate.paints()};candidate.dispose();if(peak!==0||count!==330||transitions!==12||active===0)throw Error("original source pixels mismatch");
}
try{main()}catch(e){window.__sourceError=String(e);}
