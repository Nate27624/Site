// The original distance-sampled player floor exhaust, owned by the existing
// accepted native pointer/frame clock. No timers, RAF, DOM, or texture uploads.
import {exhaustCels,exhaustProfile,smokeProfile,trailSamples} from "../../src/player/effects/trails.js";
import {rectQuad} from "./gpu-command-stream.js";
export const EXHAUST_CAP="native-original-exhaust-cel";
export const EXHAUST_PARTICLE_LIMIT=120;
export const EXHAUST_CEL_TABLE=Object.freeze([...exhaustCels.flame,...exhaustCels.smoke].map(c=>Object.freeze(c.slice())));
export function createNativePlayerExhaust(receiver){
 if(typeof receiver!=="function")throw Error("Original exhaust floor receiver required");
 let particles=[],carry=0,lastKind=null,serial=0,prior=null,lastInput=null;
 function reset(){particles=[];carry=0;lastKind=null;prior=null;lastInput=null;}
 function advance({point,id,input,t,unit,animate}){
  if(!point||!id||!animate){reset();return [];}
  if(!Number.isFinite(t)||!Number.isFinite(unit)||unit<=0)throw Error("Invalid original exhaust clock/scale");
  const now=t*1000;
  particles=particles.filter(p=>now-p.born<p.life);
  if(input&&lastInput!==input){
   lastInput=input;const next={x:point[0],y:point[1],id,unit,ms:input.ms};
   if(!Number.isFinite(input.ms)||input.mouse!==true){reset();return [];}
   if(prior&&prior.unit===unit&&input.ms>=prior.ms){
    const speed=Math.hypot(next.x-prior.x,next.y-prior.y)*unit/Math.max(8,input.ms-prior.ms);
    const fire=exhaustProfile(speed),smoke=smokeProfile(speed),kind=fire.fire?"flame":smoke.active?"smoke":null;
    if(!kind||prior.id!==id||Math.hypot(next.x-prior.x,next.y-prior.y)>180){carry=0;lastKind=null;}
    else{
     if(kind!==lastKind)carry=0;lastKind=kind;
     const result=trailSamples(prior,next,kind==="flame"?fire.spacing:smoke.spacing,carry,48);carry=result.carry;
     for(const p of result.points)if(receiver(p.x,p.y)===id)particles.push({x:p.x,y:p.y,kind,born:now,
       life:kind==="flame"?430+fire.fire*180:480+smoke.energy*180,scale:kind==="flame"?Math.round(fire.size):1,seed:serial++%12});
     if(particles.length>EXHAUST_PARTICLE_LIMIT)particles.splice(0,particles.length-EXHAUST_PARTICLE_LIMIT);
    }
   }else{carry=0;lastKind=null;}
   prior=next;
  }
  return particles.map(p=>{const elapsed=Math.max(0,now-p.born),age=elapsed/p.life,smoke=p.kind==="smoke",frames=exhaustCels[p.kind];
   const frame=smoke?Math.min(frames.length-1,Math.floor(age*frames.length)):(Math.floor(elapsed/58)+p.seed)%frames.length;
   return {x:p.x,y:p.y-(smoke?8*age:0),kind:p.kind,cel:frame+(smoke?exhaustCels.flame.length:0),
    scale:smoke?(age>.65?2:1):p.scale,alpha:smoke?.4*Math.min(1,age*9)*(1-age):.92*Math.min(1,(1-age)/.32)};
  });
 }
 return Object.freeze({advance,reset});
}
export function exhaustCommands(particles,floor){
 if(!Array.isArray(particles)||particles.length>EXHAUST_PARTICLE_LIMIT||!Array.isArray(floor))throw Error("Invalid original exhaust batch");
 return particles.map(p=>{
  const cel=EXHAUST_CEL_TABLE[p.cel];if(!cel||![1,2].includes(p.scale)||!Number.isFinite(p.alpha)||p.alpha<0||p.alpha>1)throw Error("Invalid authored exhaust cel");
  const w=cel[0].length*p.scale,h=cel.length*p.scale,x=Math.round(p.x-w/2),y=Math.round(p.y-h);
  return {kind:"shape",shape:"exhaust-cel",rect:[x,y,w,h],radius:0,matrix:[1,0,0,1,0,0],quad:rectQuad([x-1,y-1,w+2,h+2]),color:"#ffffff",stroke:0,alpha:p.alpha,gradient:null,clip:floor,cel:p.cel,celScale:p.scale};
 });
}
