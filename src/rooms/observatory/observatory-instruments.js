import {paintStarBeam} from "./star-beam-motion.js";
import {retainedRasterPart} from '../../engine/render/retained-raster-art.js';
import {retainedHaloPart} from '../../engine/render/radial-light.js';
import {paintOrrery,orreryPose,createOrreryMotion} from './orrery-motion.js';
import {bindDrawRegistration} from "../../engine/render/room-drawing.js";
import {starDialBox,paintStarDial,createStarDialMotion} from './star-dial-motion.js';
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
sprite('star-dial','Observatory • luminous floor dial',starDialBox,t=>paintStarDial(g,accents,t),null,
 {retainedMotion:createStarDialMotion(getAccents)});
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
sprite('star-beam','Observatory • starlight column',[domeAxis-42,192,84,137],(t,a)=>paintStarBeam(g,t,a));
 return {activateOrrery:now=>orreryTurns.push(now)};
}
