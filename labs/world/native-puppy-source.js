// Source-only puppy ownership contract. No GL writes, no actual route or
// renderer selection. Preserve the original single 64x48 authored raster.
import {createPuppyMotion,PUPPY_RASTER,puppyPointInBox,rasterAlphaAt} from "./native-small-motion.js";
import {PUPPY_SOURCE_CAP,PUPPY_SOURCE_SHA,PUPPY_ALPHA_SHA,isPuppyLeaseAuthority} from "./native-puppy-lease.js";
import {playerBounds} from "./player-atlas.js";
import {activeDepth} from "./depth-occlusion.js";
import {frontGap} from "../../src/engine/core/scene-space.js";
import {rectQuad} from "./gpu-command-stream.js";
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
export function createNativePuppySource({map,depth,authority,hidden=()=>document.hidden,factory}){
 const spec=map?.puppyMotion;
 need(eq(map?.boxes?.["lab-puppy"],PUPPY_BOX)&&eq(spec?.box,PUPPY_BOX)&&eq(spec?.native?.canvas,PUPPY_RASTER)&&eq(spec?.sprite?.size,[80,65])&&eq(spec?.sprite?.alphaBounds,[4,6,72,57])&&spec?.sprite?.sha256===PUPPY_SOURCE_SHA&&spec?.sprite?.alphaSha256===PUPPY_ALPHA_SHA&&spec?.source?.originalBand==="table","canonical original map/source");
 const lab=depth?.groups?.find(g=>g.id==="lab-bench");
 need(isPuppyLeaseAuthority(authority)&&validGroup(lab)&&depth.groups.flatMap(g=>g.planes).length===39,"canonical private depth/lease authority");
 let lease=null,unsubscribe=null,lastGeneration=0,disposed=false,epoch=0,latest=null;
 const effects=new WeakSet(),avatars=new WeakSet(),plans=new WeakMap();
 function gate(){need(!disposed&&!hidden()&&lease&&authority.live(lease),"hidden, detached or disposed owner");}
 const motion=createPuppyMotion(PUPPY_BOX,()=>{gate();return authority.borrow(lease);},spec.sprite.alphaBounds,{sourceAccess:true,...(factory?{factory}:{})});
 function invalidate(){motion.release();epoch++;}
 function detach(){invalidate();unsubscribe?.();unsubscribe=null;lease=null;}
 function bind(l){need(!disposed&&!hidden()&&!lease&&authority.live(l)&&l.generation>lastGeneration,"stale or hidden source binding");lease=l;lastGeneration=l.generation;
  unsubscribe=authority.subscribe(l,()=>{if(lease===l){invalidate();lease=null;unsubscribe=null;}});}
 function advance({revision,t,reduced}){
  gate();need(Number.isSafeInteger(revision)&&revision>=0&&Number.isFinite(t)&&t>=0&&typeof reduced==="boolean"&&(!latest||revision>latest.revision&&t>=latest.t),"shared monotonic source clock");
  const source=motion.update(t,reduced);
  const state=immutable({revision,t,reduced,pose:{...source.pose},serial:source.serial,key:source.key});
  const effect=immutable({kind:"native-owned-puppy-raster",key:"puppy-raster",painterBand:"table",revision,state,source:[0,0,64,48],quad:rectQuad(PUPPY_BOX),alpha:1,parentLocal:null});
  effects.add(effect);latest={revision,t,state,effect};return effect;
 }
 const hit=p=>{gate();need(latest&&point(p),"uninitialized or invalid original hit");return motion.hit(p);};
 const click=(p,t,reduced)=>{gate();need(latest&&point(p)&&Number.isFinite(t)&&t>=latest.t&&typeof reduced==="boolean","invalid click clock");return motion.click(p,t,reduced);};
 function ownsEffect(e){return !!latest&&e===latest.effect&&effects.has(e)&&Object.isFrozen(e)&&Object.isFrozen(e.state);}
 function avatarFlag(){gate();need(latest,"missing original source frame");return F({revision:latest.revision,key:latest.state.key});}
 // Seal only the FINAL immutable shared ordinary avatar group (after the
 // existing structuredClone build). A structural copy is not authority.
 function sealAvatar(group,effect){
  gate();need(ownsEffect(effect)&&group?.kind==="avatar-depth"&&Object.isFrozen(group)&&Object.isFrozen(group.flags)&&Object.isFrozen(group.flags.puppy)&&point(group.point)&&Number.isFinite(group.unit)&&group.unit>0&&typeof group.multi==="boolean"&&typeof group.flags.skipDesk==="boolean"&&typeof group.flags.skipBag==="boolean"&&eq(group.flags.puppy,avatarFlag())&&Object.isFrozen(group.commands)&&group.commands.every(c=>Object.isFrozen(c))&&group.commands.filter(c=>c.key==="playerCompact").length===1,"foreign or mutable final avatar group");
  avatars.add(group);return group;
 }
 function ownsAvatar(g,e){return ownsEffect(e)&&avatars.has(g)&&eq(g.flags.puppy,{revision:e.revision,key:e.state.key});}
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
  return F({labActive:d.labActive,needsAlpha:d.needsAlpha,admitted:d.labActive&&!locatorEligible&&!!latest});
 }
 function plan(effect,group=null){
  gate();need(ownsEffect(effect)&&(!group||ownsAvatar(group,effect)),"unsealed or stale frame identity");
  const d=group?geometry(group.point,group.unit,group.flags):null;
  const metadata=F({generation:lease.generation,revision:effect.revision,key:effect.state.key,requiresAlpha:!!d?.needsAlpha,rasterBytes:12288,depthBytes:d?.needsAlpha?3072:0});
  plans.set(metadata,{effect,group,epoch,d});return metadata;
 }
 function getPlan(p){gate();const q=plans.get(p);need(q&&q.epoch===epoch&&p.generation===lease.generation&&ownsEffect(q.effect)&&(!q.group||ownsAvatar(q.group,q.effect)),"foreign or stale private raster plan");return q;}
 function color(p){getPlan(p);return motion.sourceRaster(p.key);}
 function alpha(p){const q=getPlan(p);need(q.d?.needsAlpha,"alpha only on exact active dynamic overlap");return motion.sourceAlpha(p.key);}
 // Original dynamic sampler uses world inverse before rasterAlphaAt, not
 // the algebraically similar immutable plane affine (rounding differs).
 function alphaSampler(p){const q=getPlan(p),a=alpha(p),[l,t,w,h]=PUPPY_BOX;return (x,y)=>{need(!disposed&&!hidden()&&q.epoch===epoch&&latest?.effect===q.effect&&lease?.generation===p.generation,"stale private alpha sampler");return rasterAlphaAt(a,(x-l)*64/w,(y-t)*48/h);};}
 function alphaAt(p,x,y){return alphaSampler(p)(x,y);}
 function park(){invalidate();}
 function dispose(){if(disposed)return;detach();disposed=true;latest=null;}
 return F({bind,detach,advance,hit,click,avatarFlag,ownsEffect,sealAvatar,ownsAvatar,labPointerAdmission,plan,color,alpha,alphaSampler,alphaAt,park,dispose,
  snapshot:()=>F({generation:lease?.generation??null,revision:latest?.revision??null,frame:latest?.state??null,source:immutable(structuredClone(motion.snapshot())),disposed})});
}

