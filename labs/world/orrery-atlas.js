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
// Only moving planet halos, sparkles and the central intensity change need
// invalidate the source. The chain and fixed rings stay in the static clip.
export function orreryMotionBounds(before,after,box){
 if(!after)return null;
 let l=76,t=112,r=150,b=188;
 for(const f of [before,after].filter(Boolean)){
  for(const p of f.planets){l=Math.min(l,p.x-32*S);t=Math.min(t,p.y-32*S);r=Math.max(r,p.x+32*S);b=Math.max(b,p.y+32*S);}
  for(const p of f.stars){const a=6*S*p.radius/2;l=Math.min(l,p.x-a);t=Math.min(t,p.y-a);r=Math.max(r,p.x+a);b=Math.max(b,p.y+a);}
 }
 return [box[0]+Math.max(0,l-3)*box[2]/226,box[1]+Math.max(0,t-3)*box[3]/229,
 (Math.min(226,r+3)-Math.max(0,l-3))*box[2]/226,(Math.min(229,b+3)-Math.max(0,t-3))*box[3]/229];
}
