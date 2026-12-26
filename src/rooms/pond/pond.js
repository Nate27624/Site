import {notifyVisualPaint} from '../../engine/render/visual-paint-signal.js';
import {canvas2D} from "../../engine/render/canvas-context.js";
import {runtimeOptions} from '../../app/runtime-options.js';
import {createPondArt} from "./pond-art.js";
import {createGardenCascade} from "./waterfall-visual.js";
import { bindDrawRegistration } from "../../engine/render/room-drawing.js";

// Pond bank, independent koi state, feeding and the authored falling-water
// ribbon. Room interaction state is private and scheduling stays in renderer.
export function registerPondWater({registerSprite,getContext,setContext,getVisual,
 getTime,requestRepaint,lookup,stage,motion,reduce,accents,gold,oval,path,ramp}) {
 const $=lookup,{sin,cos,PI}=Math;let g;
 const enter=context=>{g=context;};
 const sprite=bindDrawRegistration(registerSprite,3,getContext,enter);
// The bank, moving fish and falling sheet all use the same local coordinates.
const pool=$('layered-koi-pond');
const {bank,fish,lilyPads,pondStartup,waterShape,pondWaterGap,preparePool}=createPondArt({accents,pool,requestRepaint});
const pondPellets=[],pondNips=[],koiChase=[null,null],pondClaims=new Set();
const biteCount=[0,0];
// Pellets can float for a while. A koi can notice, turn, glide and linger
// over a bite without needing to sprint across the pond.
const koiFeeding={notice:.32,stagger:.36,topSpeed:32,turn:2.4,betweenBites:.72,rest:1.9,foodLife:28};
let pondToken=0,pondStep=0,pondQuietFeed=[],pondQuietTimer=0;
const feedSpace=new Path2D('M121 694L244 689L389 682L484 703L493 723L468 744L417 756L355 766L290 746Z');
function inPondPath(shape,x,y){
 // The bank context is translated back to the atlas origin during preparation.
 return canvas2D(bank).isPointInPath(shape,x-15,y-605);
}
function openPondWater(x,y){
 if(!inPondPath(waterShape,x,y))return false;
 const [r,g,b,a]=canvas2D(bank).getImageData(Math.floor(x-15),Math.floor(y-605),1,1).data;
 return a>190&&b>r+15&&g>r+7; // Stones, lily leaves, and the patio are not feeding targets.
}
function pondPoint(e,water){
 const r=water.c.getBoundingClientRect();
 return [15+(e.clientX-r.left)*water.c.width/r.width,605+(e.clientY-r.top)*water.c.height/r.height,r];
}
function feedThePond(e,water){
 if(!fish.length)return;
 const [x,y,r]=pondPoint(e,water);
 if(!openPondWater(x,y))return;
 const now=getTime();
 const id=++pondToken;
 stage.dataset.pondFeeds=String(id);
 if(reduce.matches||!motion.checked){
  // Give the same result without moving the fish when animations are off.
  pondQuietFeed=[0,1].map(i=>{
   const p=koiChase[i]||pondRoute(now,i);
   biteCount[i]+=i?2:3;
   return [p.x+cos(p.angle)*18,p.y+sin(p.angle)*10];
  });
  stage.dataset.pondPellets=String(pondPellets.length);
  stage.dataset.koiBites=biteCount.join(',');
  clearTimeout(pondQuietTimer);
  pondQuietTimer=setTimeout(()=>{pondQuietFeed=[];requestRepaint()},1350);
  requestRepaint();return;
 }
 let dx=x,dy=y;
 for(let i=0;i<11&&(!inPondPath(feedSpace,dx,dy)||!openPondWater(dx,dy));i++){
  dx+=(348-dx)*.23;dy+=(721-dy)*.23;
 }
 const scaleX=r.width/water.c.width,scaleY=r.height/water.c.height;
 const launch=stage.tossPondFood?.(e,r.left+(dx-15)*scaleX,r.top+(dy-605)*scaleY);
 const sx=launch?15+(launch.x-r.left)/scaleX:x;
 const sy=launch?605+(launch.y-r.top)/scaleY:y-9;
 const scatter=[[-12,-3],[9,3],[0,-8],[17,-3],[-7,8]];
 for(let i=0;i<scatter.length;i++){
  let [ox,oy]=scatter[i],fx=dx+ox,fy=dy+oy;
  if(!inPondPath(feedSpace,fx,fy)||!openPondWater(fx,fy)){fx=dx+ox*.27;fy=dy+oy*.27}
  pondPellets.push({x:fx,y:fy,sx,sy,start:now+i*.033,land:now+.35+i*.052,size:1.6+i%3*.19});
 }
 if(pondPellets.length>20)pondPellets.splice(0,pondPellets.length-20);
 stage.dataset.pondPellets=String(pondPellets.length);
 stage.dataset.pondFeeding='true';
 water.at=now;water.next=0;requestRepaint();
}
function pondRoute(t,i){
 const phase=t*(i?.217:.188)+i*1.4+.55;
 const rx=i?50:64,ry=i?10:9;
 const x=(i?408:271)+rx*cos(phase),y=(i?726:703)+ry*sin(phase)+.053*rx*cos(phase);
 const dx=-rx*sin(phase),dy=ry*cos(phase)+.053*dx;
 return {x,y,angle:Math.atan2(dy/.56,dx)};
}
function nearbyKoiWaypoint(s,i){
 // Begin at the actual resting point. Prefer the fish's current heading,
 // and turn inward only when its next small glide would reach the bank.
 const bend=(i?1:-1)*(.28+.21*sin(++s.roamStep*1.29+i));
 for(const distance of [40,30,19]){
  for(const turn of [bend,bend+.53,bend-.59,1.08,-1.08,1.74,-1.74,2.38,-2.38,PI]){
   const a=s.angle+turn,x=s.x+cos(a)*distance,y=s.y+sin(a)*distance*.56;
   if(inPondPath(feedSpace,x,y))return {x,y};
  }
 }
 // A bite near a tight corner can leave the fish just outside the inset.
 // A short glide toward the middle returns it to deeper water.
 const a=Math.atan2((721-s.y)/.56,348-s.x);
 return {x:s.x+cos(a)*22,y:s.y+sin(a)*22*.56};
}
function steerKoi(t,i){
 let s=koiChase[i];
 const noticed=p=>t>=p.land+koiFeeding.notice+i*koiFeeding.stagger;
 if(!s&&!pondPellets.some(noticed))return pondRoute(t,i);
 if(!s)s=koiChase[i]={...pondRoute(t,i),goal:null,bite:-99,pace:13,lingerUntil:t+koiFeeding.rest,roamStep:0,roam:null,mode:'feeding'};
 const d2=p=>(p.x-s.x)**2+((p.y-s.y)/.56)**2;
 const available=p=>pondPellets.includes(p)&&!pondClaims.has(p)&&noticed(p);
 if(!s.goal||!available(s.goal)){
  s.goal=null;
  let best=Infinity;
  for(const p of pondPellets)if(!pondClaims.has(p)&&noticed(p)){const d=d2(p);if(d<best){best=d;s.goal=p}}
 }
 if(s.goal){s.roam=null;s.mode='feeding'}
 else if(t<s.lingerUntil){
  s.pace=0;s.mode='linger';return s;
 }else{
  if(!s.roam||d2(s.roam)<19)s.roam=nearbyKoiWaypoint(s,i);
  s.mode='cruise';
 }
 const target=s.goal||s.roam,dx=target.x-s.x,dy=(target.y-s.y)/.56,d=Math.hypot(dx,dy);
 const diff=Math.atan2(dy,dx)-s.angle,err=Math.atan2(sin(diff),cos(diff));
 const turnStep=(s.goal?koiFeeding.turn:1.9)*pondStep;
 s.angle+=Math.max(-turnStep,Math.min(turnStep,err));
 const mouth=s.goal?18:0;
 const wanted=s.goal?Math.max(0,Math.min(koiFeeding.topSpeed,(d-mouth)*2.4)):Math.min(17,d*1.7);
 s.pace+=(wanted-s.pace)*(1-Math.exp(-3.4*pondStep));
 const turn=Math.max(.14,(1+cos(err))*.5);
 // Move toward the mouth's target without overshooting. Turning and tail
 // motion remain independent so the fish can slow down and nibble.
 if(d>.1){
  const step=Math.min(d,s.pace*turn*pondStep);
  const nx=s.x+dx/d*step,ny=s.y+dy/d*step*.56;
  if(inPondPath(waterShape,nx,ny)){s.x=nx;s.y=ny}
  else if(!s.goal)s.roam=null;
 }
 if(s.goal){
  const pellet=s.goal;
  pondClaims.add(pellet);
  const headX=s.x+cos(s.angle)*18,headY=s.y+sin(s.angle)*10;
  if(t-s.bite>=koiFeeding.betweenBites&&Math.hypot(pellet.x-headX,(pellet.y-headY)/.56)<8.8){
   pondPellets.splice(pondPellets.indexOf(pellet),1);
   pondNips.push({x:pellet.x,y:pellet.y,t});
   s.goal=null;s.bite=t;s.lingerUntil=t+koiFeeding.rest+i*.22;biteCount[i]++;
   stage.dataset.pondPellets=String(pondPellets.length);
   stage.dataset.koiBites=biteCount.join(',');
  }
 }
 return s;
}
if(runtimeOptions.debug==='1'){
 stage.koiSwimState=()=>[0,1].map(i=>{
  const time=getTime();
  const s=koiChase[i]||{...pondRoute(time,i),mode:'initial'};
  return {x:s.x,y:s.y,mode:s.mode,restRemaining:Math.max(0,(s.lingerUntil||0)-time)};
 });
}
function swim(t,i){
 const {x,y,angle,bite=-99,mode}=steerKoi(t,i);
 g.save();g.translate(x,y);g.scale(1,.56);
 g.rotate(angle+PI+.30);
 const s=i?.60:.64,chew=Math.max(0,1-(t-bite)*4.8);
 g.scale(s*(1+.04*chew),s*1.48*(1-.06*chew));
 g.shadowColor='#042e52a0';g.shadowOffsetY=3;g.shadowBlur=3;
 const segments=i===1?15:14;
 const swimState=koiChase[i],tailTarget=mode==='linger'?1.55:4.1;
 // Keep the same undulation phase and ease its amplitude after a bite.
 // Previously the aft half kinked abruptly when switching to linger.
 if(swimState)swimState.tailAmplitude=(swimState.tailAmplitude??4.1)+
  (tailTarget-(swimState.tailAmplitude??4.1))*(1-Math.exp(-5.6*pondStep));
 const tailAmplitude=swimState?.tailAmplitude??4.1;
 for(let j=0;j<segments;j++){
  const q=j/(segments-1),tail=q*q*tailAmplitude*sin(t*4.5+.25*sin(t*.9+i)-4*q+i);
  g.drawImage(fish[i],j*6,0,6,47,j*6-41,tail-23,6.55,47);
 }
 g.restore();
}
let lastPondFrame=null;
function stepPond(t){
 pondStep=lastPondFrame===null?0:Math.max(0,Math.min(.075,t-lastPondFrame));lastPondFrame=t;
 pondClaims.clear();
 let expired=false;
 for(let i=pondPellets.length-1;i>=0;i--)if(t-pondPellets[i].land>koiFeeding.foodLife){pondPellets.splice(i,1);expired=true}
 if(expired)stage.dataset.pondPellets=String(pondPellets.length);
 while(pondNips.length&&t-pondNips[0].t>.62)pondNips.shift();
}
function drawPondFeed(t,flying){
 for(const p of pondPellets){
  if(flying!==(t<p.land)||t<p.start)continue;
  const q=Math.max(0,Math.min(1,(t-p.start)/(p.land-p.start))),s=1-q;
  const x=p.x+(p.sx-p.x)*s,y=p.y+(p.sy-p.y)*s-15*4*q*s+(flying?0:sin(t*4+p.x)*.6);
  oval(x,y,p.size,flying?p.size*.94:1.1,'#cfaa6d','#644c43',.58);
  g.fillStyle='#f1d394';g.fillRect(x-.7,y-.68,.9,.7);
  if(!flying&&t-p.land<.5){
   const age=(t-p.land)*2;
   oval(x,y,2+7*age,.9+2.4*age,null,'rgba(184,239,225,'+(.45*(1-age))+')',.68);
  }
 }
 if(flying)return;
 for(const [x,y] of pondQuietFeed)oval(x,y,7,2.6,null,'#b0ebda80',.7);
 for(const {x,y,t:at} of pondNips){
  const f=(t-at)/.62;
  oval(x,y,3+13*f,1.2+4*f,null,'rgba(183,241,230,'+(.62*(1-f))+')',.78);
  if(f<.6)oval(x+4*f,y-6*f,.82,1.05,'rgba(225,255,240,'+(.58*(1-f))+')');
 }
}
const gardenCascade=createGardenCascade({getContext,setContext,getVisual,accents,path});
sprite('water','',[0,0,560,340],t=>{
 if(!accents.complete||!accents.naturalWidth)return;
 if(!fish.length)preparePool();
 const water=getVisual('water'),original=g;
 if(water.pondSurface){
  if(!water.bankPainted){g.drawImage(bank,0,0);water.bankPainted=true;}
  g=canvas2D(water.pondSurface);setContext(g);
  g.resetTransform();g.clearRect(0,0,470,130);g.save();
  g.translate(-15-60,-605-60);g.lineJoin='round';g.lineCap='round';
 }else{
  g.translate(-15,-605);g.drawImage(bank,15,605);
 }
 stepPond(t);
 g.save();g.clip(waterShape);g.clip(pondWaterGap,'evenodd');
 for(let j=0;j<76;j++){
  const x=94+j*73%423+sin(j+t)*3,y=675+j*37%101;
  path('rgba(155,247,255,'+(.15+.135*sin(j+t*1.65))+')',1,x,y,x+3+j%6,y-.65)
 }
 for(let i=0;i<2;i++)swim(t,i);
 const feeding=pondPellets.length>0||pondNips.length>0||koiChase.some(s=>s&&t<s.lingerUntil+2);
 if(feeding!== (stage.dataset.pondFeeding==='true')){
  if(feeding)stage.dataset.pondFeeding='true';else delete stage.dataset.pondFeeding;
 }
 for(const [x,y] of [[227,708],[283,720],[442,691],[354,747],[172,684],[489,730]]){
  const f=(t*.18+x*.3)%1;
  oval(x,y,12+f*22,4+f*9,null,'rgba(143,228,234,'+.43*sin(f*PI)+')',1)
 }
 // Keep swimming and surface ripples behind the floating plants.
 drawPondFeed(t,false);
 g.drawImage(lilyPads,160,666);
 g.restore();
 gardenCascade(t,water.fallDepth+605);
 if(water.pondSurface){
  g.restore();notifyVisualPaint(water.pondSurface);
  const flying=pondPellets.some(p=>t>=p.start&&t<p.land);
  if(flying){
   g=canvas2D(water.pondFlight);setContext(g);
   g.resetTransform();g.clearRect(0,0,water.w,water.h);g.save();g.translate(-15,-605);
   g.lineJoin='round';g.lineCap='round';drawPondFeed(t,true);g.restore();notifyVisualPaint(water.pondFlight);
  }
  if(water.pondFlight.hidden===flying)water.pondFlight.hidden=!flying;
  g=original;setContext(original);
 }else drawPondFeed(t,true);
},'koi-pond');
 return {
  startupReady:()=>pondStartup.complete,
  canFeed:(e,water)=>{
   if(!fish.length)return false;
   const [x,y]=pondPoint(e,water);
   return openPondWater(x,y);
  },
  feed:feedThePond
 };
}
