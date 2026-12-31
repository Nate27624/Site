// Opt-in diagnostic only. Two real interactive regions, not the full world.
// Keep one native-world runtime, one fixed clock, one GPU surface; original
// actor/controller/painter math is not copied into another render loop.
import {createNativeScenePlan,compileScopedNativeScene} from "./native-scene-order.js";
import {PROVIDER_ASSETS,NATIVE_PLATES} from "./native-asset-contract.js";
import {NATIVE_ROUTE_ASSETS} from "./native-world-contract.js";
import {createKitchenActors,kitchenActorIds,paintKitchenActor} from "./kitchen-actors.js";
import {createLoungeCat} from "./lounge-cat.js";
import {drawTrimmed} from "./trimmed-atlas.js";
import {stoolCell} from "./stool-atlas.js";
import {createPlayerHeading,drawHeading} from "./player-atlas.js";
import {createWorldDrive,paintDriveAvatar,paintDriveShadow,avatarMaskOverlap} from "./player-drive.js";
import {activeDepth,prepareDepthOcclusion} from "./depth-occlusion.js";
import {createSceneGeometry} from "../../src/engine/scene/placement-data.js";
import {frontGap} from "../../src/engine/core/scene-space.js";
import {spriteHit} from "./sprite-hit.js";
import {kitchenAvatarBand,KITCHEN_ROIS} from "./kitchen-gpu-scene.js";
import {createSpriteRecorder,spriteTokens} from "./gpu-command-stream.js";
import {paintWindmillAtlas} from "./exterior-atlas.js";
import {createOrreryController,paintOrreryAtlas,orreryPlanetHit} from "./orrery-atlas.js";
const freeze=Object.freeze, KITCHEN=[...kitchenActorIds,"stool-0","stool-1","stool-2"];
export const MULTI_EFFECTS=freeze([...KITCHEN,"windmill","orrery"]);
export const MULTI_HOOKS=freeze(["avatar","avatar-locator"]);
export const MULTI_ROUTES=freeze(["kitchen","orrery"]);
export const MULTI_CAPS=freeze(["sprite","shape","avatar-depth","sprite-parent-clip"]);
const own=(obj,k)=>Object.hasOwn(obj,k);
const yes=(x,m)=>{if(!x)throw Error(m);};
const region=(p,b)=>p&&p[0]>=b[0]&&p[0]<=b[2]&&p[1]>=b[1]&&p[1]<=b[3];
const inKitchen=p=>KITCHEN_ROIS.some(b=>region(p,b));
const observatory=[620,0,886,229];
const inObservatory=p=>region(p,observatory);
export const multiRegionPoint=p=>inKitchen(p)||inObservatory(p);
export const MULTI_REGION_BOXES=freeze([...KITCHEN_ROIS,freeze(observatory)]);
const row=(commands,inactive)=>commands.length?{commands}:{commands:[],inactive};
const binding=(owner,id,requires,maxCommands)=>freeze({owner,requires:freeze(requires),maxCommands,assetKeys:freeze([...(PROVIDER_ASSETS[id]??["worldMap"])])});
const routes=freeze(Object.fromEntries(MULTI_ROUTES.map(id=>[id,freeze({owner:id==="kitchen"?"player-kitchen":"exterior-orrery",assetKeys:freeze([...NATIVE_ROUTE_ASSETS[id],...(id==="orrery"?["scopeHit"]:[])])})])));
function mask(assets,k){const a=assets.bytes(k);yes(a instanceof Uint8Array,"Missing immutable "+k);return a;}
function makeAvatarTokens(assets,map){
 const tokens=spriteTokens(assets.textureSizes);
 return {tokens,sprites:{...tokens,headings:{atlas:tokens.playerCompact,compactEntries:map.playerCompact.entries.headings},seated:{atlas:tokens.playerCompact,compactEntries:map.playerCompact.entries.seated}}};
}
const kitchenEffectSlots=freeze(Object.fromEntries(KITCHEN.map(id=>[id,binding("player-kitchen",id,["sprite"],1)])));
const exteriorEffectSlots=freeze({windmill:binding("exterior-orrery","windmill",["sprite","sprite-parent-clip"],3),orrery:binding("exterior-orrery","orrery",["sprite","sprite-parent-clip"],64)});
const effects=freeze({...kitchenEffectSlots,...exteriorEffectSlots});
const hooks=freeze({avatar:binding("player-kitchen","avatar",["sprite","shape","avatar-depth"],64),"avatar-locator":binding("player-kitchen","avatar-locator",["sprite","shape"],48)});
function playerKitchen({map,assets,slotKeys}){
 const {tokens,sprites}=makeAvatarTokens(assets,map),actor=createKitchenActors(map.kitchenActors),cat=createLoungeCat(map.boxes.cat),drive=createWorldDrive(map),heading=createPlayerHeading();
 const depth=prepareDepthOcclusion(map.depthOcclusion,mask(assets,"depthBytes"));
 const masks=map.stools.map(s=>mask(assets,"stool-"+s.i+"Hit"));
 const locatorMasks={sofa:mask(assets,"sofaHit"),"coffee-table":mask(assets,"coffee-tableHit")};
 const groups=createSceneGeometry(false).depthGroups;
 const g=createSpriteRecorder(tokens),body=createSpriteRecorder(tokens);
 let player=null,previousPointer=null,pet=null,pose=null,kitchen=null,pressure=null,last=-1,lastTime=0,events=0,unsupportedPointer=0,unit=1,lastTarget=null,lastActionAt=null;
 const owned=slotKeys["player-kitchen"];
 function stoolAt(p,u){
  for(const s of map.stools){const place={...s.seat,kitchenStool:s.i},[l,t,r,b]=place.area,m=map.mediaMasks["stool-"+s.i];if(region(p,[l,t,r,b])&&spriteHit(masks[s.i],m.size,m.box,p,u))return place;}
  return null;
 }
 // Outside explicitly audited regions, hold the last visible avatar and
 // permit the browser cursor; we do not claim original full-map navigation.
 // If a locator fallback and an active mask candidate overlap, exact original
 // maskedPixels decision requires a separate qualification; keep that point
 // outside this scope rather than substitute or sample a CPU mask raster.
 function supported(p,u){
  if(!multiRegionPoint(p))return false;
  const band=kitchenAvatarBand(map,p);
  const id=band==="tree"?"blossom-tree":band==="sofa"?"sofa":band==="table"?"coffee-table":null;
  const fallback=id&&(id==="blossom-tree"?drive.onTreeFoot(p):avatarMaskOverlap(locatorMasks[id],map.mediaMasks[id],p));
  return !(fallback&&activeDepth(depth,p,u).length);
 }
 function pointer(e,p,ctx){
  if(e.type==="pointerleave"||e.type==="pointercancel"){previousPointer=null;return;}
  if(!p||!supported(p.point,p.unit)){unsupportedPointer++;return;}
  const point=p.point;unit=p.unit;
  if(previousPointer)heading.steer(point[0]-previousPointer[0],point[1]-previousPointer[1]);
  previousPointer=point.slice();player=point.slice();cat.move(player,ctx.clock.t,ctx.clock.reduced,unit);
 }
 function hit(id,p,ctx){
  if(id!=="kitchen"||!inKitchen(p.point)||!supported(p.point,p.unit))return null;
  const place=stoolAt(p.point,p.unit);return place?"stool-"+place.kitchenStool:actor.hit(...p.point,ctx.clock.t,ctx.clock.reduced);
 }
 function activate(id,target,p,ctx){
  if(target!==hit(id,p,ctx))return false;
  const place=stoolAt(p.point,p.unit),c=ctx.clock;let acted;
  if(place){const prior=ctx.before?.rooms?.["player-kitchen"]?.state;acted=cat.sitAt(place,p.point,heading.angle,c.t,c.reduced,false,prior?.pose?.point??prior?.player??pet?.point??player??p.point);}
  else acted=actor.action(...p.point,c.t,c.reduced);
  if(acted){events++;lastTarget=target;lastActionAt=c.t;}return !!acted;
 }
 function advance(ctx){
  const c=ctx.clock;yes(c.revision>last,"Duplicate kitchen frame");const dt=last<0?0:c.t-lastTime;last=c.revision;lastTime=c.t;unit=ctx.view.unit;
  yes(Number.isFinite(unit)&&unit>0,"Missing source CSS unit");heading.step(dt,!c.reduced);pet=cat.update(c.t);yes(!pet||pet.seatKind==="stool","Unexpected scoped seat");
  pose=drive.update(pet?null:player,c.t,unit,!c.reduced);kitchen=actor.update(c.t,c.reduced);pressure=cat.stoolPressure(c.t,c.reduced);
 }
 function snapshot(ctx){
  const c=ctx.clock,p=pet?.point??player,band=kitchenAvatarBand(map,p),slots={};
  const active=!pet&&p?activeDepth(depth,p,unit):[],masked=active.length>0;
  for(const key of owned){
   const [kind,name]=key.split(":"),[id,slotBand]=name.split("/");
   if(kind==="effect"){
    if(id.startsWith("stool-")){const i=Number(id.slice(6));drawTrimmed(g,sprites[id],map.stoolCompact[i].entries[pressure[i]+18],stoolCell(pressure[i],map.stools[i].rasterCell),map.boxes[id]);}
    else {yes(kitchenActorIds.includes(id),"Foreign kitchen slot");paintKitchenActor(g,sprites,map.kitchenActors,id,kitchen,map.boxes[id]);}
    slots[key]=row(g.finish(),"authored-closed-fridge-on-original-plate");continue;
   }
   if(!p||slotBand!==band){slots[key]=row([],p?"different-original-avatar-band":"pointer-not-yet-in-scope");continue;}
   if(id==="avatar"){
    if(pet){g.save();g.translate(...p);g.scale(...pet.scale);g.translate(-p[0],-p[1]);drawHeading(g,pet.seated?sprites.seated:sprites.headings,p,pet.heading,c.t,!c.reduced);g.restore();}
    else{
     if(pose?.shadow)paintDriveShadow(g,pose.shadow,{polygons:drive.surfaces.map(([,points])=>points)});
     if(masked){paintDriveAvatar(body,sprites,p,heading.angle,c.t,!c.reduced,pose);g.appendAvatarGroup({kind:"avatar-depth",point:p.slice(),unit,multi:pose?.extension>.001,flags:{skipDesk:false,skipBag:false},commands:body.finish()});}
     else paintDriveAvatar(g,sprites,p,heading.angle,c.t,!c.reduced,pose);
    }
    slots[key]=row(g.finish(),"no-avatar");continue;
   }
   yes(id==="avatar-locator","Foreign avatar hook");let locator=null;
   if(!pet&&pose&&!masked){
    const k=band==="tree"?"blossom-tree":band==="sofa"?"sofa":band==="table"?"coffee-table":null;
    if(k&&(k==="blossom-tree"?drive.onTreeFoot(p):avatarMaskOverlap(locatorMasks[k],map.mediaMasks[k],p))){
     const box=map.boxes[k==="blossom-tree"?"blossom-sway":k],q=groups.find(v=>v.ids[0]===k),gap=frontGap(box,q.front,...p);
     if(gap>0){locator=k;g.save();g.globalAlpha=1-.62*Math.min(1,gap*unit/8);paintDriveAvatar(g,sprites,p,heading.angle,c.t,!c.reduced,pose);g.restore();}
    }
   }
   slots[key]=row(g.finish(),locator?"locator":"original-locator-condition-false");
  }
  return {slots,state:{events,lastTarget,lastActionAt,unsupportedPointer,player:player?.slice()??null,band,maskedCandidate:masked,heading:heading.angle,unit,drivePose:pose?structuredClone(pose):null,pose:pet?structuredClone(pet):null,stools:Array.from(pressure),kitchen:structuredClone(kitchen)}};
 }
 return {pointer,hit,activate,initialize:advance,advance,snapshot,wantsFrame:frame=>!frame.reduced};
}
function exteriorOrrery({map,assets,slotKeys}){
 const tokens=spriteTokens(assets.textureSizes),g=createSpriteRecorder(tokens),ore=createOrreryController(),orreryMask=mask(assets,"orreryHit"),scopeMask=mask(assets,"scopeHit");
 let frame=null,revision=-1,events=0,lastActionAt=null;
 function hit(id,p){
  if(id!=="orrery"||!inObservatory(p.point)||!frame)return null;
  // Original source routes telescope before orrery; omitted telescope hit
  // remains an explicit blocker rather than allowing a false orrery action.
  if(spriteHit(scopeMask,[158,203],map.boxes["brass-scope"],p.point,p.unit))return null;
  const [x,y]=p.point,[l,t,w,h]=map.boxes.orrery;
  return spriteHit(orreryMask,[339,344],map.boxes.orrery,p.point,p.unit)||orreryPlanetHit(frame.frame,(x-l)*226/w,(y-t)*229/h)?"orrery":null;
 }
 function activate(id,target,p,ctx){if(target!==hit(id,p))return false;const ok=ore.activate(ctx.clock.t,ctx.clock.reduced);if(ok){events++;lastActionAt=ctx.clock.t;}return ok;}
 function advance(ctx){const c=ctx.clock;yes(c.revision>revision,"Duplicate exterior frame");revision=c.revision;frame=ore.update(c.t,c.reduced);}
 function snapshot(ctx){
  const c=ctx.clock,slots={};for(const k of slotKeys["exterior-orrery"]){
   const id=k.slice(7),[x,y,w,h]=map.boxes[id],size=id==="windmill"?[110,144]:[226,229];
   g.save();g.translate(x,y);g.scale(w/size[0],h/size[1]);
   if(id==="windmill")paintWindmillAtlas(g,tokens.exteriorAtlas,map.exterior.tiles,c.reduced?0:Math.floor(c.t*30)/30);
   else{yes(id==="orrery","Unknown exterior source");paintOrreryAtlas(g,tokens.orreryAtlas,map.orrery.parts,frame.frame);}
   g.restore();
   // Native paintInBox clips source image to its registered box. Keep the
   // original parent clip on every sprite, without raster or a second surface.
   const commands=g.finish().map(z=>({...z,parentLocal:z.quad.map((v,i)=>i%2===0?(v-x)/w:(v-y)/h)}));
   slots[k]=row(commands,"authored-empty-exterior");
  }
  return {slots,state:{events,lastActionAt,orrerySerial:frame.serial,active:frame.active,frame:structuredClone(frame.frame)}};
 }
 return {initialize:advance,advance,snapshot,hit,activate,wantsFrame:frame=>!frame.reduced};
}
export function createMultiRegionAssembly(map,{observe=null}={}){
 const owner=(id,make)=>freeze({create(setup){const r=make(setup);return observe?{...r,snapshot(ctx){const s=r.snapshot(ctx);observe(id,structuredClone(s),ctx.clock);return s;}}:r;}});
 const full=createNativeScenePlan(map),include=s=>s.kind==="plate"||s.id==="sky"||(s.kind==="effect"?own(effects,s.id):own(hooks,s.id));
 const selected=full.filter(include),excluded=full.filter(s=>!include(s));
 const inputKeys=[...new Set(["worldMap","sky",...NATIVE_PLATES,...Object.values(effects).flatMap(b=>b.assetKeys),...Object.values(hooks).flatMap(b=>b.assetKeys),...Object.values(routes).flatMap(b=>b.assetKeys)])];
 const fixture=freeze({id:"c75-kitchen-orrery-assembly",effects:MULTI_EFFECTS,hooks:MULTI_HOOKS,routes:MULTI_ROUTES,inputKeys:freeze(inputKeys),slotKeys:freeze(selected.map(s=>s.key)),excludedSlotKeys:freeze(excluded.map(s=>s.key)),compile:compileScopedNativeScene});
 yes(selected.length+excluded.length===full.length&&excluded.length>0,"Missing explicit scope exclusion");
 return freeze({fixture,owners:freeze({"player-kitchen":owner("player-kitchen",playerKitchen),"exterior-orrery":owner("exterior-orrery",exteriorOrrery)}),effects,hooks,routes,pointerOwner:"player-kitchen",capabilities:MULTI_CAPS,maxCommands:640});
}
