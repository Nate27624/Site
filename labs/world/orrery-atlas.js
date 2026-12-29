// Original orbit projection, one immutable atlas, shared world clock.
import {orreryPose} from '../../src/rooms/observatory/orrery-motion.js';
const W=226,H=229,TAU=Math.PI*2,S=.805;
export function createOrreryController(){
 let turns=[],frame=null,last=-1,serial=0;
 return {
  activate(t,still=false){if(still)return false;turns.push(t);serial++;return true;},
  update(t,still=false){
   turns=still?[]:turns.filter(at=>t-at<3.15);
   const time=still?0:turns.length?t:Math.floor(t*30)/30;
   const sweep=still?0:turns.reduce((sum,at)=>{const p=Math.max(0,Math.min(1,(t-at)/3.15));return sum+TAU*p*p*(3-2*p);},0);
   const changed=!frame||time!==last||frame.sweep!==sweep;
   if(changed){frame=orreryPose(time,sweep);last=time;}
   return {frame,changed,active:turns.length>0,serial};
  }
 };
}
export function orreryDrawPlan(parts,frame){
 const draws=[];
 for(const p of parts){
  let rect;
  if(p.id.startsWith('planet-')){
   const [,i,side]=p.id.split('-'),planet=frame.planets[+i];if(planet.front!==(side==='front'))continue;
   const size=64*S;rect=[planet.x-size/2,planet.y-size/2,size,size];
  }else if(p.id.startsWith('spark-')){
   const q=frame.stars[Number(p.id.slice(6))],size=12*S*q.radius/2;rect=[q.x-size/2,q.y-size/2,size,size];
  }else{
   const q=p.quad;rect=[q[0]*W,q[1]*H,(q[2]-q[0])*W,(q[5]-q[1])*H];
  }
  draws.push({cell:p.cell,rect,alpha:p.alpha?frame.gleamAlpha:1});
 }
 return draws;
}
const plans=new WeakMap();
export function paintOrreryAtlas(ctx,image,parts,frame){
 let plan=plans.get(frame);if(!plan){plan=orreryDrawPlan(parts,frame);plans.set(frame,plan);}
 for(const d of plan){ctx.globalAlpha=d.alpha;ctx.drawImage(image,...d.cell,...d.rect);}
 ctx.globalAlpha=1;return plan.length;
}
export function orreryPlanetHit(frame,x,y){return frame.planets.some((p,i)=>Math.hypot(p.x-x,p.y-y)<(i===0?16.6:14.6)*S+2);}
