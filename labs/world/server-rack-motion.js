// Original 465a3e workshop server LEDs, native 1x render=light source.
// Bounded scratch and no DOM surface, separate RAF, or runtime pixel readback.
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
import {nextPaintTime} from "../../src/engine/animation/paint-scheduler.js";
export const RACK_BOX=Object.freeze([715,541,98,126]);
export const RACK_HIT_SIZE=Object.freeze([99,127]); // includes native closed right/bottom boundary
export const RACK_PERIOD=4000/60,RACK_OFFSET=2000/60; // exact light-route register phase
const RACK_Z=930,RACK_ORDER=146;
const surface=(w,h)=>typeof OffscreenCanvas==="function"?new OffscreenCanvas(w,h):Object.assign(document.createElement("canvas"),{width:w,height:h});
export function rackLightSource(t,a,halo){
 const {sin}=Math;
 for(let i=0;i<12;i++){
  const x=i%2?67+(i%3)*5:110+(i%3)*6,y=(i%2?99:70)+Math.floor(i/2)*13-(x-(i%2?64:106))*.36;
  halo(x,y,3.2,'#68e7df',.11+.11*sin(t*2+i*5)+.25*Math.exp(-a));
 }
}
export function paintNativeRackLED(g,t,a,w=98,h=126){
 g.save();
 try{g.setTransform(w/124,0,0,h/168,0,0);g.translate(-19,-29);g.lineCap=g.lineJoin="round";rackLightSource(t,a,(...args)=>paintRadialHalo(g,...args));}
 finally{g.restore();}
}
export function rackRegions(){
 const out=[];
 rackLightSource(0,100,(x,y,r)=>{
  const l=Math.max(0,Math.floor((x-r-19)*98/124-2)),t=Math.max(0,Math.floor((y-r-29)*126/168-2));
  const b=Math.min(98,Math.ceil((x+r-19)*98/124+2)),d=Math.min(126,Math.ceil((y+r-29)*126/168+2));
  out.push([l,t,b-l,d-t]);
 });
 return out;
}
const damage=Object.freeze(rackRegions().map(([x,y,w,h])=>Object.freeze([715+x,541+y,w,h])));
const noDamage=Object.freeze([]);
export function rackFrontHit(mask,point,mailAnimating=false){
 if(!Array.isArray(point)||!point.every(Number.isFinite))return false;
 const [x,y]=point;
 if(x<715||x>813||y<541||y>667)return false;
 // Existing mailbox action already owns its normal hit targets. Its
 // moving native flag/letter hit surface after an immediate close is
 // not source-qualified in this partial candidate; never steal it.
 if(mailAnimating&&x>=687&&x<=786&&y>=632&&y<=731)return false;
 return mask[(Math.floor(y)-541)*99+Math.floor(x)-715]===1;
}
export function createServerRackMotion(meta,mask,{factory=surface}={}){
 if(meta.native!=="465a3e0416a4e32a55339a77a1b290f27d6ffcc1"||meta.box.join()!==RACK_BOX.join()||meta.z!==RACK_Z||meta.order!==RACK_ORDER||meta.period!==RACK_PERIOD||meta.offset!==RACK_OFFSET||meta.hitSize.join()!==RACK_HIT_SIZE.join()||!(mask instanceof Uint8Array)||mask.length!==99*127||!mask.every(n=>n===0||n===1))throw Error("Invalid native rack manifest");
 let scratch=null,g=null,pose=null,rawTime=null,animTime=0,reduced=false,at=-100,next=0,serial=0,paints=0,submissions=0,force=true;
 function release(){if(scratch)scratch.width=scratch.height=1;scratch=g=null;force=true;next=0;}
 function activate(point,t,still,mailAnimating){
  if(still||!Number.isFinite(t)||!rackFrontHit(mask,point,mailAnimating))return false;
  const elapsed=rawTime===null?0:Math.max(0,t-rawTime);
  at=animTime+elapsed;serial++;force=true;return true;
 }
 function update(t,ms,still,{exact=false}={}){
  if(!Number.isFinite(t)||!Number.isFinite(ms))throw Error("Invalid rack clock");
  const oldReduced=reduced;
  if(exact){animTime=still?0:t;rawTime=t;}
  else if(rawTime===null){animTime=still?0:t;rawTime=t;}
  else{if(!still&&!oldReduced)animTime+=Math.max(0,t-rawTime);rawTime=t;}
  reduced=still;
  const age=Math.max(0,animTime-at),activating=age<2.6;
  if(!force&&still&&oldReduced)return noDamage;
  if(!force&&!still&&!oldReduced&&!exact&&!activating&&ms+.4<next)return noDamage;
  if(!force&&pose&&pose.time===animTime&&pose.age===age)return noDamage;
  if(!scratch){scratch=factory(98,126);g=scratch.getContext("2d",{alpha:true});if(!g)throw Error("Native rack scratch unavailable");}
  g.resetTransform();g.clearRect(0,0,98,126);
  paintNativeRackLED(g,animTime,age);
  pose={time:animTime,age};paintCount();next=nextPaintTime(RACK_OFFSET,RACK_PERIOD,ms);force=false;
  return damage;
 }
 function paintCount(){paints++;}
 function paint(ctx){if(!scratch)return 0;ctx.drawImage(scratch,...RACK_BOX);submissions++;return 1;}
 return {update,paint,release,activate,hit:(point,mailAnimating)=>rackFrontHit(mask,point,mailAnimating),
  snapshot:()=>({pose,serial,paints,submissions,scratchPixels:scratch?98*126:0,reduced})};
}
