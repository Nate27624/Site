import {petalPose,createPetalMotion} from './petal-motion.js';
export const petalsDirtyRect=Object.freeze([0,48,240,190]);
import {requestSceneFrame,cancelSceneFrame} from '../../engine/animation/frame-dispatcher.js';
import {notifyVisualPaint} from "../../engine/render/visual-paint-signal.js";
import { placeSceneBox } from "../../engine/core/scene-space.js";
import { bindDrawRegistration } from "../../engine/render/room-drawing.js";
import { drawPondTurtle } from "./turtle.js";

export function registerPondShore({registerSprite,registerNook,getContext,setContext,getVisual,
 stage,motion,reduce,cut,contact,groundStain,oval,path,pivot,ramp}) {
 const {sin,PI}=Math;let g;
 const enter=context=>{g=context;};
 const sprite=bindDrawRegistration(registerSprite,3,getContext,enter);
 const nookPart=bindDrawRegistration(registerNook,5,getContext,enter,true);
function shoreChip(x,y,w,h,turn,cool){
 g.save();g.translate(x,y);g.rotate(turn);
 const chip=new Path2D();
 [[-.58,-.2],[-.27,-.53],[.31,-.48],[.49,0],[.28,.46],[-.48,.35]].forEach(([x,y],i)=>i?chip.lineTo(x*w,y*h):chip.moveTo(x*w,y*h));
 chip.closePath();
 g.fillStyle=cool?'#706878b3':'#a9876cc2';g.fill(chip);
 g.strokeStyle='#59434b85';g.lineWidth=.55;g.stroke(chip);
 path(cool?'#a19b9aaf':'#ceb295ad',.55,-.38*w,-.19*h,-.17*w,-.37*h,.15*w,-.34*h);
 g.restore();
}
sprite('pond-bank-weathering','Shoreline • damp stones and moss',[150,485,306,123],()=>{
 g.translate(-150,-485);
 // A shallow gravel shoulder tapers inland past the rounded right corner.
 const shoulder=[
  [346,519,15,6,.25],[362,523,12,6,.26],[378,527,13,6,.28],
  [395,533,14,6,.32],[411,540,13,6,.34],[424,549,10,6,.52],
  [431,558,10,7,-.62],[430,569,11,6,-.49],[425,579,10,5,-.55],
  [423,590,11,6,-.46],[418,597,10,5,-.27]
 ];
 for(const [i,[x,y,w,h,a]] of shoulder.entries()){
  groundStain(x,y,w,h,a,[[0,'#655944bc'],[.48,'#82704c94'],[.77,'#947a543a'],[1,'#a5835b00']]);
  for(const [j,dx,dy,k] of (i%3===1?[[0,-3,.8,1],[2,5,1,.56]]:[[1,2,-1.8,.72]])){
   shoreChip(x+dx,y+dy,(3.8+i%3)*k,2.25*k,a+(j%2?.38:-.25),(i+j)%4!==0);
  }
 }
 // Several creeping, horizontal moss mats bridge the coping and the tiles.
 for(const [i,[x,y,w,h,a]] of [[352,525,13,3.2,.22],[381,533,10,2.9,.28],
    [410,543,12,3.4,.32],[430,556,8,3.1,-.71],[424,575,9,3.7,-.82],
    [419,589,12,4.2,-.61]].entries()){
  g.save();g.translate(x,y);g.rotate(a);
  groundStain(0,0,w,h*1.5,0,[[0,'#4d5234dd'],[.51,'#60613bcc'],[.76,'#77774972'],[1,'#8c7a4c00']]);
  for(let j=0;j<30;j++){
   const u=(((j*37+i*11)%97)/48-1)*w,v=(((j*19+i*13)%83)/41-1)*h;
   const r=Math.hypot(u/w,v/h);
   if(r>.91)continue;
   g.globalAlpha=Math.min(1,(1-r)*2.7);
   g.fillStyle=['#525d36','#727c43','#858e4b','#a0a261','#6b693e'][j%5];
   g.fillRect(u,v,1+(j%4)*.56,.62+(j%3)*.54);
  }
  g.restore();
 }
 const samples=[
  [168,504,18,7,.10],[188,505,16,7,.18],[209,504,17,7,-.08],
  [228,509,16,7,.19],[251,510,20,8,.13],[271,512,16,6,.16],
  [289,514,20,7,.18],[312,516,19,6,.18],[332,520,18,7,.22],
  [349,522,13,6,.12],[367,528,13,6,.19],[385,533,13,6,.23],
  [404,540,13,6,.24],[417,547,12,6,.31],[426,555,10,5,.47],
  [425,569,8,5,-.44],[421,582,9,5,-.55],[416,589,8,5,-.48]
 ];
 for(let i=0;i<samples.length;i++){
  const [x,y,w,h,a]=samples[i];
  groundStain(x,y,w,h,a,[[0,'#5d563dc0'],[.38,'#6d6448a8'],[.68,'#80735948'],[1,'#977d5f00']]);
  shoreChip(x+(i%2?1.5:3),y-2.3,2.6+i%4*.46,1.65+i%3*.3,a+.12,i%3!==0);
  for(let j=0;j<7;j++){
   const dx=((j*7.13+i*3.17)%(w*.97))-.49*w,dy=((j*1.57+i*.83)%(h*.82))-.5*h;
   g.fillStyle=j%3?'#a89c6259':'#6e793f8f';
   g.fillRect(x+dx,y+dy,1.1+(i+j)%3*.48,.68+(j%2)*.43);
  }
 }
});
sprite('cherry-soil','Cherry tree • exposed root bed',[82,459,124,70],()=>{
 g.translate(-82,-459);
 // Broken, granular soil with an irregular boundary. Roots are drawn on
 // top of this bed, while the existing stonework still reads beyond it.
 const bed=new Path2D('M92 506Q97 499 108 496L110 491 120 486 123 480 135 478 142 471 154 470 165 474 173 476 179 482 190 485 194 493 199 497 196 503 186 507 176 507 166 512 154 510 146 515 133 513 121 517 110 514 101 516 94 512Z');
 g.save();g.clip(bed);
 const earth=g.createRadialGradient(146,489,9,146,493,56);
 for(const [f,color] of [[0,'#453136f4'],[.44,'#614639ed'],[.7,'#735442d9'],[.88,'#86654c9d'],[1,'#9d7b5500']])earth.addColorStop(f,color);
 g.fillStyle=earth;g.fillRect(82,459,124,70);
 groundStain(140,495,39,18,-.13,[[0,'#382735b8'],[.6,'#5a3c3d65'],[1,'#53333300']]);
 groundStain(169,487,24,12,.24,[[0,'#a1774b85'],[.68,'#8c644436'],[1,'#96694500']]);
 const flecks=['#b28459a0','#a17750a8','#c49c6c82','#463039a0','#66533cb8','#7d603fd0','#80805485'];
 for(let i=0;i<250;i++){
  const x=93+i*29.391%106,y=470+i*17.719%49;
  const rr=Math.hypot((x-147)/56,(y-493)/24);
  if(rr>1)continue;
  g.globalAlpha=Math.min(.94,(1-rr)*2.8);
  g.fillStyle=flecks[i%flecks.length];g.fillRect(x,y,.6+(i%5)*.43,.5+i%3*.45);
 }
 g.globalAlpha=1;
 for(const o of [[107,503,4.3,2.45,.25,1],[117,496,3.2,1.7,.3,0],[125,505,4,2,.17,0],
  [151,505,3.8,1.8,.27,1],[164,500,3.35,1.9,.11,0],[177,489,4.1,2.5,.22,0],[184,496,3,1.65,.33,1]])shoreChip(...o);
 g.restore();
 for(const [x,y,w,h] of [[105,507,11,4],[115,512,10,4],[151,511,8,4],[174,506,11,5],[190,498,8,4]]){
  groundStain(x,y,w,h,.16,[[0,'#7971477a'],[.59,'#80754950'],[1,'#8b7b4a00']]);
 }
});
// The original trunk sprite includes a sliver of paving around its cutout.
// Cover that paving at the very front, never the trunk or exposed roots.
sprite('cherry-soil-apron','Cherry tree • soil at the root flare',[90,483,100,35],()=>{
 g.translate(-90,-483);
 const apron=new Path2D('M95 506Q99 501 108 499Q110 495 116 493L122 487 125 488 123 494 128 499Q140 501 151 496L158 494 163 492 168 495 177 493 180 497 174 501 163 504 158 510 142 508 133 512 124 510 113 514 105 511 100 512Z');
 g.save();g.clip(apron);
 groundStain(125,501,32,11,-.18,[[0,'#745038f1'],[.65,'#6c4e3cd6'],[1,'#775d4b00']]);
 groundStain(157,500,26,9,-.22,[[0,'#6b4738ed'],[.65,'#79583fbc'],[1,'#90704e00']]);
 groundStain(115,505,21,7,-.08,[[0,'#997750a8'],[.71,'#8769456c'],[1,'#8c724b00']]);
 const grains=['#39263786','#bc8e5a9f','#9d784dbb','#937c5a94','#d0a77785'];
 for(let i=0;i<109;i++){
  const x=95+i*13.349%84,y=487+i*3.103%25;
  const rr=Math.hypot((x-137)/49,(y-502)/14);
  if(rr>=.97)continue;
  g.globalAlpha=Math.min(.89,(1-rr)*2.5);
  g.fillStyle=grains[i%grains.length];g.fillRect(x,y,1+i%4*.57,.62+i%3*.41);
 }
 g.globalAlpha=1;
 for(const o of [[110,502,3.8,1.85,.22,1],[124,505,3.5,2.2,.02,0],[143,505,4,2.1,.19,0],[166,500,3,1.6,.16,1]])shoreChip(...o);
 g.restore();
});
// Keep the original low bank plants and stones, but cut around the
// duplicated broken trunk rather than taking pixels from the live tree.
nookPart('tree-roots','Cherry tree • shore plants and stones',[78,478,94,56],[0,0,118,70],
 'M1 46L9 39 18 41 25 32 31 33 35 39 38 43 46 42 54 39 60 38 66 42 74 46 85 49 94 42 104 41 116 47 109 53 87 51 75 60 62 55 51 64 32 58 24 53 10 55Z',null,104,617);
let turtleState='bank',turtlePose=0,turtleTarget=0,turtleFrame=0,turtleVelocity=0;
stage.dataset.pondTurtle=turtleState;
stage.dataset.pondTurtleFacing='waterfall';
function renderPondTurtle(){drawPondTurtle(g,turtlePose,{oval,ramp,path});}
sprite('pond-turtle','Pond • waterfall turtle',[109,483,40,29],renderPondTurtle);
const turtlePerch=getVisual('pond-turtle'),turtleHit=document.createElement('button');
turtleHit.id='layered-pond-turtle-hit';turtleHit.type='button';turtleHit.hidden=true;
turtleHit.setAttribute('aria-label','Toggle pond turtle meditation');
turtleHit.style.cssText='background:none;border:0;padding:0;border-radius:40%;cursor:pointer;touch-action:manipulation';
placeSceneBox(turtleHit,111,487,35,24);stage.append(turtleHit);
turtleHit.setAttribute('aria-pressed','false');
function syncTurtleHit(){
 turtleHit.hidden=turtlePerch.c.hidden;
 turtleHit.style.zIndex=String(Number(turtlePerch.c.style.zIndex)+2);
}
new MutationObserver(syncTurtleHit).observe(turtlePerch.c,{attributes:true,attributeFilter:['style','hidden']});
function setTurtleState(state){
 turtleState=state;stage.dataset.pondTurtle=state;syncTurtleHit();
}
function paintTurtlePose(p){
 turtlePose=p;
 const prev=getContext();g=turtlePerch.ctx;setContext(g);
 g.setTransform(turtlePerch.density,0,0,turtlePerch.density,0,0);
 g.clearRect(0,0,turtlePerch.w,turtlePerch.h);
 g.save();g.lineJoin='round';g.lineCap='round';renderPondTurtle();g.restore();
 g=prev;setContext(prev);notifyVisualPaint(turtlePerch.c);
}
turtleHit.addEventListener('click',event=>{
 if(stage.classList.contains('layout-editing'))return;
 event.stopPropagation();
 turtleTarget=1-turtleTarget;
 turtleHit.setAttribute('aria-pressed',String(turtleTarget===1));
 cancelSceneFrame(turtleFrame);
 const from=turtlePose,to=turtleTarget,end=to?'posed':'bank';
 if(!motion.checked||reduce.matches||Math.abs(to-from)<.001){
  turtleVelocity=0;paintTurtlePose(to);setTurtleState(end);return;
 }
 setTurtleState(to?'posing':'resting');
 const start=performance.now(),distance=to-from,duration=Math.max(180,980*Math.abs(distance));
 const carry=Math.max(-.23,Math.min(.23,turtleVelocity*duration));
 function settle(now){
  const p=Math.min(1,Math.max(0,(now-start)/duration)),q=1-p;
  const next=from+distance*p*p*(3-2*p)+carry*p*q*q;
  turtleVelocity=(distance*6*p*q+carry*q*(1-3*p))/duration;
  paintTurtlePose(Math.max(0,Math.min(1,next)));
  if(p<1)turtleFrame=requestSceneFrame(settle);
  else{turtleVelocity=0;setTurtleState(end)}
 }
 turtleFrame=requestSceneFrame(settle);
});
sprite('pond-petals','Cherry tree • drifting petals',[152,393,123,186],t=>{
 for(let i=0;i<5;i++){
  const phase=(t/(10+i*.7)+i*.39)%1,p=Math.min(phase/.82,1);
  // Decelerate into the pond over the last part of the fall. Keep the
  // same position on either side of water contact and let the curl relax.
  const u=Math.max(0,(p-.78)/.22),fall=p<.78?p:.78+.22*(u+u*u-u*u*u);
  const x=14+i*16+23*fall+6*sin(8*fall+i),y=12+i*5+(145-i*3)*fall;
  const wet=Math.max(0,(phase-.82)/.18),opacity=Math.min(1,phase*12,(1-phase)*7);
  g.save();
  if(wet>0){
   const r=1+8*wet;
   g.globalAlpha=.54*Math.sin(PI*wet)*(1-.22*wet);
   oval(x,y,r,r*.37,null,'#fff0ff',.65);
  }
  const settle=Math.min(1,wet*3),a=sin(13*fall+i)*(1-settle)-.22*settle;
  g.globalAlpha=opacity*(1-.35*wet);
  pivot(x+.7*wet,y+.42*sin(PI*wet),a,()=>oval(x+.7*wet,y+.42*sin(PI*wet),2.6,1.1,'#ffb9d8','#cf5795',.45));
  g.restore();
 }
});
sprite('petals','',[0,0,260,241],(t,a)=>{
 for(let i=0;i<20;i++){
  const pose=petalPose(i,t,a);if(!pose.visible)break;
  g.globalAlpha=pose.alpha;g.save();g.translate(pose.x,pose.y);g.rotate(pose.angle);oval(0,0,3,1.5,'#ffd4ec');g.restore();
 }
},'blossom-tree',{dirtyRect:petalsDirtyRect,retainedMotion:createPetalMotion});
}
