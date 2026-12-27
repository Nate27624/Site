import {retainedRasterPart} from '../../engine/render/retained-raster-art.js';
import {retainedHaloPart} from '../../engine/render/radial-light.js';
import {paintOrrery,orreryPose,createOrreryMotion} from './orrery-motion.js';
import {bindDrawRegistration} from "../../engine/render/room-drawing.js";
import {domeAxis} from "./observatory-geometry.js";

export function registerObservatoryInstruments({registerSprite,getContext,setContext,lookup,getAccents,
 reduce,gold,contact,gleam,halo,oval,ramp,star,cacheTimber,timberBeam,timberPost,paintTimberBeam}) {
 const $=lookup,{sin,cos,PI}=Math,tau=2*PI;
 let g,accents;
 const enter=context=>{g=context;accents=getAccents();};
 const sprite=bindDrawRegistration(registerSprite,3,getContext,enter);
 const staticTimber=(box,paint)=>cacheTimber(box,()=>{
  const previous=g;g=getContext();try{paint()}finally{g=previous}
 });
// The curved rear railing keeps its lower, foreshortened height and lanterns.
$('layered-terrace-fence').style.opacity='0';
const observatoryFoot=x=>250+.00057*(x-745)**2;
function observatoryBeamY(x){
 const t=(x-552)/293,u=1-t;
 return 247*u*u+428*u*t+232*t*t;
}
const observatoryBeam=timberBeam(
 Array.from({length:15},(_,i)=>{const x=552+i*293/14;return [x,observatoryBeamY(x)]}),0,.91
);
const observatoryRailBox=[543,193,312,90],observatoryRailLights=[670,810];
const paintObservatoryRail=staticTimber(observatoryRailBox,()=>{
 for(let i=0;i<11;i++){
  const x=558+28*i,y=observatoryFoot(x),top=observatoryBeamY(x);
  if(observatoryRailLights.includes(x))continue;
  timberPost(x,y,top,{scale:.88});
 }
 paintTimberBeam(observatoryBeam);
 for(const x of observatoryRailLights){
  const y=observatoryFoot(x),top=observatoryBeamY(x);
  timberPost(x,y,top,{major:true,scale:.78,height:y-top+5});
 }
});
let railRevision=0;
const railStock=$('layered-stair-rail-right');
for(const image of [railStock,$('layered-stair-rail-left')])image?.addEventListener('load',()=>railRevision++);
function retainedObservatoryRail(visual){
 let parts=null,revision=-1;
 const raster=(box,paint)=>retainedRasterPart(visual,observatoryRailBox,box,ctx=>{
  const old=g,outer=getContext();g=ctx;setContext(ctx);try{paint();}finally{g=old;setContext(outer);}
 });
 return {revision:()=>railRevision,parts(){
  if(!railStock?.complete||!railStock.naturalWidth)return null;
  if(!parts||revision!==railRevision){
   revision=railRevision;
   parts=[{id:'rail-stock',...raster(observatoryRailBox,paintObservatoryRail)}];
   for(const x of observatoryRailLights){
    const top=observatoryBeamY(x),y=top-5;
    parts.push(retainedHaloPart(visual,observatoryRailBox,{id:'lantern-halo-'+x,x,y:top-4,r:19,color:'#ff8719',alpha:t=>.56+.04*sin(t+x)}));
    parts.push({id:'lantern-star-'+x,...raster([x-5,y-7,10,14],()=>star(x,y,4.4,'#fff6af'))});
   }
  }
  return parts;
 },frame:t=>t};
}
sprite('observatory-rail','Observatory • curved balustrade',observatoryRailBox,(t,a)=>{
 g.translate(-543,-193);
 paintObservatoryRail();
 for(const x of observatoryRailLights){
  const top=observatoryBeamY(x);
  halo(x,top-4,19,'#ff8719',.56+.04*sin(t+x));star(x,top-5,4.4,'#fff6af');
 }
},null,{retainedMotion:retainedObservatoryRail});
const starDialBox=[domeAxis-119,255,238,112];
// Left silhouette of the study partition in the 1344 × 756 house plate:
// beveled cap, then the slightly angled upright. Clip only the dial so the
// original timber remains intact and nothing else changes depth.
const starDialFromBehindWall=new Path2D();
const dialWallEdge=[[816,251],[823.5,260],[824.5,268.5],[824.5,278.5],
 [831.5,284],[832.0,297],[832.8,313],[833.2,331],[833.8,357],[834,378]];
for(const [i,[x,y]] of [[620,243],...dialWallEdge,[620,380]].entries()){
 if(i)starDialFromBehindWall.lineTo(x-starDialBox[0],y-starDialBox[1]);
 else starDialFromBehindWall.moveTo(x-starDialBox[0],y-starDialBox[1]);
}
starDialFromBehindWall.closePath();
const dialShadow=new Path2D();
dialWallEdge.forEach(([x,y],i)=>dialShadow[i?'lineTo':'moveTo'](x-starDialBox[0],y-starDialBox[1]));
sprite('star-dial','Observatory • luminous floor dial',starDialBox,(t,a)=>{
 if(!accents.naturalWidth)return;
 g.clip(starDialFromBehindWall);
 g.save();g.translate(119,47);g.scale(.806,.805);
 contact(0,29,118,33);contact(0,40,106,15);
 // Contact darkens against the wall, reinforcing the occlusion without
 // relocating the plinth or painting over the stone upright.
 const againstWall=ramp(69,0,111,0,'#211b3000','#211b304e');
 halo(0,19,76,'#176fff',.25);
 g.save();
 g.clip(new Path2D('M-113 1C-113 -43 109 -41 112 1L112 16C109 67 -112 67 -113 16Z'));
 g.drawImage(accents,802,338,234,98,-117,-37,234,98);g.restore();
 g.save();g.clip(new Path2D('M-113 1C-113 -43 109 -41 112 1L112 16C109 67 -112 67 -113 16Z'));
 g.fillStyle=againstWall;g.fillRect(70,-38,44,99);g.restore();
 for(let j=0;j<9;j++){
  const f=j*PI/10+PI/10;
  halo(110*cos(f),17+33*sin(f),9,j===4?'#ff8320':'#3acaff',.42+.17*sin(t*1.25+j));
 }
 const f=(t*.23)%1;
 g.globalAlpha=.55*(1-f);oval(0,0,10+56*f,3+15*f,null,'#75fbff',1.4);
 g.restore();
 // The wall intercepts direct floor light and casts a soft stripe over
 // the farmost hardware. The narrow core follows the beveled wall edge.
 for(const [w,c] of [[16,'#2a203b13'],[9,'#291d3527'],[4,'#21172c3b']]){
  const falloff=g.createLinearGradient(0,18,0,98);
  falloff.addColorStop(0,'#21172c00');falloff.addColorStop(.28,c);
  falloff.addColorStop(.64,c);falloff.addColorStop(1,'#21172c00');
  g.lineWidth=w;g.strokeStyle=falloff;g.stroke(dialShadow);
 }
});
// Each click contributes one complete turn starting at rest. Even another
// click mid-turn adds a smooth increment rather than resetting a planet.
const orreryTurns=[];
function orrerySweep(t){
 while(orreryTurns.length&&t-orreryTurns[0]>=3.15)orreryTurns.shift();
 return orreryTurns.reduce((sum,at)=>{
  const p=Math.max(0,(t-at)/3.15);
  return sum+tau*p*p*(3-2*p);
 },0);
}
// The dial, sun, and beam share the brass crown's world-space axis.
sprite('orrery','Celestial orrery',[domeAxis-113,0,226,229],(t,a)=>{
 paintOrrery(g,accents,orreryPose(t,orrerySweep(t)),gold);
},null,{retainedMotion:createOrreryMotion(getAccents,orrerySweep,gold)});
sprite('star-beam','Observatory • starlight column',[domeAxis-42,192,84,137],(t,a)=>{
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
});
 return {activateOrrery:now=>orreryTurns.push(now)};
}
