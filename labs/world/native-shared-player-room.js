// Single native world pointer/seat owner. Composes original controllers,
// not scoped kitchen/lounging fixtures (which each have private players).
// Held rendering slots remain explicit; this is not a complete world entry.
import {createPlayerHeading,drawHeading} from "./player-atlas.js";
import {createWorldDrive,paintDriveAvatar,paintDriveShadow} from "./player-drive.js";
import {createLoungeCat,petGeometry} from "./lounge-cat.js";
import {mugs,mugPose} from "./mug-motion.js";
import {cushionAt,beanbagSeat,seats} from "../../src/player/interactions/seats.js";
import {sourceKeyboardSeat,NATIVE_LOUNGE_KEYBOARD_TARGETS} from "./native-media-keyboard-focus.js";
import {spriteHit} from "./sprite-hit.js";
import {createNativeDeskController,deskAvatarEmission,DESK_EFFECT_SLOT,DESK_OCCLUDED_SLOT} from "./native-desk-provider.js";
import {createSceneGeometry} from "../../src/engine/scene/placement-data.js";
import {frontGap} from "../../src/engine/core/scene-space.js";
import {puppyDepthNeeded} from "./native-puppy-depth-geometry.js";
import {prepareDepthOcclusion,activeDepth} from "./depth-occlusion.js";
import {createSpriteRecorder,spriteTokens} from "./gpu-command-stream.js";
import {drawTrimmed} from "./trimmed-atlas.js";
import {stoolCell} from "./stool-atlas.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {createNativePlayerExhaust,exhaustCommands,EXHAUST_CAP} from "./native-player-exhaust.js";
const check=(v,m)=>{if(!v)throw Error(m);};
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const clone=x=>x==null?x:structuredClone(x);
function deepFreeze(v){if(v&&typeof v==="object"&&!Object.isFrozen(v)){for(const x of Object.values(v))deepFreeze(x);Object.freeze(v);}return v;}
const freeze=v=>deepFreeze(clone(v));
const inside=([l,t,r,b],[x,y])=>x>=l&&x<=r&&y>=t&&y<=b;
const row=commands=>({commands});
const inactive=reason=>({commands:[],inactive:reason});
const held=reason=>({held:reason});
export const SHARED_PLAYER_EFFECTS=Object.freeze(["desk-chair-model","beanbag","coffee-table","cat","cat-dreams","stool-0","stool-1","stool-2"]);
export const SHARED_PLAYER_HOOKS=Object.freeze(["avatar","avatar-locator","occluded-desk-front"]);
export const SHARED_PLAYER_ROUTES=Object.freeze(["desk","mugs","cat","lounge-seats"]);
export const SHARED_PLAYER_MASKS=Object.freeze(["desk","cat","coffee-table","sofa","lounge-books","lounge-beanbag","lounge-wii-console","reading-chair","stool-0","stool-1","stool-2"]);
const visibleOrigin=b=>b.deskPose?.point??b.sipPose?.point??b.petPose?.point??b.player;
// Original visual support plus bounded, scale-independent click tolerance.
// The input mask stays read-only and the authored box is not enlarged.
export function wiiAffordanceMask(mask,size,box){
 const [w,h]=size,[,,bw,bh]=box;
 check(mask instanceof Uint8Array&&Number.isSafeInteger(w)&&Number.isSafeInteger(h)&&w>0&&h>0&&mask.length===w*h&&bw>0&&bh>0,"Wii authored hit metadata");
 const out=new Uint8Array(mask),rx=Math.min(w-1,Math.ceil(8*w/bw)),ry=Math.min(h-1,Math.ceil(8*h/bh));
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(mask[y*w+x]){
  for(let b=Math.max(0,y-ry);b<=Math.min(h-1,y+ry);b++)for(let a=Math.max(0,x-rx);a<=Math.min(w-1,x+rx);a++){
   const dx=(a-x)*bw/w,dy=(b-y)*bh/h;
   if(dx*dx+dy*dy<=64)out[b*w+a]=1;
  }
 }
 return out;
}
// Exact source lounge-seats.js priority and geometry, no DOM button
// creation and no controller call during hit. Same mask owner used for act.
export function createSharedSeatResolver(map,masks,{includeOriginalSeatActions=false}={}){
 function hit(id,p,u){
  const m=id==="cat"?{size:map.catSprite.size,box:map.boxes.cat}:map.mediaMasks[id];
  return spriteHit(masks[id],m.size,m.box,p,u);
 }
 for(const id of SHARED_PLAYER_MASKS.filter(x=>x!=="desk")){
  const m=id==="cat"?{size:map.catSprite.size}:map.mediaMasks[id];
  check(m&&masks[id] instanceof Uint8Array&&masks[id].length===m.size[0]*m.size[1],"Exact source seat mask "+id);
 }
 // The tiny authored Wii alpha mask covers the opaque console, not a
 // comfortable interaction footprint. Dilate within its existing box once,
 // by eight world units; keep every other original hit/priority unchanged.
 // This is a hit-only affordance, never a sprite translation or depth mask.
 const wiiMeta=map.mediaMasks["lounge-wii-console"],wiiRaw=masks["lounge-wii-console"];
 const wiiClickMask=includeOriginalSeatActions?wiiAffordanceMask(wiiRaw,wiiMeta.size,wiiMeta.box):wiiRaw;
 const wiiHit=(p,u)=>spriteHit(wiiClickMask,wiiMeta.size,wiiMeta.box,p,u);
 return Object.freeze({
  hit,
  mug(p,u){return mugs.find(m=>inside(m.box,p)&&hit("coffee-table",p,u))??null;},
  seat(p,u){
   for(const s of map.stools??[]){const place={...s.seat,kitchenStool:s.i};if(inside(place.area,p)&&hit("stool-"+s.i,p,u))return {id:"stool-"+s.i,place,before:true};}
   if(map.gardenSeat&&inside(seats[3].area,p)&&(includeOriginalSeatActions||hit("reading-chair",p,u)))return {id:"greenhouse",place:seats[3],before:true};
   if(wiiHit(p,u))return {id:"wii"};
   if(inside(beanbagSeat.area,p)&&hit("lounge-beanbag",p,u))return {id:"beanbag",place:beanbagSeat,before:false};
   if(hit("sofa",p,u)&&!hit("coffee-table",p,u)&&!hit("lounge-books",p,u))return {id:"sofa",place:cushionAt(...p),before:false};
   return null;
  }
 });
}
// Exact kitchenAvatarBand math, immutable geometry built once per world.
export function createSharedBandResolver(map){
 const {depthGroups,railPaths}=createSceneGeometry(false);
 const objects=[["blossom-tree",map.boxes["blossom-sway"],"tree"],["sofa",map.boxes.sofa,"sofa"],["coffee-table",map.boxes["coffee-table"],"table"]].map(([id,box,band])=>({box,band,front:depthGroups.find(g=>g.ids[0]===id).front}));
 const rails=railPaths.filter(r=>r.id.startsWith("stair-rail"));
 return p=>{
  if(!p)return "front";const [x,y]=p;
  for(const {box,band,front} of objects){const [l,t,w,h]=box;if(x<l-18||x>l+w+18||y<t||y>t+h+30)continue;if(frontGap(box,front,x,y)>0)return band;}
  for(const {paths} of rails)for(const path of paths)for(let i=1;i<path.length;i++){const [a,b]=path[i-1],[c,d]=path[i],u=Math.max(0,Math.min(1,(x-a)/(c-a||1))),gap=b+(d-b)*u-y;if(Math.abs(a+(c-a)*u-x)<17&&gap>0&&gap<60)return "rails";}
  return "front";
 };
}
export function createSharedPlayerRoom({map,assets,capabilities,roomId="player-room",bandForPoint=createSharedBandResolver(map),
 unitFromContext=ctx=>ctx.view.unit,clearKeys=()=>{},libraryPointer=()=>{},wakeWii=()=>{},renderSpecial=null,staticTreeMask=null,typedWiiProps=null,includePlayerExhaust=false,includeLabPuppy=false,continuousCustomPointer=false,includeOriginalSeatActions=false}){
 check(map?.cat&&map?.mugs&&map?.desk&&map?.loungeSeats&&map?.playerCompact,"Exact shared c75 world required");
 check(["sprite","shape","avatar-depth"].every(k=>capabilities.includes(k)),"Shared ordinary player capabilities held");
 check(!typedWiiProps||typeof typedWiiProps==="function"&&capabilities.includes("native-owned-typed-lounge-gesture-source"),"Explicit typed Wii source held");
 const masks=Object.fromEntries(SHARED_PLAYER_MASKS.map(k=>[k,assets.bytes(k+"Hit")]));
 const targets=createSharedSeatResolver(map,masks,{includeOriginalSeatActions}),heading=createPlayerHeading(),seat=createLoungeCat(map.boxes.cat),drive=createWorldDrive(map),
  desk=createNativeDeskController(map,{textureSizes:assets.textureSizes,hitMask:masks.desk,capabilities,bandForPoint}),
  depth=prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes"));
 const tokens=spriteTokens(assets.textureSizes),sprites={...tokens},floor={polygons:drive.surfaces.map(([,p])=>p)};
 for(const k of ["headings","seated"])sprites[k]={atlas:tokens.playerCompact,compactEntries:map.playerCompact.entries[k]};
 const exhaust=includePlayerExhaust?createNativePlayerExhaust(drive.receiver):null;
 check(!exhaust||capabilities.includes(EXHAUST_CAP),"Original floor exhaust capability unavailable");
 let trailInput=null;
 function parkTransientEffects(){if(!exhaust)return;exhaust.reset();trailInput=null;}
 const plan=createNativeScenePlan(map),owned=plan.filter(s=>SHARED_PLAYER_EFFECTS.includes(s.id)||SHARED_PLAYER_HOOKS.includes(s.id));
 let player=null,petPose=null,sipPose=null,deskPose=null,mug=null,overlay=null,lastTravelAt=-100,lastT=null,lastRevision=null,latest=null;
 let advances=0,revisionActions=0,wiiWake=0;
 const unit=ctx=>{const u=unitFromContext(ctx);check(Number.isFinite(u)&&u>0,"Missing actual shared CSS world unit");return u;};
 function time(ctx){const c=ctx?.clock;check(c?.visible===true&&Number.isFinite(c.t)&&c.t>=0&&(lastT===null||c.t>=lastT),"Hidden or stale shared player event");return c;}
 function captureBefore(ctx){time(ctx);return freeze({player,petPose,sipPose,deskPose});}
 function pointer(e,p,ctx){
  const c=time(ctx);if(overlay)return false;
  if(!p){parkTransientEffects();libraryPointer(-1,-1);if(!sipPose)player=null;return true;}
  check(point(p.point)&&Number.isFinite(p.unit)&&p.unit>0,"Invalid shared pointer");
  const next=p.point;
  if(exhaust&&e.type==="pointermove")trailInput={ms:e.receivedAt,mouse:e.pointerType==="mouse"};
  if(e.type==="pointermove"&&mug&&Math.hypot(next[0]-mug.mug.center[0],next[1]-mug.mug.center[1])*p.unit<19)return true;
  mug=null;
  if(player){const dx=next[0]-player[0],dy=next[1]-player[1];heading.steer(dx,dy);if(Math.hypot(dx,dy)>0)lastTravelAt=c.t;}
  player=[...next];libraryPointer(...next);seat.move(next,c.t,c.reduced,p.unit);desk.move(next,c.t,c.reduced);return true;
 }
 function hit(route,p,ctx){
  time(ctx);if(overlay)return null;
  const q=p.point,u=p.unit;check(point(q)&&Number.isFinite(u)&&u>0,"Invalid source shared hit");
  if(route==="desk")return desk.hit(q,u)?"desk-chair-model":null;
  if(route==="mugs"){const m=targets.mug(q,u);return m?"mug-"+m.name:null;}
  if(route==="cat")return targets.hit("cat",q,u)?"cat":null;
  if(route==="lounge-seats")return targets.seat(q,u)?.id??null;
  return null;
 }
 function activate(route,target,p,ctx){
  const c=time(ctx);if(hit(route,p,ctx)!==target)return false;
  check(ctx.pointerBefore&&Object.hasOwn(ctx.pointerBefore,"player"),"HOLD pointer captureBefore contract unavailable");
  const q=p.point,before=visibleOrigin(ctx.pointerBefore)??q;
  let accepted=false;
  if(route==="desk"){
   accepted=desk.start({previous:ctx.pointerBefore,anchor:q,heading:heading.angle,travel:heading.travel,lastTravelAt,t:c.t,reduced:c.reduced});
   if(accepted){seat.leave();mug=null;}
  }else if(route==="mugs"){
   const m=targets.mug(q,p.unit);mug={mug:m,start:c.t,still:c.reduced,previous:[...before]};desk.detach(c.t);seat.leave();clearKeys();accepted=true;
  }else if(route==="cat"){desk.detach(c.t);accepted=seat.sit(q,heading.angle,c.t,c.reduced);}
  else if(route==="lounge-seats"){
   const s=targets.seat(q,p.unit);desk.detach(c.t);
   if(s.id==="wii"){accepted=seat.startWii(q,heading.angle,c.t,c.reduced);if(accepted){wakeWii();wiiWake++;}}
   else accepted=seat.sitAt(s.place,q,heading.angle,c.t,c.reduced,false,s.before?before:q);
  }
  if(accepted){parkTransientEffects();revisionActions++;}return accepted;
 }
 // The stable source registers seat focus as sitAt(place), not a pointer
 // click. The keyboard anchor is the exact authored seat origin; use the
 // previous visible player pose for landing, with no pointer state mutation.
 function activateKeyboardSeat(id,ctx){
  const c=time(ctx);if(!includeOriginalSeatActions||overlay)return false;
  const place=sourceKeyboardSeat(id,map);if(!place)return false;
  check(ctx.pointerBefore&&Object.hasOwn(ctx.pointerBefore,"player"),"Keyboard seat requires shared prior pose");
  const q=[place.x,place.y],before=visibleOrigin(ctx.pointerBefore)??q;
  let accepted=false;
  if(place.desk){
   accepted=desk.start({previous:ctx.pointerBefore,anchor:q,heading:heading.angle,travel:heading.travel,lastTravelAt,t:c.t,reduced:c.reduced});
   if(accepted)seat.leave();
  }else{
   desk.detach(c.t);
   accepted=seat.sitAt(place,q,heading.angle,c.t,c.reduced,false,before);
  }
  if(accepted){mug=null;parkTransientEffects();revisionActions++;}
  return accepted;
 }
 function activateKeyboardLounge(id,ctx){
  const c=time(ctx);if(overlay)return false;
  const target=NATIVE_LOUNGE_KEYBOARD_TARGETS.find(x=>x.id===id);if(!target||target.route==="media")return false;
  check(ctx.pointerBefore&&Object.hasOwn(ctx.pointerBefore,"player"),"Keyboard lounge requires shared prior pose");
  const q=target.point,before=visibleOrigin(ctx.pointerBefore)??q;
  if(target.route==="mugs"){
   const m=mugs.find(x=>"mug-"+x.name===id);if(!m||!map.mugs[m.name])return false;
   mug={mug:m,start:c.t,still:c.reduced,previous:[...before]};desk.detach(c.t);seat.leave();clearKeys();
  }else{
   if(!map.cat||petPose?.pet&&petPose.side==="left"&&petPose.kind!=="departing")return false;
   const place=cushionAt(412,402);desk.detach(c.t);
   if(!seat.sitAt(place,q,heading.angle,c.t,c.reduced,true,before))return false;
   mug=null;
  }
  parkTransientEffects();revisionActions++;return true;
 }
 function openOverlay(kind,ctx){
  const c=time(ctx);check(kind==="dailyDive"||kind==="mailbox","Unknown original UI overlay");
  if(overlay===kind)return false;check(!overlay,"Concurrent original overlay ownership");
  parkTransientEffects();desk.detach(c.t);libraryPointer(-1,-1);mug=null;seat.leave();clearKeys();overlay=kind;return true;
 }
 function closeOverlay(kind,ctx){time(ctx);if(overlay!==kind)return false;overlay=null;return true;}
 function resumePointer(p,ctx){time(ctx);parkTransientEffects();const q=Array.isArray(p)?p:p?.point;check(point(q),"Exact UI projected pointer required");player=[...q];}
 const uiHeading=Object.freeze({steer:(dx,dy)=>{check(overlay==="dailyDive","UI heading owner unavailable");heading.steer(dx,dy);},rest:()=>heading.rest(),
  // The shared guide's frameQueue owns its heading advance during DailyDive.
  // Runtime adapter must call once, no independent RAF.
  step:(dt,animate)=>{check(Number.isFinite(dt)&&dt>=0,"Invalid guide heading step");if(dt===0&&overlay!=="dailyDive")return heading.angle;check(overlay==="dailyDive","Invalid guide heading owner");return heading.step(dt,animate);},
  get angle(){return heading.angle;},get turning(){return heading.turning;}});
 const uiPort=Object.freeze({heading:uiHeading,release:openOverlay,close:closeOverlay,resume:resumePointer,avatarPresented:frame=>frame?.rooms?.[roomId]?.avatarPresented===true});
 function rec(fn){const g=createSpriteRecorder(tokens);fn(g);return g.finish();}
 function seatRider(f){const p=f.petPose;return rec(g=>{g.translate(...p.point);g.scale(...p.scale);g.translate(-p.point[0],-p.point[1]);drawHeading(g,p.seated||p.wii?sprites.seated:sprites.headings,p.point,p.heading,f.t,!f.reduced);});}
 function ordinary(f){
  const g=createSpriteRecorder(tokens);
  if(f.drive?.shadow)paintDriveShadow(g,f.drive.shadow,floor);
  const body=rec(r=>paintDriveAvatar(r,sprites,f.player,f.heading,f.t,!f.reduced,f.drive));
  if(f.depthActive){
   // Dynamic puppy-depth remains explicit HOLD until the actual evolving
   // mask/capability is supplied; do not pretend static lab occlusion.
   if(f.depthIds.includes("lab-bench")&&(!includeLabPuppy||!["front","rails"].includes(f.band)))return held("native dynamic puppy depth required");
   g.appendAvatarGroup({kind:"avatar-depth",point:[...f.player],unit:f.unit,multi:f.drive?.extension>.001,flags:{skipDesk:f.skipDesk,skipBag:f.skipBag,...(includeLabPuppy&&f.depthIds.includes("lab-bench")?{labPuppy:true,frameRevision:f.revision}:{})},commands:body});
   return row(g.finish());
  }
  return row([...g.finish(),...body]);
 }
 function buildSlots(f,deskFrame){
  const slots={...deskFrame.slots};
  for(const s of owned){
   if(Object.hasOwn(slots,s.key))continue;
   if(s.id==="avatar"){
    if(f.menuOpen){slots[s.key]=inactive("original guide owns player");continue;}
    if(f.deskPose){slots[s.key]=deskAvatarEmission(deskFrame,s.band);continue;}
    if(f.sipPose||f.catLayer||f.bagLayer){slots[s.key]=inactive("original special effect owns rider");continue;}
    if(!f.visiblePlayer||s.band!==f.band){slots[s.key]=inactive("original other band or no pointer");continue;}
    if(f.petPose){
     const p=f.petPose,w=p.wii,visibleProps=w&&(w.phase==="approach"||w.phase==="insert"||p.seated);
     if(visibleProps&&typedWiiProps){const q=typedWiiProps(p,f.t,f.reduced,s.band,f.revision);check(q?.complete&&q.commands?.length===1&&q.commands[0].kind==="projected-authored-gesture"&&q.commands[0].gesture==="wii"&&q.commands[0].painterBand===s.band,"Exact original typed Wii same-band prop required");slots[s.key]=row([...seatRider(f),...q.commands]);}
     else if(w&&(w.phase==="approach"||w.phase==="insert"))slots[s.key]=held("original Wii hand/disc prop provider required");
     else slots[s.key]=row(seatRider(f));
    }else slots[s.key]=ordinary(f);
   }else if(/^stool-[012]$/.test(s.id)){
    const i=Number(s.id.slice(6)),n=f.stools[i];
    slots[s.key]=row(rec(g=>drawTrimmed(g,tokens[s.id],map.stoolCompact?.[i]?.entries[n+18],stoolCell(n,map.stools[i].rasterCell),map.boxes[s.id])));
   }else if(s.id==="avatar-locator"&&f.menuOpen)slots[s.key]=inactive("original guide owns locator");
   else slots[s.key]=held("original special painter not bound: "+s.key);
  }
  // Optional independently qualified paint-only adapter consumes this
  // immutable frame, never updates the player. It may fill held slots.
  if(renderSpecial){
   const fill=renderSpecial(f,Object.freeze(Object.keys(slots).filter(k=>slots[k].held)));
   check(fill&&typeof fill==="object","Invalid shared special painter");
   for(const [k,v] of Object.entries(fill)){check(slots[k]?.held&&v&&Array.isArray(v.commands)&&(v.commands.length||typeof v.inactive==="string"),"Invalid or duplicate special painter "+k);slots[k]=v;}
  }
  // Portal flight is a presentation-only transform of the same original
  // pointer controller. No teleport, no additional pointer, no new actor
  // state or input route. The intended doorway animation is topmost just
  // like the original native player DOM, above the passage overlay.
  if(f.portalFlight&&f.visiblePlayer&&!f.menuOpen){
   const q=f.portalFlight,anchor=f.visiblePlayer,pivot=[anchor[0],anchor[1]-10];
   check(point(q.translate)&&Number.isFinite(q.scale)&&q.scale>=.06&&q.scale<=1&&Number.isFinite(q.opacity)&&q.opacity>=0&&q.opacity<=1,"Invalid admitted portal flight pose");
   for(const [k,v] of Object.entries(slots)){
    if(k.startsWith("hook:avatar/")||k.startsWith("hook:avatar-locator/")){slots[k]=inactive("original passage flight owns player body");continue;}
    const riderCommand=c=>c.key==="playerCompact"||c.kind==="avatar-depth"||c.kind==="projected-authored-gesture";
    if(!v.commands?.some(riderCommand))continue;
    const remain=v.commands.filter(c=>!riderCommand(c));slots[k]=remain.length?row(remain):inactive("original passage flight owns player body");
   }
   const flight=rec(g=>{g.translate(pivot[0]+q.translate[0],pivot[1]+q.translate[1]);g.scale(q.scale,q.scale);g.translate(-pivot[0],-pivot[1]);g.globalAlpha=q.opacity;
    if(f.ordinary)paintDriveAvatar(g,sprites,anchor,f.heading,f.t,!f.reduced,f.drive);
    else drawHeading(g,f.petPose?.seated||f.petPose?.wii?sprites.seated:sprites.headings,anchor,f.petPose?.heading??f.heading,f.t,!f.reduced);
   }).map(c=>({...c,portalFlight:true}));
   check(flight.length&&flight.filter(c=>c.key==="playerCompact").length===1&&slots["hook:avatar/front"],"Exact single original portal flight body");
   slots["hook:avatar/front"]=row(flight);
  }
  // Original CSS effect surface is above the authored scene, below the
  // ordinary front avatar. Reuse that existing final painter band once.
  if(exhaust&&f.exhaust.length){
   const k="hook:avatar/front",v=slots[k];check(v&&!v.held,"HOLD original front exhaust band");
   slots[k]=row([...exhaustCommands(f.exhaust,floor.polygons),...v.commands]);
  }
  const heldSlots=Object.keys(slots).filter(k=>slots[k].held);
  // Original translucent post-furniture locator is one repaint of the same
  // ordinary source avatar, not a second player or primary body.
  const bodies=entries=>entries.flatMap(([,v])=>v.commands??[]).flatMap(v=>v.kind==="avatar-depth"?v.commands:[v]).filter(v=>v.key==="playerCompact").length;
  const entries=Object.entries(slots),riders=bodies(entries.filter(([k])=>!k.startsWith("hook:avatar-locator/"))),locatorPasses=bodies(entries.filter(([k])=>k.startsWith("hook:avatar-locator/")));
  check(riders<=1,"Shared player emitted more than one body");
  check(locatorPasses<=1&&(!locatorPasses||f.ordinary&&!f.depthActive&&riders===1),"Invalid original translucent avatar locator repaint");
  return {slots,heldSlots,riders,...(locatorPasses?{locatorPasses}:{}),avatarPresented:!f.menuOpen&&(f.ordinary||continuousCustomPointer)&&riders===1};
 }
 function advance(ctx){
  const c=time(ctx),u=unit(ctx);check(c.revision!==lastRevision,"Duplicate shared simulation revision");
  const dt=lastT===null?0:c.t-lastT;
  const menuOpen=overlay==="dailyDive";if(!menuOpen)heading.step(dt,!c.reduced);
  petPose=seat.update(c.t);
  sipPose=null;if(mug){
   const m=mug.mug;const p=mugPose(m,map.boxes["coffee-table"],map.mediaMasks["coffee-table"].size,map.mugs[m.name].rear,c.t-mug.start,mug.still,mug.previous);
   if(p.done){mug=null;player=[...p.point];heading.set(p.heading);}else sipPose=p;
  }
  const deskFrame=desk.advance(c,{menuOpen});deskPose=deskFrame.pose;
  const wii=seat.wiiState(c.t),stools=seat.stoolPressure(c.t,c.reduced),bagScale=seat.bagScale(c.t);
  const catLayer=!!petPose&&petPose.seatKind==="sofa"&&(petPose.kind==="petting"||petPose.kind==="seated"||petPose.kind==="landing"&&petPose.seated);
  const bagLayer=!!petPose&&petPose.seatKind==="beanbag"&&petPose.seated;
  const ordinary=!!player&&!deskPose&&!sipPose&&!petPose&&!menuOpen;
  const d=drive.update(ordinary?player:null,c.t,u,!c.reduced);
  const trail=exhaust?.advance({point:ordinary?player:null,id:d?.contact,input:trailInput,t:c.t,unit:u,animate:!c.reduced});
  if(exhaust&&(!ordinary||!d?.contact||c.reduced))trailInput=null;
  const skipDesk=desk.active,skipBag=ordinary&&bagScale.some(v=>v!==1);
  const visiblePlayer=deskPose?.point??sipPose?.point??petPose?.point??player;
  const active=ordinary?activeDepth(depth,player,u,skipDesk,skipBag):[];
  // The held dynamic lab-bench mask cannot erase the cursor or reintroduce
  // the OS cursor. Keep the same one original avatar visibly in front there
  // until its exact dynamic occlusion is restored; no input route expansion.
  const fallbackFront=continuousCustomPointer&&ordinary&&!includeLabPuppy&&active.some(a=>a.id==="lab-bench"),band=fallbackFront?"front":bandForPoint(visiblePlayer),dynamicLab=includeLabPuppy&&ordinary&&puppyDepthNeeded(depth,player,u);
  // Qualified static tree mask presence, not merely an active alpha-plane candidate.
  const treeMask=ordinary&&!fallbackFront&&(band==="tree"||continuousCustomPointer&&(band==="sofa"||band==="table"))&&active.length&&staticTreeMask?staticTreeMask(player,ctx.view,{skipDesk,skipBag}):null;
  check(treeMask===null||typeof treeMask==="boolean","Invalid optional tree mask decision");
  const f=freeze({revision:c.revision,t:c.t,reduced:c.reduced,unit:u,overlay,menuOpen,player,heading:heading.angle,travel:heading.travel,lastTravelAt,
   petPose,sipPose,deskPose,deskAngle:deskFrame.angle,deskCoasting:deskFrame.coasting,wii,stools,bagScale,catLayer,bagLayer,ordinary,visiblePlayer,band,drive:d,...(ctx.portalFlight?{portalFlight:ctx.portalFlight}:{}),...(exhaust?{exhaust:trail}:{}),
   skipDesk,skipBag,depthActive:!fallbackFront&&(active.length>0||dynamicLab)&&treeMask!==false,...(fallbackFront?{cursorDepthFallback:"held-dynamic-lab-bench"}:{}),...(treeMask!==null?{staticTreeMask:treeMask}:{}),depthIds:[...new Set([...active.map(a=>a.id),...(dynamicLab?["lab-bench"]:[])])],hand:petGeometry(petPose,map.boxes.cat,c.reduced)});
  lastT=c.t;lastRevision=c.revision;advances++;
  latest=freeze({...f,...buildSlots(f,deskFrame),advances,revisionActions,wiiWake});
  return latest;
 }
 function runtimeSnapshot(scopeKeys){
  check(latest&&Array.isArray(scopeKeys),"Explicit shared player slot scope required");
  const slots={};for(const k of scopeKeys){const v=latest.slots[k];check(v&&!v.held,"HOLD shared player slot "+k+": "+v?.held);slots[k]=v;}
  return freeze({...latest,slots});
 }
 function wantsFrame(){return !!latest&&(heading.turning||!!desk.active||!!mug||!!petPose||!!player);}
 return Object.freeze({initialize:advance,advance,pointer,captureBefore,hit,activate,...(includeOriginalSeatActions?{activateKeyboardSeat,activateKeyboardLounge}:{}),openOverlay,closeOverlay,resumePointer,uiPort,
  snapshot:()=>latest,runtimeSnapshot,wantsFrame,...(exhaust?{parkTransientEffects}:{}),get state(){return latest;},get overlay(){return overlay;}});
}
