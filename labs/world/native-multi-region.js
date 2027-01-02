import {sourceKeyboardSeat,NATIVE_LOUNGE_KEYBOARD_TARGETS} from "./native-media-keyboard-focus.js";
// Integrated native world diagnostic: kitchen, observatory and desk, one
// actual shared c75 player/desk/seat owner and original static painter order.
// The full-world gate is not relaxed. Unported rooms/effects remain listed.
import {createNativeScenePlan,compileScopedNativeScene} from "./native-scene-order.js";
import {PROVIDER_ASSETS,NATIVE_PLATES} from "./native-asset-contract.js";
import {NATIVE_ROUTE_ASSETS} from "./native-world-contract.js";
import {createKitchenActors,kitchenActorIds,paintKitchenActor} from "./kitchen-actors.js";
import {createNativeMailboxUiRoom} from "./native-mailbox-ui-room.js";
import {MAIL_IDS} from "./native-mailbox-provider.js";
import {EXHAUST_CAP,EXHAUST_PARTICLE_LIMIT} from "./native-player-exhaust.js";
import {createSharedPlayerRoom,createSharedBandResolver,createSharedSeatResolver,SHARED_PLAYER_MASKS} from "./native-shared-player-room.js";
import {createMonitorRoomOwner,nativeMonitorBindings,MONITOR_RASTER_CAPABILITIES} from "./native-monitor-provider.js";
import {createPersistentTvRoom,PERSISTENT_SCREEN_CAP} from "./native-persistent-tv-room.js";
import {createTypedLoungeGestureOwner,TYPED_GESTURE_CAP} from "./native-typed-lounge-gesture.js";
import {createProjectedCatLoungeAdapter} from "./native-projected-cat-lounge-adapter.js";
import {createOriginalAtlasRoom,ORIGINAL_ATLAS_IDS,ORIGINAL_ATLAS_REQUIRES,ORIGINAL_ATLAS_LIMITS,ORIGINAL_ATLAS_ROUTES} from "./native-original-atlas-room.js";
import {createNativeLibraryRoom,LIBRARY_IDS,LIBRARY_REQUIRES,NATIVE_LIBRARY_LIMITS,NATIVE_LIBRARY_ROUTES,NATIVE_LIBRARY_REGION,nativeLibraryPoint} from "./native-library-room.js";
import {createDecorativeAmbientRoom,DECORATIVE_AMBIENT_MAX} from "./native-decorative-ambient.js";
import {createProjectedMugLoungeAdapter} from "./native-projected-mug-lounge-adapter.js";
import {mugs} from "./mug-motion.js";
import {worldDriveGeometry,paintDriveAvatar,avatarMaskOverlap} from "./player-drive.js";
import {activeDepth,prepareDepthOcclusion} from "./depth-occlusion.js";
import {puppyDepthNeeded} from "./native-puppy-depth-geometry.js";
import {depthGroupPlan} from "./gpu-depth-groups.js";
import {createSceneGeometry} from "../../src/engine/scene/placement-data.js";
import {frontGap,inside} from "../../src/engine/core/scene-space.js";
import {spriteHit} from "./sprite-hit.js";
import {KITCHEN_ROIS} from "./kitchen-gpu-scene.js";
import {createSpriteRecorder,spriteTokens} from "./gpu-command-stream.js";
import {paintWindmillAtlas} from "./exterior-atlas.js";
import {createOrreryController,paintOrreryAtlas,orreryPlanetHit} from "./orrery-atlas.js";
const freeze=Object.freeze,KITCHEN=[...kitchenActorIds],STOOLS=["stool-0","stool-1","stool-2"];
export const MULTI_EFFECTS=freeze([...KITCHEN,...STOOLS,"windmill","orrery","desk-chair-model"]);
export const MULTI_HOOKS=freeze(["avatar","avatar-locator","occluded-desk-front"]);
export const MULTI_ROUTES=freeze(["desk","lounge-seats","kitchen","orrery"]);
export const MULTI_CAPS=freeze(["sprite","shape","avatar-depth","sprite-parent-clip"]);
export const MULTI_PROJECTED_CAT_CAPS=freeze([...MULTI_CAPS,"projected-authored-target"]);
export const MULTI_PROJECTED_MUG_CAPS=MULTI_PROJECTED_CAT_CAPS;
export const MULTI_CAT_REGION=freeze([300,310,690,485]);
const inCatRegion=p=>region(p,MULTI_CAT_REGION);
const own=(obj,k)=>Object.hasOwn(obj,k);
const yes=(x,m)=>{if(!x)throw Error(m);};
const region=(p,b)=>p&&p[0]>=b[0]&&p[0]<=b[2]&&p[1]>=b[1]&&p[1]<=b[3];
const inKitchen=p=>KITCHEN_ROIS.some(b=>region(p,b));
const observatory=[620,0,886,229],deskRegion=[916,330,1068,506],mailRegion=[660,600,810,755],diveRegion=[0,420,460,756];
const inObservatory=p=>region(p,observatory);
const inDesk=p=>region(p,deskRegion);
export const multiRegionPoint=p=>inKitchen(p)||inObservatory(p)||inDesk(p);
// Nominal original world coordinates, not a union of action hit regions.
// Outside the authored 1344x756 scene keep the existing native cursor fallback.
export const ordinaryWorldPoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&region(p,[0,0,1344,756]);
export const MULTI_REGION_BOXES=freeze([...KITCHEN_ROIS,freeze(observatory),freeze(deskRegion)]);
export const MULTI_UI_REGION_BOXES=freeze([...MULTI_REGION_BOXES,freeze(mailRegion),freeze(diveRegion)]);
const multiUiPoint=p=>multiRegionPoint(p)||region(p,mailRegion)||region(p,diveRegion);
const row=(commands,inactive)=>commands.length?{commands}:{commands:[],inactive};
const binding=(owner,id,requires,maxCommands,extra=[])=>freeze({owner,requires:freeze(requires),maxCommands,assetKeys:freeze([...new Set([...(PROVIDER_ASSETS[id]??["worldMap"]),...extra])])});
const SHARED_ASSETS=freeze(["worldMap","depthBytes","playerCompact","deskCompact",...STOOLS,...SHARED_PLAYER_MASKS.map(k=>k+"Hit")]);
const routes=freeze(Object.fromEntries(MULTI_ROUTES.map(id=>[id,freeze({owner:id==="kitchen"?"kitchen":id==="orrery"?"exterior-orrery":"player-room",assetKeys:freeze([...new Set([...NATIVE_ROUTE_ASSETS[id],...(id==="orrery"?["scopeHit"]:[]),...(id==="lounge-seats"?STOOLS.map(k=>k+"Hit"):[])])])})])));
function mask(assets,k){const a=assets.bytes(k);yes(a instanceof Uint8Array,"Missing immutable "+k);return a;}
const kitchenEffectSlots=freeze(Object.fromEntries(KITCHEN.map(id=>[id,binding("kitchen",id,["sprite"],1)])));
const playerEffectSlots=freeze({...Object.fromEntries(STOOLS.map(id=>[id,binding("player-room",id,["sprite"],1)])),"desk-chair-model":binding("player-room","desk-chair-model",["sprite"],2)});
const exteriorEffectSlots=freeze({windmill:binding("exterior-orrery","windmill",["sprite","sprite-parent-clip"],3),orrery:binding("exterior-orrery","orrery",["sprite","sprite-parent-clip"],64)});
const effects=freeze({...kitchenEffectSlots,...playerEffectSlots,...exteriorEffectSlots});
const hooks=freeze({avatar:binding("player-room","avatar",["sprite","shape","avatar-depth"],64,SHARED_ASSETS),"avatar-locator":binding("player-room","avatar-locator",["sprite","shape"],48),"occluded-desk-front":binding("player-room","occluded-desk-front",["sprite"],2,["playerCompact"])});
// The original fallback locator is a paint-only slot, not a second drive
// controller. Source geometry and alpha hit masks are immutable. The exact
// source raster maskedPixels decision is not yet qualified when active mask
// candidate and fallback overlap; such pointer locations are explicitly held.
function locatorPort(map,assets,bandForPoint,{continuousCustomPointer=false}={}){
 const tokens=spriteTokens(assets.textureSizes),sprites={...tokens};
 for(const k of ["headings","seated"])sprites[k]={atlas:tokens.playerCompact,compactEntries:map.playerCompact.entries[k]};
 const floor=worldDriveGeometry(map),treeFoot=floor.footprints.find(p=>p[0]==="blossom-tree")?.[1],masks={sofa:mask(assets,"sofaHit"),"coffee-table":mask(assets,"coffee-tableHit")};
 const groups=createSceneGeometry(false).depthGroups;
 function eligible(p,band=bandForPoint(p)){
  const id=band==="tree"?"blossom-tree":band==="sofa"?"sofa":band==="table"?"coffee-table":null;
  if(!id||!p)return null;
  if(id==="blossom-tree"?!(treeFoot&&inside(...p,treeFoot)):!avatarMaskOverlap(masks[id],map.mediaMasks[id],p))return null;
  const box=map.boxes[id==="blossom-tree"?"blossom-sway":id],g=groups.find(v=>v.ids[0]===id),gap=frontGap(box,g.front,...p);
  return gap>0?{id,gap}:null;
 }
 function render(f,heldKeys){
  const out={};for(const k of heldKeys){
   if(!k.startsWith("hook:avatar-locator/"))continue;
   const band=k.split("/")[1],v=f.ordinary&&f.drive&&f.player&&f.band===band?eligible(f.player,band):null;
   if(!v){out[k]=row([],"original locator condition false");continue;}
   if(f.depthActive){if((band==="tree"||continuousCustomPointer)&&f.staticTreeMask===true)out[k]=row([],"original depth painter masked; locator suppressed");continue;} // unqualified overlap remains held outside explicit continuity mode
   const g=createSpriteRecorder(tokens);g.save();g.globalAlpha=1-.62*Math.min(1,v.gap*f.unit/8);paintDriveAvatar(g,sprites,f.player,f.heading,f.t,!f.reduced,f.drive);g.restore();out[k]=row(g.finish(),"original locator inactive");
  }return out;
 }
 return {eligible,render};
}
// Sole optional expansion: literal static tree contact and exact immutable
// depth mask decision. Do not authorize other locator bands or dynamic puppy.
// One-entry cache, keyed by exact backing projection, point, CSS unit and flags.
// The stricter multipart scratch cap is checked even for a nonrolling pose.
const STATIC_TREE_DEPTH_IDS=new Set(["tree-roots","pond-lamp"]);
function makeStaticTreeMask(depth,locator,{continuousCustomPointer=false}={}){
 let key=null,value=null;
 return function treeMask(point,view,flags={}){
  const candidate=locator.eligible(point);if(!candidate||!continuousCustomPointer&&candidate.id!=="blossom-tree")return null;
  const p=view?.projection,u=view?.unit;
  if(!Array.isArray(p)||p.length!==4||!p.every(Number.isFinite)||p[0]<=0||p[1]<=0||!Number.isFinite(u)||u<=0)return null;
  const skipDesk=!!flags?.skipDesk,skipBag=!!flags?.skipBag,k=[...point,...p,u,skipDesk,skipBag].join(":");
  if(key===k)return value;
  const active=activeDepth(depth,point,u,skipDesk,skipBag);
  if(!active.length||active.some(a=>a.sample||a.id==="lab-bench"||!continuousCustomPointer&&!STATIC_TREE_DEPTH_IDS.has(a.id))){key=k;value=null;return value;}
  const plan=depthGroupPlan(depth,point,{scaleX:p[0],scaleY:p[1],offsetX:p[2],offsetY:p[3],unit:u,skipDesk,skipBag},true);
  yes(plan&&typeof plan.masked==="boolean","Static original tree depth plan missing");
  key=k;value=plan.masked;return value;
 };
}
function sourcePointerDepthReady(depth,locator,p,f=null,labBand=null){
 const active=activeDepth(depth,p.point,p.unit,!!f?.skipDesk,!!f?.skipBag);
 if((active.some(v=>v.id==="lab-bench")||labBand&&puppyDepthNeeded(depth,p.point,p.unit))&&!["front","rails"].includes(labBand))return false;
 return !(locator.eligible(p.point)&&active.length);
}
// Diagnostic target discovery uses the exact original mask and the same
// conservative depth/locator gate as the live scope, no second controller.
export function projectedMugTargets(map,assets,units=[.27,1,1.3]){
 const band=createSharedBandResolver(map),locator=locatorPort(map,assets,band),depth=prepareDepthOcclusion(map.depthOcclusion,mask(assets,"depthBytes"));
 const source=createSharedSeatResolver(map,Object.fromEntries(SHARED_PLAYER_MASKS.map(k=>[k,mask(assets,k+"Hit")])));
 const out={};for(const m of mugs){let best=null,error=Infinity;const [l,t,r,b]=m.box;
  for(let y=t+.5;y<b;y++)for(let x=l+.5;x<r;x++){const point=[x,y],e=(x-m.center[0])**2+(y-m.center[1])**2;
   if(e<error&&units.every(unit=>source.mug(point,unit)?.name===m.name&&sourcePointerDepthReady(depth,locator,{point,unit}))){best=point;error=e;}
  }yes(best,"No exact projected mug source hit "+m.name);out["mug-"+m.name]=freeze(best);
 }return freeze(out);
}
function scopedPlayer(setup,{includeUi=false,includeProjectedCat=false,includeProjectedMug=false,includeLibrary=false,includeOrdinaryWorldPointer=false,includeStaticTreeLocator=false,includeTypedWii=false,continuousCustomPointer=false,includeLabPuppy=false,includePlayerExhaust=false,includeOriginalSeatActions=false,libraryBridge=null,...bindingPort}={}){
 const {map,assets,slotKeys}=setup,bandForPoint=createSharedBandResolver(map),locator=locatorPort(map,assets,bandForPoint,{continuousCustomPointer}),depth=prepareDepthOcclusion(map.depthOcclusion,mask(assets,"depthBytes"));
 const staticTreeMask=includeStaticTreeLocator?makeStaticTreeMask(depth,locator,{continuousCustomPointer}):null;
 const baseCaps=includeProjectedCat||includeProjectedMug?MULTI_PROJECTED_CAT_CAPS:MULTI_CAPS,caps=freeze([...new Set([...baseCaps,...(includeLibrary?LIBRARY_REQUIRES:[]), ...(includeTypedWii?[TYPED_GESTURE_CAP]:[]),...(includePlayerExhaust?[EXHAUST_CAP]:[])])]),cat=includeProjectedCat&&!includeTypedWii?createProjectedCatLoungeAdapter({map,textureSizes:assets.textureSizes,capabilities:caps}):null,mug=includeProjectedMug&&!includeTypedWii?createProjectedMugLoungeAdapter({map,textureSizes:assets.textureSizes,capabilities:caps}):null,typed=includeTypedWii?createTypedLoungeGestureOwner({map,textureSizes:assets.textureSizes,capabilities:caps}):null;
 const renderSpecial=(f,keys)=>{
  if(typed)return {...locator.render(f,keys),...typed.paint(f,keys)};
  // Isolated defaults unchanged; combined optional lounge has one original
  // shared pose. Never call both painters for overlapping lounge slots.
  if(cat&&mug)yes(!f.sipPose||!f.catLayer&&!f.bagLayer&&!f.petPose,"Conflicting shared projected lounge pose");
  const lounge=mug&&(!cat||f.sipPose)?mug:cat;
  return {...locator.render(f,keys),...(lounge?lounge.paint(f,keys):{})};
 };
 const shared=createSharedPlayerRoom({map,assets,capabilities:caps,roomId:"player-room",bandForPoint,libraryPointer:bindingPort.libraryPointer??(()=>{}),clearKeys:bindingPort.clearKeys??(()=>{}),wakeWii:()=>{if(!typed||typeof bindingPort.mediaBridge?.wake!=="function")throw Error("Wii action outside supported scope");bindingPort.mediaBridge.wake();},renderSpecial,staticTreeMask,continuousCustomPointer,includeLabPuppy,includePlayerExhaust,includeOriginalSeatActions,...(typed?{typedWiiProps:typed.wiiProps}:{})});
 if(bindingPort.mediaBridge)bindingPort.mediaBridge.player=()=>shared.state;
 let blocked=0,lastHold=null,pointerInScope=false;
 const depthReady=(p,f=null)=>sourcePointerDepthReady(depth,locator,p,f,includeLabPuppy?bandForPoint(p.point):null);
 function allowed(p,ctx=null){
  if(!p||!((includeUi?multiUiPoint(p.point):multiRegionPoint(p.point))||((includeProjectedCat||includeProjectedMug)&&inCatRegion(p.point))||(includeLibrary&&nativeLibraryPoint(p.point))))return false;
  if(depthReady(p,shared.state))return true;
  // Preserve the original action regions and masks. Static locator overlap is
  // now resolved at the actual projection, not by the former conservative hold.
  return !!(continuousCustomPointer&&ctx&&staticTreeMask&&staticTreeMask(p.point,ctx.view,shared.state)!==null&&staticTreeMask(p.point,ctx.view)!==null);
 }
 // Motion scope is independent from the already qualified hit-route scope.
 // New ordinary points require the conservative all-planes gate as well:
 // a prior seated/desk skip flag cannot authorize a point that becomes
 // unsupported after leaving the special pose.
 function motionAllowed(p,ctx){
  if(!includeOrdinaryWorldPointer)return allowed(p,ctx);
  // Own mouse motion across the actual canvas, including its sky gutters.
  // Action eligibility remains independent and does not expand to gutters.
  if(continuousCustomPointer){const v=ctx?.view,q=p?.point;if(!Array.isArray(q)||q.length!==2||!q.every(Number.isFinite)||!v||![v.w,v.h,v.left,v.top,v.unit].every(Number.isFinite)||!(v.unit>0))return false;const x=v.left+q[0]*v.unit,y=v.top+q[1]*v.unit;return x>=-1e-6&&x<=v.w+1e-6&&y>=-1e-6&&y<=v.h+1e-6;}
  if(!ordinaryWorldPoint(p?.point))return false;
  if(allowed(p)||depthReady(p)&&depthReady(p,shared.state))return true;
  return !!staticTreeMask&&staticTreeMask(p.point,ctx?.view,shared.state)!==null&&staticTreeMask(p.point,ctx?.view)!==null;
 }
 if(libraryBridge)libraryBridge.allowed=allowed;
 function pointer(e,p,ctx){
  if(!motionAllowed(p,ctx)){if(includeOrdinaryWorldPointer)shared.pointer(e,null,ctx);else if(includeLibrary)bindingPort.libraryPointer?.(-1,-1);blocked++;lastHold=p?.point?.slice()??null;pointerInScope=false;return false;}
  const ok=shared.pointer(e,p,ctx);if(ok)pointerInScope=true;return ok;
 }
 function hit(route,p,ctx){
  // Only exact original Wii console route may expand the old action region.
  // Never weaken original depth/locator safety or admit another seat.
  if(typed&&route==="lounge-seats"&&ordinaryWorldPoint(p?.point)&&depthReady(p,shared.state)&&shared.hit(route,p,ctx)==="wii")return "wii";
  // c75 original plain beanbag and greenhouse actions. Their movement,
  // landing, and departure already belong to the single shared seat state.
  // Do not expand another route, fall through to Wii, or add a player.
  if(includeOriginalSeatActions&&route==="lounge-seats"&&ordinaryWorldPoint(p?.point)&&depthReady(p,shared.state)){
   const exact=shared.hit(route,p,ctx);if(exact==="beanbag"||exact==="greenhouse")return exact;
  }
  if(!allowed(p,ctx))return null;
  if(route==="desk"&&!inDesk(p.point)||route==="cat"&&(!includeProjectedCat||!inCatRegion(p.point))||route==="mugs"&&(!includeProjectedMug||!inCatRegion(p.point))||route==="lounge-seats"&&!inKitchen(p.point)&&!(includeProjectedCat&&inCatRegion(p.point)))return null;
  const target=shared.hit(route,p,ctx);
  return route==="lounge-seats"&&!STOOLS.includes(target)&&!(includeProjectedCat&&target==="sofa")?null:target;
 }
 function activate(route,target,p,ctx){if(target!==hit(route,p,ctx))return false;return shared.activate(route,target,p,ctx);}
 function activateKeyboardSeat(id,ctx){
  if(!includeOriginalSeatActions||typeof shared.activateKeyboardSeat!=="function")return false;
  const place=sourceKeyboardSeat(id,map);if(!place)return false;
  const p={point:[place.x,place.y],unit:ctx.view.unit};
  // Focus targets use their explicit source constructors, not the pointer
  // pixel hit. Retain the existing scoped paint/owner gate for each target.
  if(place.beanbag||place.greenhouse){if(!ordinaryWorldPoint(p.point)||!depthReady(p,shared.state))return false;}
  else if(!allowed(p,ctx))return false;
  return shared.activateKeyboardSeat(id,ctx);
 }
 function activateKeyboardLounge(id,ctx){
  const q=NATIVE_LOUNGE_KEYBOARD_TARGETS.find(x=>x.id===id);if(!q||!q.point||!includeOriginalSeatActions||typeof shared.activateKeyboardLounge!=="function"||q.route==="mugs"&&!includeProjectedMug||q.route==="cat"&&!includeProjectedCat||!inCatRegion(q.point)||!allowed({point:q.point,unit:ctx.view.unit},ctx))return false;
  return shared.activateKeyboardLounge(id,ctx);
 }
 function snapshot(){
  const s=shared.runtimeSnapshot(slotKeys["player-room"]);if(typed)typed.seal(s);const {slots,...state}=s;
  return {slots,avatarPresented:s.avatarPresented,state:{...state,unsupportedPointer:blocked,lastUnsupportedPoint:lastHold}};
 }
 function wantsFrame(frame){
  if(!frame.reduced)return shared.wantsFrame();
  const s=shared.state;return !!(s?.deskCoasting||s?.deskPose&&s.deskPose.kind!=="settled"||s?.petPose&&["landing","departing"].includes(s.petPose.kind)||includeProjectedMug&&s?.sipPose);
 }
 // The original UI may resume pointer after guide/menu. Keep explicit region
 // guard and actual cursor witness: an avatar held at the prior point must
 // never hide the native cursor at a different unsupported pointer.
 const uiPort=freeze({...shared.uiPort,resume(p,ctx){const q=Array.isArray(p)?p:p?.point;if(!motionAllowed({point:q,unit:ctx.view.unit},ctx)){if(includeOrdinaryWorldPointer)shared.pointer({type:"pointerleave"},null,ctx);pointerInScope=false;blocked++;lastHold=q?.slice()??null;return false;}shared.uiPort.resume(p,ctx);pointerInScope=true;return true;},avatarPresented:frame=>pointerInScope&&shared.uiPort.avatarPresented(frame)});
 return {initialize:shared.initialize,advance:shared.advance,pointer,captureBefore:shared.captureBefore,hit,activate,...(includeOriginalSeatActions?{activateKeyboardSeat,activateKeyboardLounge}:{}),snapshot,wantsFrame,uiPort,...(includePlayerExhaust?{parkTransientEffects:shared.parkTransientEffects}:{}),...(typed?{typedGestureProvider:typed.port,dispose:typed.dispose}:{})};
}
function kitchenRoom({map,assets,slotKeys}){
 const actor=createKitchenActors(map.kitchenActors),tokens=spriteTokens(assets.textureSizes),g=createSpriteRecorder(tokens);
 let frame=null,last=-1,events=0,lastTarget=null,lastActionAt=null;
 function hit(route,p,ctx){return route==="kitchen"&&inKitchen(p.point)?actor.hit(...p.point,ctx.clock.t,ctx.clock.reduced):null;}
 function activate(route,target,p,ctx){if(target!==hit(route,p,ctx))return false;const ok=actor.action(...p.point,ctx.clock.t,ctx.clock.reduced);if(ok){events++;lastTarget=target;lastActionAt=ctx.clock.t;}return ok;}
 function advance(ctx){const c=ctx.clock;yes(c.revision>last,"Duplicate kitchen actor revision");last=c.revision;frame=actor.update(c.t,c.reduced);}
 function snapshot(){
  const slots={};for(const k of slotKeys.kitchen){const id=k.slice(7);yes(KITCHEN.includes(id),"Foreign kitchen effect");paintKitchenActor(g,tokens,map.kitchenActors,id,frame,map.boxes[id]);slots[k]=row(g.finish(),"authored closed fridge baked into original plate");}
  return {slots,state:{kitchen:structuredClone(frame),events,lastTarget,lastActionAt}};
 }
 return {initialize:advance,advance,snapshot,hit,activate,wantsFrame:frame=>!frame.reduced};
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
export function createMultiRegionAssembly(map,{observe=null,includeUi=false,includeProjectedCat=false,includeProjectedMug=false,includeCombinedProjectedLounge=false,includeLibrary=false,includeDecorativeAmbient=false,includeOriginalAtlas=false,includeOrdinaryWorldPointer=false,includeStaticTreeLocator=false,includeMonitorRaster=false,includePersistentScreens=false,includeTypedWii=false,includePlayerExhaust=false,includeLabPuppy=false,continuousCustomPointer=false,includeOriginalSeatActions=false,deferLibraryPaint=false,includeOriginalSpeakers=false}={}){
 yes(!includePlayerExhaust||includeTypedWii&&includeOrdinaryWorldPointer,"Original exhaust requires the complete routed ordinary pointer scope");
 yes(!includeOriginalSeatActions||includeTypedWii&&includeOrdinaryWorldPointer&&includeProjectedCat,"Original plain seats require exact existing shared seat/mask/painter scope");
 yes(!includeOrdinaryWorldPointer||includeUi&&includeProjectedCat&&includeProjectedMug&&includeCombinedProjectedLounge&&includeLibrary&&includeOriginalAtlas,"Ordinary world pointer requires exact integrated source ownership");
 yes(!includeMonitorRaster||includeStaticTreeLocator,"Monitor raster pilot requires exact coherent ordinary and static-tree source");
 yes(!includePersistentScreens||includeMonitorRaster&&includeCombinedProjectedLounge,"Persistent screens require exact guarded monitor and shared lounge scope");
 yes(!includeTypedWii||includePersistentScreens,"Typed Wii source requires exact persistent screen scope");
 yes(!includeOriginalSpeakers||includePersistentScreens,"Original speakers require the persistent lounge media owner");
 yes(!includeStaticTreeLocator||includeOrdinaryWorldPointer,"Static tree locator requires exact ordinary world pointer scope");
 yes(!continuousCustomPointer||includeOrdinaryWorldPointer&&includeStaticTreeLocator&&includeTypedWii,"Continuous custom pointer requires exact integrated source scope");
 yes(!includeCombinedProjectedLounge||includeUi&&includeProjectedCat&&includeProjectedMug,"Combined projected lounge requires explicit cat, UI and mug scope");
 yes(!includeProjectedMug||!includeProjectedCat&&!includeUi||includeCombinedProjectedLounge,"Projected mug fixture has isolated two-target scope unless explicitly combined");
 // Per-runtime bridge; even two runtimes made from one immutable assembly
 // never share a library pointer/controller. The common setup identity is
 // created by native-world-runtime at visible boot, and retained on recovery.
 const libraryBridges=new WeakMap(),mediaBridges=new WeakMap();
 const mediaBridgeFor=setup=>{if(!mediaBridges.has(setup))mediaBridges.set(setup,{});return mediaBridges.get(setup);};
 function bridgeFor(setup){let b=libraryBridges.get(setup);if(!b){b={pointer:null,allowed:null};libraryBridges.set(setup,b);}return b;}
 const owner=(id,make)=>freeze({create(setup){const r=make(setup);return observe?{...r,snapshot(ctx){const s=r.snapshot(ctx);observe(id,structuredClone(s),ctx.clock);return s;}}:r;}});
 const mailEffects=includeUi?Object.fromEntries(MAIL_IDS.map(id=>[id,binding("mailbox-ui",id,["sprite","sprite-parent-clip"],{mailbox:3,"mail-door":1,"mail-flag":4,"mail-letter":6}[id])])):{};
 const catEffects=includeProjectedCat?{"cat":binding("player-room","cat",["sprite","shape","sprite-parent-clip","projected-authored-target"],8),"coffee-table":binding("player-room","coffee-table",["sprite"],2),"beanbag":binding("player-room","beanbag",["sprite"],2)}:{};
 const mugEffects=includeProjectedMug?{...(!includeProjectedCat?{"cat":binding("player-room","cat",["sprite","sprite-parent-clip"],2),"beanbag":binding("player-room","beanbag",["sprite"],2)}:{}),"coffee-table":binding("player-room","coffee-table",["sprite","projected-authored-target"],5)}:{};
 const libraryEffects=includeLibrary?Object.fromEntries(LIBRARY_IDS.map(id=>[id,binding("library",id,LIBRARY_REQUIRES,NATIVE_LIBRARY_LIMITS[id])])):{};
 const libraryRoutes=includeLibrary?Object.fromEntries(NATIVE_LIBRARY_ROUTES.map(id=>[id,freeze({owner:"library",assetKeys:freeze([...NATIVE_ROUTE_ASSETS[id],"scopeHit"])})])):{};
 const ambientEffects=includeDecorativeAmbient?{"rocket-thruster":binding("decorative-ambient","rocket-thruster",["shape"],DECORATIVE_AMBIENT_MAX)}:{};
 const atlasEffects=includeOriginalAtlas?Object.fromEntries(ORIGINAL_ATLAS_IDS.map(id=>[id,binding('exterior-orrery',id,ORIGINAL_ATLAS_REQUIRES,ORIGINAL_ATLAS_LIMITS[id])])):{};
 const atlasRoutes=includeOriginalAtlas?Object.fromEntries(ORIGINAL_ATLAS_ROUTES.map(id=>[id,freeze({owner:'exterior-orrery',assetKeys:freeze(NATIVE_ROUTE_ASSETS[id].slice())})])):{};
 const monitor=includeMonitorRaster?nativeMonitorBindings("desk-monitor",{raster:true}):null;
 const tv=includePersistentScreens?binding("lounge-media","mountain-screen",["projected-authored-target",PERSISTENT_SCREEN_CAP],1,NATIVE_ROUTE_ASSETS.media):null;
 const typedEffects=includeTypedWii?Object.fromEntries(["cat","coffee-table","beanbag"].map(id=>{const b=catEffects[id]??mugEffects[id];return [id,freeze({...b,requires:freeze([...new Set([...b.requires,TYPED_GESTURE_CAP])]),maxCommands:id==="beanbag"?3:id==="coffee-table"?5:8})];})):{};
 const selectedHooks=includeTypedWii?freeze({...hooks,avatar:freeze({...hooks.avatar,requires:freeze([...hooks.avatar.requires,TYPED_GESTURE_CAP,...(includePlayerExhaust?[EXHAUST_CAP]:[])]),maxCommands:hooks.avatar.maxCommands+(includePlayerExhaust?EXHAUST_PARTICLE_LIMIT:0)})}):hooks;
 const selectedEffects=freeze({...effects,...mailEffects,...catEffects,...mugEffects,...typedEffects,...libraryEffects,...ambientEffects,...atlasEffects,...(monitor?{"desk-monitors":monitor.effect}:{}),...(tv?{"mountain-screen":tv}:{})}),selectedRoutes=freeze({...routes,...(includeProjectedCat?{cat:freeze({owner:"player-room",assetKeys:freeze(NATIVE_ROUTE_ASSETS.cat.slice())})}:{}),...(includeProjectedMug?{mugs:freeze({owner:"player-room",assetKeys:freeze(NATIVE_ROUTE_ASSETS.mugs.slice())})}:{}),...(includeUi?{mailbox:freeze({owner:"mailbox-ui",assetKeys:freeze(NATIVE_ROUTE_ASSETS.mailbox.slice())})}:{}),...libraryRoutes,...atlasRoutes,...(monitor?{monitor:monitor.route}:{}),...(tv?{media:freeze({owner:"lounge-media",assetKeys:freeze(NATIVE_ROUTE_ASSETS.media.slice())})}:{})});
 const full=createNativeScenePlan(map),include=s=>s.kind==="plate"||s.id==="sky"||(s.kind==="effect"?own(selectedEffects,s.id):own(hooks,s.id));
 const selected=full.filter(include),excluded=full.filter(s=>!include(s));
 const inputKeys=[...new Set(["worldMap","sky",...NATIVE_PLATES,...Object.values(selectedEffects).flatMap(b=>b.assetKeys),...Object.values(selectedHooks).flatMap(b=>b.assetKeys),...Object.values(selectedRoutes).flatMap(b=>b.assetKeys)])];
 const fixture=freeze({id:(includeUi?"c75-kitchen-observatory-desk-mail-ui-assembly":"c75-kitchen-observatory-desk-assembly")+(includeProjectedCat?"-projected-cat":"")+(includeProjectedMug?"-projected-mug":"")+(includeCombinedProjectedLounge?"-combined-lounge":"")+(includeLibrary?"-original-library":"")+(includeDecorativeAmbient?"-decorative-ambient":"")+(includeOriginalAtlas?"-original-atlas":"")+(includeOrdinaryWorldPointer?"-ordinary-world-pointer":"")+(includeStaticTreeLocator?"-static-tree-locator":"")+(includeMonitorRaster?"-monitor-raster-pilot":"")+(includePersistentScreens?"-persistent-screen-held":"")+(includeTypedWii?"-typed-wii-source-held":""),effects:freeze(Object.keys(selectedEffects)),hooks:MULTI_HOOKS,routes:freeze(Object.keys(selectedRoutes)),inputKeys:freeze(inputKeys),slotKeys:freeze(selected.map(s=>s.key)),excludedSlotKeys:freeze(excluded.map(s=>s.key)),compile:compileScopedNativeScene,...(includeLibrary?{libraryRegion:NATIVE_LIBRARY_REGION,libraryVisualQualification:"held-strict-rgb"}:{})});
 yes(selected.length+excluded.length===full.length&&excluded.length>0,"Missing explicit scope exclusion");
 const baseCaps=includeProjectedCat||includeProjectedMug?MULTI_PROJECTED_CAT_CAPS:MULTI_CAPS;
 const capacities=640+(includeLibrary?Object.values(NATIVE_LIBRARY_LIMITS).reduce((a,b)=>a+b,0):0)+(includeOriginalAtlas?Object.values(ORIGINAL_ATLAS_LIMITS).reduce((a,b)=>a+b,0):0)+(includeMonitorRaster?3:0)+(includePersistentScreens?1:0)+(includeTypedWii?1:0)+(includePlayerExhaust?selected.filter(s=>s.kind==="hook"&&s.id==="avatar").length*EXHAUST_PARTICLE_LIMIT:0);
 return freeze({fixture,owners:freeze({"player-room":owner("player-room",setup=>{const bridge=includeLibrary?bridgeFor(setup):null;return scopedPlayer(setup,{includeUi,includeProjectedCat,includeProjectedMug,includeLibrary,includeOrdinaryWorldPointer,includeStaticTreeLocator,includeTypedWii,includePlayerExhaust,includeLabPuppy,continuousCustomPointer,includeOriginalSeatActions,libraryBridge:bridge,...(tv?{mediaBridge:mediaBridgeFor(setup)}:{}),...(bridge?{libraryPointer:(x,y)=>{if(!bridge.pointer)throw Error("Missing original library pointer owner");bridge.pointer(x,y);}}:{})});}),"kitchen":owner("kitchen",kitchenRoom),"exterior-orrery":owner("exterior-orrery",includeOriginalAtlas?createOriginalAtlasRoom:exteriorOrrery),...(includeUi?{"mailbox-ui":owner("mailbox-ui",createNativeMailboxUiRoom)}:{}),...(includeLibrary?{"library":owner("library",setup=>createNativeLibraryRoom(setup,bridgeFor(setup),{onlySelectedControllers:includeOriginalAtlas,deferLibraryPaint}))}:{}),...(includeDecorativeAmbient?{"decorative-ambient":owner("decorative-ambient",createDecorativeAmbientRoom)}:{}),...(monitor?{"desk-monitor":owner("desk-monitor",setup=>createMonitorRoomOwner({...setup,capabilities:MONITOR_RASTER_CAPABILITIES,raster:true}))}:{}),...(tv?{"lounge-media":owner("lounge-media",setup=>(()=>{const b=mediaBridgeFor(setup),r=createPersistentTvRoom({...setup,player:b.player,enableTypedWii:includeTypedWii,enableOriginalSpeakers:includeOriginalSpeakers});if(includeTypedWii)b.wake=r.wakeWii;return r;})())}:{})}),effects:selectedEffects,hooks:selectedHooks,routes:selectedRoutes,pointerOwner:"player-room",capabilities:includeLibrary||includeOriginalAtlas||monitor?freeze([...new Set([...baseCaps,...(includeLibrary?LIBRARY_REQUIRES:[]),...(includeOriginalAtlas?ORIGINAL_ATLAS_REQUIRES:[]),...(monitor?MONITOR_RASTER_CAPABILITIES:[]),...(tv?[PERSISTENT_SCREEN_CAP]:[]),...(includeTypedWii?[TYPED_GESTURE_CAP]:[]),...(includePlayerExhaust?[EXHAUST_CAP]:[])])]):baseCaps,maxCommands:capacities,...(monitor?{independentMonitorClick:true}:{}),...(tv?{persistentScreenRaster:true}:{}),...(includeTypedWii?{typedLoungeGestures:true}:{})});
}
