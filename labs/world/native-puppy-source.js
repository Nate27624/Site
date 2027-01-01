// Source-only puppy ownership contract. No GL writes, no actual route or
// renderer selection. Preserve the original single 64x48 authored raster.
import {createPuppyMotion,PUPPY_RASTER,puppyPointInBox,rasterAlphaAt} from "./native-small-motion.js";
import {PUPPY_SOURCE_CAP,PUPPY_SOURCE_SHA,PUPPY_ALPHA_SHA} from "./native-puppy-lease.js";
import {isVerifiedPuppyConsumer} from "./native-asset-registry.js";
import {puppyDepthNeeded} from "./native-puppy-depth-geometry.js";
import {playerBounds} from "./player-atlas.js";
import {activeDepth} from "./depth-occlusion.js";
import {frontGap} from "../../src/engine/core/scene-space.js";
import {rectQuad} from "./gpu-command-stream.js";
const puppyFrameWitnesses=new WeakMap(),rasterPorts=new WeakSet();
export const isHeldPuppyRasterPort=port=>rasterPorts.has(port);
export function ownsHeldPuppyEffect(effect,revision,t,reduced){const w=puppyFrameWitnesses.get(effect);return !!w&&w.live()&&effect.revision===revision&&effect.state.t===t&&effect.state.reduced===reduced&&effect.painterBand==="table";}
export function ownsHeldPuppyDepthInputs(owner,effect,depth){const w=puppyFrameWitnesses.get(effect);return !!w&&w.live()&&w.owner()===owner&&w.depth===depth;}
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("HOLD puppy source: "+m);},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const PUPPY_BOX=F([867.1875,609.25,64,48.75]);
export const PUPPY_SOURCE_LIMITS=F({immutableSourcePixels:5200,immutableUploads:56,extraRetainedBitmapBytes:20800,
 immutablePaddedSlot:F([1,1278,2503,84,69]),rasterPaddedSlot:F([1,1362,2503,68,52]),rasterPixels:3072,rasterBytes:12288,
 depthSlot:F([260,0,64,48]),depthAtlasSize:F([464,1246]),staticPlanes:39,maxPlanes:40,depthBytes:3072,
 maxDirtyPuppyTexels:6144,maxDirtyPuppyBytes:15360,existingProjectedPixels:20000,existingProjectedBytes:80000});
