// Native desk-chair port of exact frozen c75 motion and compact atlas.
// No new model, sprite fade/replacement, Canvas, GPU target, RAF or texture
// uploads are necessary: the original upholstery was baked into 96 headings
// of one rear/front atlas. Browser GPU pixel parity remains to qualify.
import {createDeskMotion} from "./desk-motion.js";
import {DESK_ATLAS,deskFrame,deskCompactDraw} from "./desk-atlas.js";
import {FLIGHT_ATLAS,drawHeading} from "./player-atlas.js";
import {spriteTokens,createSpriteRecorder,rectQuad} from "./gpu-command-stream.js";
import {spriteHit} from "./sprite-hit.js";
import {kitchenAvatarBand} from "./kitchen-gpu-scene.js";
const freeze=Object.freeze;
export const DESK_NATIVE_BOX=freeze([945.125,361.984375,96.71875,106.984375]);
export const DESK_TEXTURES=freeze({deskCompact:freeze([2048,1212]),playerCompact:freeze([1536,715])});
export const DESK_TEXTURE_SHA="8e20eeb62b1c415ca71945fbea0e67e06c862a08d15a0cc51222b2b01c8ca743";
export const DESK_MASK_SHA="7c7392247f3523793151d2573323740278be735a192ebf97581069c9888aacdf";
export const DESK_PLAYER_SHA="d7d1c69c335ebcbf88492f5157c69a919bb04028404efef59608b16ce9994c4f";
export const DESK_EFFECT_SLOT="effect:desk-chair-model";
export const DESK_OCCLUDED_SLOT="hook:occluded-desk-front";
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const finitePoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const check=(p,e)=>{if(!p)throw Error(e);};
const inside=(e,size,full)=>{const c=e?.cell,o=e?.offset;
 return Array.isArray(c)&&c.length===4&&c.every(Number.isInteger)&&finitePoint(o)&&o.every(Number.isInteger)&&c[0]>=0&&c[1]>=0&&c[2]>0&&c[3]>0&&c[0]+c[2]<=size[0]&&c[1]+c[3]<=size[1]&&o[0]>=0&&o[1]>=0&&o[0]+c[2]<=full[0]&&o[1]+c[3]<=full[1];
};
// Validate exact known c75 map/source lock and atlas geometry before any
// pose/command construction. Byte hashes are independently checked by the
// canonical native asset registry, not by trusting a caller-provided flag.
export function validateNativeDesk(map,textureSizes,hitMask){
 check(map?.desk===true&&same(map.boxes["desk-chair-model"],DESK_NATIVE_BOX),"Wrong frozen c75 desk map");
 const chair=map.deskCompact,player=map.playerCompact;
 check(chair?.sha256===DESK_TEXTURE_SHA&&same(chair.size,DESK_TEXTURES.deskCompact)&&same(textureSizes?.deskCompact,chair.size),"Unpinned c75 desk model texture");
 check(player?.sha256===DESK_PLAYER_SHA&&same(player.size,DESK_TEXTURES.playerCompact)&&same(textureSizes?.playerCompact,player.size),"Unpinned c75 rider texture");
 check(chair.sourceHashes?.rear==="de05e3bb953c11329516cd5ac674e18361a6d114f3f354b6dca74dec259774bf"&&chair.sourceHashes?.front==="6ffdc791fd0363b2761263efc1d50ca0e41f6b1f44226f245923db4e63d9f2f5","Wrong authored rear/front source");
 check(player.sourceHashes?.headings==="794549a8567d274545fd3f1d18a26bc82754d3ccd0552ae6bb53b3d80e8bd51c"&&player.sourceHashes?.seated==="9e1215b9e76d34df91182848c3755182861a1e32d1a18151bebba13be1f768ed","Wrong original rider sources");
 for(const side of ["rear","front"])check(chair.entries?.[side]?.length===DESK_ATLAS.count&&chair.entries[side].every(e=>inside(e,chair.size,[DESK_ATLAS.sourceWidth,DESK_ATLAS.sourceHeight])),"Invalid chair compact "+side);
 for(const pose of ["headings","seated"])check(player.entries?.[pose]?.length===FLIGHT_ATLAS.headings*2&&player.entries[pose].every(e=>inside(e,player.size,[FLIGHT_ATLAS.cellW,FLIGHT_ATLAS.cellH])),"Invalid rider compact "+pose);
 check(hitMask instanceof Uint8Array&&hitMask.length===DESK_ATLAS.sourceWidth*DESK_ATLAS.sourceHeight,"Exact c75 desk hit mask required");
}
const sprite=(key,source,dest)=>freeze({key,source:freeze([...source]),quad:freeze(rectQuad(dest)),alpha:1,parentLocal:null});
function commandFrozen(c){return freeze({...c,source:freeze([...c.source]),quad:freeze([...c.quad]),parentLocal:c.parentLocal?freeze([...c.parentLocal]):null});}
function copyPose(p){return p?freeze({...p,point:freeze([...p.point]),scale:freeze([...p.scale])}):null;}
const inactive=reason=>freeze({commands:freeze([]),inactive:reason});
const emission=commands=>freeze({commands:freeze(commands)});
export function createNativeDeskRenderer(map,{bandForPoint=p=>kitchenAvatarBand(map,p)}={}){
 const tokens=spriteTokens(DESK_TEXTURES),modelCache={rear:[],front:[]};let lastBandPoint=null,lastBand="front";
 // A caller may supply the shared native avatar band resolver; default is
 // exact existing c75 behind() geometry, not a new desk-specific guess.
 function model(side,angle){
  check(side==="rear"||side==="front","Invalid desk atlas side");const index=deskFrame(angle);
  if(!modelCache[side][index]){const d=deskCompactDraw(map.deskCompact.entries[side][index],map.boxes["desk-chair-model"]);modelCache[side][index]=sprite("deskCompact",d.source,d.dest);}
  return modelCache[side][index];
 }
 function rider(p,t,reduced){
  const r=createSpriteRecorder(tokens),[x,y]=p.point;
  r.save();r.translate(x,y);r.scale(...p.scale);r.translate(-x,-y);
  drawHeading(r,{atlas:tokens.playerCompact,compactEntries:map.playerCompact.entries[p.seated?"seated":"headings"]},p.point,p.heading,t,!reduced);
  r.restore();return freeze(r.finish().map(commandFrozen));
 }
 function frame(snapshot,{t,reduced,menuOpen=false}){
  const pose=copyPose(snapshot.pose),angle=snapshot.angle;
  check(Number.isFinite(angle)&&Number.isFinite(t),"Invalid authored desk pose");
  const rear=model("rear",angle),front=model("front",angle),occlude=!!pose?.occlude;
  const visibleRider=pose&&!menuOpen?rider(pose,t,reduced):freeze([]);
  if(pose&&(!lastBandPoint||lastBandPoint[0]!==pose.point[0]||lastBandPoint[1]!==pose.point[1])){lastBandPoint=pose.point;lastBand=bandForPoint(pose.point);}
  const band=pose?lastBand:"front";
  check(["tree","sofa","table","rails","front"].includes(band),"Wrong native avatar painter band");
  // Exact c75 world.js: rear always in base effect, front in same effect
  // only for non-occluded pose; seated rider then foreground front at
  // occluded-desk-front hook after ordinary global avatar/front.
  const chair=emission(occlude?[rear]:[rear,front]);
  const occluded=occlude?emission([...visibleRider,front]):inactive("original-desk-foreground-not-occluding");
  return freeze({t,reduced,menuOpen,angle,omega:snapshot.omega,coasting:snapshot.coasting,frameIndex:deskFrame(angle),pose,band,
   deskOwnsAvatar:!!pose,rider:visibleRider,slots:freeze({[DESK_EFFECT_SLOT]:chair,[DESK_OCCLUDED_SLOT]:occluded})});
 }
 return freeze({frame,model});
}
// Shared global avatar owner consumes this precomputed fragment. Null means
// desk does not own avatar; do not substitute an empty ordinary avatar.
export function deskAvatarEmission(frame,band){
 if(!frame?.deskOwnsAvatar)return null;
 if(frame.menuOpen)return inactive("original-menu-suppresses-desk-rider");
 if(frame.pose.occlude)return inactive("desk-rider-owned-by-occluded-front-hook");
 if(frame.band!==band)return inactive("desk-rider-in-other-painter-band");
 return emission([...frame.rider]);
}
// Original sitDesk captures pre-pointer pose/point priority and only reuses
// travel within 140 ms. Caller passes shared pointer/facing snapshot, not a
// second independently advancing heading/controller.
export function resolveDeskActionInputs({previous,anchor,heading,travel,lastTravelAt,t,reduced}){
 check(previous&&finitePoint(anchor)&&Number.isFinite(heading)&&finitePoint(travel)&&Number.isFinite(t)&&Number.isFinite(lastTravelAt)&&lastTravelAt<=t,"Missing shared source desk pointer state");
 const point=previous.deskPose?.point??previous.sipPose?.point??previous.petPose?.point??previous.player??anchor;
 check(finitePoint(point),"Missing original desk landing origin");
 return {point:[...point],anchor:[...anchor],heading,t,travel:t-lastTravelAt<.14?[...travel]:[0,0],reduced:!!reduced};
}
export function createNativeDeskController(map,{textureSizes,hitMask,capabilities,bandForPoint}={}){
 validateNativeDesk(map,textureSizes,hitMask);
 check(new Set(capabilities).has("sprite"),"HOLD native desk sprite capability unavailable");
 const motion=createDeskMotion(),renderer=createNativeDeskRenderer(map,{bandForPoint});let latest=null,lastTime=null;
 function visibleTime(t){check(Number.isFinite(t)&&t>=0&&(lastTime===null||t>=lastTime),"Invalid desk shared clock");lastTime=t;}
 function start(input){
  const a=resolveDeskActionInputs(input);visibleTime(a.t);
  return motion.start(a.point,a.heading,a.t,a.travel,a.reduced,a.anchor);
 }
 function move(point,t,reduced=false){visibleTime(t);check(finitePoint(point),"Invalid shared desk target");motion.move(point,t,reduced);}
 function detach(t){visibleTime(t);motion.detach(t);}
 function advance(clock,{menuOpen=false}={}){
  check(clock.visible===true,"Hidden desk source update");visibleTime(clock.t);
  motion.update(clock.t);latest=renderer.frame(motion.snapshot(),{t:clock.t,reduced:clock.reduced,menuOpen});return latest;
 }
 return freeze({start,move,detach,advance,hit:(p,unit)=>{check(finitePoint(p)&&Number.isFinite(unit)&&unit>0,"Invalid shared desk hit point/unit");return spriteHit(hitMask,[159,161],map.boxes["desk-chair-model"],p,unit);},
  get frame(){return latest;},get active(){return motion.active;},snapshot:()=>latest});
}
// Full native assembly binds both exact desk paint slots to this owner; the
// global avatar owner reads its already-advanced deskAvatarEmission fragment.
// The base keyboard remains original frozen artwork; original monitor route
// handles monitor/keyboard hit separately and must retain source precedence.
export function nativeDeskBindings(owner="desk-chair"){
 return freeze({
  effect:freeze({owner,requires:freeze(["sprite"]),assetKeys:freeze(["worldMap","deskCompact","deskHit","playerCompact"]),maxCommands:2}),
  hook:freeze({owner,requires:freeze(["sprite"]),assetKeys:freeze(["worldMap","deskCompact","depthBytes","playerCompact"]),maxCommands:2}),
  route:freeze({owner,assetKeys:freeze(["worldMap","deskHit"])}),
 });
}
export function createDeskRoomOwner({map,assets,capabilities,sharedAvatar,bandForPoint}){
 check(sharedAvatar&&typeof sharedAvatar.actionInputs==="function"&&typeof sharedAvatar.menuOpen==="function"&&typeof sharedAvatar.leaveCat==="function"&&typeof sharedAvatar.stopMug==="function","Desk requires original shared pointer/seat owner callbacks");
 check(typeof bandForPoint==="function","Desk requires shared exact c75 avatar band resolver");
 const controller=createNativeDeskController(map,{textureSizes:assets.textureSizes,hitMask:assets.bytes("deskHit"),capabilities,bandForPoint});
 function advance(ctx){controller.advance(ctx.clock,{menuOpen:!!sharedAvatar.menuOpen(ctx)});}
 return freeze({initialize:advance,advance,snapshot:()=>controller.frame,
  wantsFrame:()=>controller.active&&(!controller.frame?.reduced||controller.frame?.coasting||controller.frame?.pose?.kind!=="settled"),
  // Called by single shared pointer owner on native movement/other actions.
  move:(point,clock)=>controller.move(point,clock.t,clock.reduced),detach:clock=>controller.detach(clock.t),
  avatar:band=>deskAvatarEmission(controller.frame,band),
  hit:(route,p,ctx)=>route==="desk"&&controller.hit(p.point,p.unit)?"desk-chair-model":null,
  activate(route,target,p,ctx){
   if(route!=="desk"||target!=="desk-chair-model")return false;
   const a=sharedAvatar.actionInputs(ctx,p);
   const accepted=controller.start({...a,anchor:p.point,t:ctx.clock.t,reduced:ctx.clock.reduced});
   if(accepted){sharedAvatar.leaveCat(ctx);sharedAvatar.stopMug(ctx);}
   return accepted;
  }
 });
}