// Source-only trusted pointer arm. The future runtime adapter must call
// down AFTER its original shared pointer move and BEFORE primary routes,
// and pass only its verified trusted normalized events. No move/up rehit.
const same=(a,e)=>a&&a.pointerId===e.pointerId&&a.pointerType===e.pointerType&&e.button===0;
const trusted=e=>e?.isTrusted===true&&Number.isInteger(e.pointerId)&&typeof e.pointerType==="string"&&e.pointerType.length>0;
const timely=(a,e)=>Number.isFinite(e.inputTime)&&Number.isFinite(e.receivedAt)&&e.inputTime>=a.upAt&&e.inputTime-a.upAt<=500&&e.receivedAt>=a.upReceived&&e.receivedAt-a.upReceived<=500;
export function createPuppyClickArm(owner,{blocked=()=>false,hidden=()=>document.hidden}={}){
 let arm=null,closed=false;
 const clear=()=>{arm=null;};
 function unavailable(){if(closed||blocked()||hidden()){clear();return true;}return false;}
 function down(e,p){
  clear();if(unavailable()||!trusted(e)||e.type!=="pointerdown"||e.isPrimary===false||e.button!==0||!owner.hit(p))return false;
  arm={pointerId:e.pointerId,pointerType:e.pointerType,up:false,implicitLeave:false};return true;
 }
 function move(e){if(unavailable())return;if(arm?.implicitLeave)clear();} // no current alpha probing
 function up(e){if(unavailable())return;if(!trusted(e)||e.type!=="pointerup"||!same(arm,e)||arm.implicitLeave){clear();return;}arm.up=true;arm.upAt=e.inputTime;arm.upReceived=e.receivedAt;}
 function leave(e){
  if(unavailable()||!arm)return;
  // Original mouse leave does not itself re-hit the dog. Preserve bounded
  // direct-touch completion authority after the implicit leave.
  if((arm.pointerType==="touch"||arm.pointerType==="pen")&&arm.up&&trusted(e)&&e.type==="pointerleave"&&e.pointerId===arm.pointerId&&e.pointerType===arm.pointerType&&(e.button===-1||e.button===0)&&e.buttons===0&&e.noRelatedTarget&&timely(arm,e))arm.implicitLeave=true;
 }
 function click(e,p,t,reduced){
  if(unavailable())return F({consumed:false,accepted:false});
  const a=arm;clear();
  if(!a)return F({consumed:false,accepted:false});
  // Original down-route was consumed even if the click no longer hits;
  // never fall through to another primary source action.
  if(!trusted(e)||e.type!=="click"||!a.up||!same(a,e)||a.implicitLeave&&!timely(a,e))return F({consumed:true,accepted:false});
  return F({consumed:true,accepted:owner.click(p,t,reduced)});
 }
 return F({down,move,up,leave,click,cancel:clear,clear,dispose(){closed=true;clear();},armed:()=>!!arm});
}