export {PUPPY_SOURCE_CAP};
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const intersects=(a,b)=>a[0]<b[0]+b[2]&&a[1]<b[1]+b[3]&&a[0]+a[2]>b[0]&&a[1]+a[3]>b[1];
function immutable(x){
 if(x&&typeof x==="object"&&!Object.isFrozen(x)){for(const v of Object.values(x))immutable(v);F(x);}return x;
}
const validGroup=g=>g&&g.kind==="object"&&eq(g.base,[832,628.75,162.4,81.75])&&eq(g.front,[[0,74],[58,99],[100,78]])&&eq(g.planes.map(p=>p.id),["lab-bench","lab-drawers","lab-tools"]);
export function createNativePuppySource({map,depth,hidden=()=>document.hidden,factory}){
 const spec=map?.puppyMotion;
 need(eq(map?.boxes?.["lab-puppy"],PUPPY_BOX)&&eq(spec?.box,PUPPY_BOX)&&eq(spec?.native?.canvas,PUPPY_RASTER)&&eq(spec?.sprite?.size,[80,65])&&eq(spec?.sprite?.alphaBounds,[4,6,72,57])&&spec?.sprite?.sha256===PUPPY_SOURCE_SHA&&spec?.sprite?.alphaSha256===PUPPY_ALPHA_SHA&&spec?.source?.originalBand==="table","canonical original map/source");
 const lab=depth?.groups?.find(g=>g.id==="lab-bench");
 need(validGroup(lab)&&depth.groups.flatMap(g=>g.planes).length===39,"canonical private depth/lease authority");
 let lease=null,unsubscribe=null,lastGeneration=0,disposed=false,epoch=0,latest=null;
 const effects=new WeakSet(),plans=new WeakMap();
 function gate(){need(!disposed&&!hidden()&&lease&&lease.live(),"hidden, detached or disposed owner");}
 const motion=createPuppyMotion(PUPPY_BOX,(g,p)=>{gate();lease.paint(g,p); },spec.sprite.alphaBounds,{sourceAccess:true,...(factory?{factory}:{})});
 function invalidate(){motion.release();epoch++;}
 function detach(){invalidate();unsubscribe?.();unsubscribe=null;lease=null;}
 function bind(l){need(!disposed&&!hidden()&&!lease&&isVerifiedPuppyConsumer(l)&&l.live()&&l.generation>lastGeneration,"stale or hidden source binding");const off=l.subscribe(()=>{if(lease===l){invalidate();lease=null;unsubscribe=null;}});lease=l;lastGeneration=l.generation;unsubscribe=off;}
 function advance({revision,t,reduced}){
  gate();need(Number.isSafeInteger(revision)&&revision>=0&&Number.isFinite(t)&&t>=0&&typeof reduced==="boolean"&&(!latest||revision>latest.revision&&t>=latest.t),"shared monotonic source clock");
  const source=motion.update(t,reduced);
  const state=immutable({revision,t,reduced,pose:{...source.pose},serial:source.serial,key:source.key});
  const effect=immutable({kind:"native-owned-puppy-raster",key:"puppy-raster",painterBand:"table",revision,state,source:[0,0,64,48],quad:rectQuad(PUPPY_BOX),alpha:1,parentLocal:null});
  effects.add(effect);latest={revision,t,state,effect};refreshFrameWitness();return effect;
 }
 const hit=p=>{gate();need(latest&&point(p),"uninitialized or invalid original hit");return motion.hit(p);};
 const click=(p,t,reduced)=>{gate();need(latest&&point(p)&&Number.isFinite(t)&&t>=latest.t&&typeof reduced==="boolean","invalid click clock");return motion.click(p,t,reduced);};
 function ownsEffect(e){return !!latest&&e===latest.effect&&effects.has(e)&&Object.isFrozen(e)&&Object.isFrozen(e.state);}
 // Final shared player/compiler witness is not wired on this source-only branch.
 // Never authorize structural avatar groups or actual lab depth commands.
 function geometry(p,u,flags={}){
  need(point(p)&&Number.isFinite(u)&&u>0,"invalid source depth point");
  const active=activeDepth(depth,p,u,!!flags.skipDesk,!!flags.skipBag);
  const opacity=Math.min(1,frontGap(lab.base,lab.front,...p)*u/8);
  const needsAlpha=opacity>0&&intersects(playerBounds(p),PUPPY_BOX);
  return {active,labActive:active.some(v=>v.id==="lab-bench")||needsAlpha,needsAlpha,opacity};
 }
 // Only an already canonical ordinary-pointer path can use this decision.
 // No new locator band. No override of a pre-existing locator/static hold.
 function labPointerAdmission(p,u,locatorEligible,flags={}){
  gate();need(typeof locatorEligible==="boolean","explicit original locator decision");
  const d=geometry(p,u,flags);
  return F({labActive:d.labActive,needsAlpha:d.needsAlpha,admitted:false});
 }
 function plan(effect,group=null){
  gate();need(ownsEffect(effect)&&(group===null||group.kind==="avatar-depth"&&group.flags?.labPuppy===true&&group.flags?.frameRevision===effect.revision&&point(group.point)&&Number.isFinite(group.unit)&&group.unit>0),"unsealed or stale frame identity");
  const d=group?{needsAlpha:puppyDepthNeeded(depth,group.point,group.unit)}:null;
  const metadata=F({generation:lease.generation,revision:effect.revision,key:effect.state.key,requiresAlpha:!!d?.needsAlpha,rasterBytes:12288,depthBytes:d?.needsAlpha?3072:0});
  plans.set(metadata,{effect,group,epoch,d});return metadata;
 }
 function getPlan(p){gate();const q=plans.get(p);need(q&&q.epoch===epoch&&p.generation===lease.generation&&ownsEffect(q.effect),"foreign or stale private raster plan");return q;}
 // Private mutable scratch never leaves this owner. Copy exact RGBA/alpha
 // into a generation-scoped synchronous callback; cannot mutate source scratch.
 function consume(p,fn){
  getPlan(p);need(typeof fn==="function","expected synchronous source consumer");
  const raster=motion.sourceRaster(p.key);
  const rgba=new Uint8ClampedArray(raster.getContext("2d",{alpha:true,willReadFrequently:true}).getImageData(0,0,64,48).data);
  getPlan(p);const value=fn(rgba);need(value===undefined,"source consumer must complete synchronously without return value");getPlan(p);
 }
 function alphaAt(p,x,y){getPlan(p);const a=motion.sourceAlpha(p.key),[l,t,w,h]=PUPPY_BOX;return rasterAlphaAt(a,(x-l)*64/w,(y-t)*48/h);}
 function refreshFrameWitness(){gate();if(!latest)return null;const effect=latest.effect,frameEpoch=epoch,frameLease=lease;
  puppyFrameWitnesses.set(effect,{owner:()=>api,depth,live:()=>!disposed&&!hidden()&&lease===frameLease&&epoch===frameEpoch&&lease.live()&&ownsEffect(effect)});return effect;
 }
 function frameEffect(){gate();need(latest&&ownsHeldPuppyEffect(latest.effect,latest.revision,latest.t,latest.state.reduced),"missing current puppy frame witness");return latest.effect;}
 function park(){invalidate();}
 function dispose(){if(disposed)return;detach();disposed=true;latest=null;}
 const rasterPort=F({owns:ownsEffect,plan,alpha(p){getPlan(p);need(p.requiresAlpha,"Puppy alpha requested without original overlap");return Uint8Array.from(motion.sourceAlpha(p.key));},live(p){try{getPlan(p);return true;}catch{return false;}},write(p,gl,texture,beforeTransfer){getPlan(p);const raster=motion.sourceRaster(p.key);need(raster.width===64&&raster.height===48&&typeof beforeTransfer==="function","exact raster transfer");getPlan(p);beforeTransfer();getPlan(p);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);try{gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texSubImage2D(gl.TEXTURE_2D,0,1364,2505,gl.RGBA,gl.UNSIGNED_BYTE,raster);}finally{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);}getPlan(p);}});rasterPorts.add(rasterPort);
 const api=F({rasterPort,bind,detach,advance,hit,click,ownsEffect,frameEffect,refreshFrameWitness,labPointerAdmission,plan,consume,alphaAt,park,dispose,
  snapshot:()=>F({generation:lease?.generation??null,revision:latest?.revision??null,frame:latest?.state??null,source:immutable(structuredClone(motion.snapshot())),disposed})});return api;
}

// Source-only trusted pointer arm. The future runtime adapter must call
// down AFTER its original shared pointer move and BEFORE primary routes,
// and pass only its verified trusted normalized events. No move/up rehit.
const same=(a,e)=>a&&a.pointerId===e.pointerId&&a.pointerType===e.pointerType&&e.button===0;
// Source-only adapter contract: accepted flags come exclusively from trusted runtime ingress, not DOM event shape.
const trusted=e=>e?.accepted===true&&Number.isInteger(e.pointerId)&&typeof e.pointerType==="string"&&e.pointerType.length>0;
const timely=(a,e)=>Number.isFinite(e.inputTime)&&Number.isFinite(e.receivedAt)&&e.inputTime>=a.upAt&&e.inputTime-a.upAt<=500&&e.receivedAt>=a.upReceived&&e.receivedAt-a.upReceived<=500;
export function createPuppyClickArm(owner,{blocked=()=>false,hidden=()=>document.hidden}={}){
 let arm=null,closed=false;
 const clear=()=>{arm=null;};
 function unavailable(){if(closed||blocked()||hidden()){clear();return true;}return false;}
 function down(e,p){
  if(unavailable()||!trusted(e)||e.type!=="pointerdown"||e.primaryAccepted!==true||e.button!==0)return false;
  if(arm&&(e.pointerId!==arm.pointerId||e.pointerType!==arm.pointerType))return false;
  clear();if(!owner.hit(p))return false;
  arm={pointerId:e.pointerId,pointerType:e.pointerType,up:false,implicitLeave:false};return true;
 }
 function move(e){if(unavailable()||!trusted(e)||e.type!=="pointermove")return;if(arm?.implicitLeave&&e.pointerId===arm.pointerId&&e.pointerType===arm.pointerType)clear();} // no current alpha probing
 function up(e){if(unavailable()||!trusted(e)||e.type!=="pointerup"||e.primaryAccepted!==true||!same(arm,e))return;if(arm.implicitLeave){clear();return;}arm.up=true;arm.upAt=e.inputTime;arm.upReceived=e.receivedAt;}
 function leave(e){
  if(unavailable()||!arm)return;
  // Original mouse leave does not itself re-hit the dog. Preserve bounded
  // direct-touch completion authority after the implicit leave.
  if((arm.pointerType==="touch"||arm.pointerType==="pen")&&arm.up&&trusted(e)&&e.type==="pointerleave"&&e.pointerId===arm.pointerId&&e.pointerType===arm.pointerType&&(e.button===-1||e.button===0)&&e.buttons===0&&e.noRelatedTarget&&timely(arm,e))arm.implicitLeave=true;
 }
 function click(e,p,t,reduced){
  if(unavailable())return F({consumed:false,accepted:false});
  const a=arm;
  if(!a||!trusted(e)||e.type!=="click"||!same(a,e))return F({consumed:false,accepted:false});
  clear();
  // Original down-route was consumed even if the click no longer hits;
  // never fall through to another primary source action.
  if(!a.up||!timely(a,e))return F({consumed:true,accepted:false});
  return F({consumed:true,accepted:owner.click(p,t,reduced)});
 }
 return F({down,move,up,leave,click,cancel:clear,clear,dispose(){closed=true;clear();},armed:()=>!!arm});
}
