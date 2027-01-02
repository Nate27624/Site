import {reverseGlassMap,isGlassMap} from "./native-greenhouse-glass.js";
import {isIvyMap} from "./native-workshop-ivy.js";
import {isCabinetDrawerMap} from "./native-cabinet-drawers.js";
import {reverseRuntimeGearMap} from "./native-original-lab-gear.js";
import {reverseSakuraMap} from "./native-sakura-isle-room.js";
import {reverseOuterMap} from "./native-original-west-isle.js";
// Private atlas-generation transaction owner. Its public surface exposes only
// frozen measurement plans and opaque prepared tokens, never GL or bitmaps.
// No entry or DOM adapter is wired by this module.
import {reverseRoofMap} from "./native-observatory-roof-motion.js";
import {reverseStarDialMap} from "./native-star-dial-room.js";
import {assertVaultDishMap} from "./native-vault-dish-map.js";
import {NATIVE_PLATES} from "./native-asset-contract.js";
import {assertComposedTableSeal} from "./native-study-workshop-table.js";
import {planProjectedStaticPlates,plateViewKey,prepareStaticPlateGeneration,validatePreparedStaticPlateGeneration,createVerifiedPlateAcquirer} from "./native-static-projected-plates.js";
import {measurePrivateBootView,transformPrivateBootProjection} from "./native-static-projected-boot.js";
const F=Object.freeze,need=(ok,why)=>{if(!ok)throw Error("Private responsive atlas HOLD: "+why);};
const eq=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));
const intersects=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
const ids=new Set(NATIVE_PLATES);
function exactMeasurement(m){
 need(m&&typeof m.key==="string"&&m.view&&Array.isArray(m.visual),"missing measured authority");
 const expected=measurePrivateBootView({w:m.view.w,h:m.view.h,dpr:m.dpr,visual:m.visual,rasterPolicy:m.rasterPolicy??"balanced"});
 need(m.key===expected.key&&plateViewKey(m.view)===plateViewKey(expected.view),"foreign measured authority");
 return expected;
}
// The backend supplies the exact preflight-verified dense atlas, original
// frozen map and synchronous borrowed boot plan. Internal callbacks are
// owner-scoped; write cannot be called from the returned publicPort.
export function createPrivateResponsiveAtlasOwner({map,atlas,initialMeasurement,initialPlan,manifestBytes,fetchBytes,hidden,write,guard,maxCommands,privateRackVariant=false,privateStudyBooksVariant=false,privateWorkshopVariant=false,privateStarBeam=false,privateTableLightVariant=false,privateStudyVaultVariant=false,privateStarProjector=false,privateCabinetDrawers=false,privateIvy=false,privateGearVariant=false,privateStarDial=false,privateSakura=false,privateWestIsle=false,privateRoofMotion=false,privateGlass=false}){
 need(Object.isFrozen(map)&&atlas.locations.size===55&&atlas.pages.length===2&&atlas.pixels===17777160&&atlas.sourcePixels===16697299&&typeof fetchBytes==="function"&&typeof hidden==="function"&&typeof write==="function"&&typeof guard==="function","exact combined53 source/atlas");
 need(manifestBytes instanceof Uint8Array&&manifestBytes.length>0,"pinned manifest bytes missing");
 const glassPredecessor=privateGlass?reverseGlassMap(map):map;need(!privateGlass||privateRoofMotion&&privateWestIsle&&isGlassMap(map),"exact original greenhouse source");const roofPredecessor=privateRoofMotion?reverseRoofMap(glassPredecessor):glassPredecessor;const outerPredecessor=privateWestIsle?reverseOuterMap(roofPredecessor):roofPredecessor;need(!privateWestIsle||privateSakura&&privateIvy,"exact original west source");const sakuraPredecessor=privateSakura?reverseSakuraMap(outerPredecessor):outerPredecessor;const dialPredecessor=privateStarDial?reverseStarDialMap(sakuraPredecessor):sakuraPredecessor;need(!privateStarDial||privateStudyVaultVariant,"exact original dial predecessor");
 need(!privateStarProjector||privateStarBeam&&privateStudyVaultVariant&&map.starProjectorMotion?.cleanPlateSha256==="ca844363f5dfe1be20cffaa954d8cc2b76eec086cd3857675b16f020048c6873","exact final overlapping projector composition");
 need(!privateIvy||privateCabinetDrawers&&privateGearVariant&&isIvyMap(map),"exact original ivy source");
 need(!privateCabinetDrawers||privateStarProjector&&privateStudyVaultVariant&&privateStarBeam&&privateTableLightVariant&&isCabinetDrawerMap(map),"exact original cabinet source");
 need(!privateSakura||privateStarProjector&&privateStudyVaultVariant&&map.sakuraMotion?.cleanPlateSha256==="aef1f7d3c17f9ee72d7b25748dde2f808e661f6b25db85d38a9d4c7109dcef05"&&map.sakuraMotion.vaultOverlap===0&&map.sakuraMotion.dishOverlap===0,"exact selected island source");
 need(!privateStarBeam||privateRackVariant&&map.starBeamMotion?.cleanPlateSha256==="e1afd64cb00001709b7a9ff307a1b4fb0b26aa63bc3197a7d6896dfc9fad4aed","exact beam source");
 need(!privateRackVariant||map.serverRackMotion?.hitSha256==="0ccc8b6fba771a7adb901e7aa16b816aaf575a51580c03861337674a8541f140","exact verified rack variant");
 if(privateStudyBooksVariant&&privateWorkshopVariant)assertComposedTableSeal(privateGearVariant?reverseRuntimeGearMap(dialPredecessor):dialPredecessor);
 else if(privateStudyBooksVariant)need(privateRackVariant&&map.studyBooksMotion?.cleanPlateSha256==="0175ddc75687ef1499a4052f54c63860fe11fbdef8e15fd8be2b3c6f63841682","exact standalone study variant");
 else if(privateWorkshopVariant)need(privateRackVariant&&map.workshopDisplayScopeMotion?.captureRun===53240370213,"exact standalone workshop variant");
 if(privateStudyVaultVariant){need(privateStarBeam&&privateTableLightVariant&&privateStudyBooksVariant&&privateWorkshopVariant,"exact enhanced65 predecessor");assertVaultDishMap(privateGearVariant?reverseRuntimeGearMap(dialPredecessor):dialPredecessor);}
 const manifest=Uint8Array.from(manifestBytes),plans=new WeakMap();
 let closed=false,invalid=false,active=null,pending=null,inFlight=null,stageOwner=null,drawing=false,retirement=Promise.resolve(),attemptedWrites=0,driverWrites=0,acceptedWrites=0,attemptedPixels=0,acceptedPixels=0,presentations=0,failures=0,zeroWritePresents=0;
 const live=()=>need(!closed&&!invalid&&!hidden(),"owner unavailable");
 const planFor=measurement=>{
  live();const m=exactMeasurement(measurement),source=planProjectedStaticPlates(map,atlas,m.view);
  need(!source.eligible||source.mode==="projected","eligible projected generation exceeds source cap");
  const port=F({view:m.view,viewKey:m.key,generationKey:source.viewKey,mode:source.mode});
  plans.set(port,source);return port;
 };
 const sourceFor=plan=>{const source=plans.get(plan);need(source,"foreign generation plan");return source;};
 const initial=planFor(initialMeasurement),source=sourceFor(initial);
 need(initialPlan&&initialPlan.viewKey===source.viewKey&&initialPlan.mode===source.mode&&JSON.stringify(initialPlan.rows)===JSON.stringify(source.rows),"boot generation source seal mismatch");
 pending={plan:initial,source,writes:0,pixels:0,boot:true,drawn:false};
 const snapshot=()=>F({activeKey:active?.plan.viewKey??null,activeGenerationKey:active?.plan.generationKey??null,activeMode:active?.plan.mode??null,pendingKey:pending?.plan.viewKey??null,pendingMode:pending?.plan.mode??null,invalid,closed,preparing:!!inFlight,prepared:!!stageOwner,attemptedWrites,driverWrites,acceptedWrites,attemptedPixels,acceptedPixels,presentations,zeroWritePresents,failures,atlasPages:2,atlasPixels:17777160});
 const disposePrepared=()=>{if(stageOwner){const o=stageOwner;stageOwner=null;o.signal?.removeEventListener("abort",o.cancel);o.stage.dispose();}};
 function fatal(){if(!invalid){failures++;invalid=true;}active=null;pending=null;drawing=false;inFlight?.controller.abort();disposePrepared();}
 function needsWrites(plan){const next=sourceFor(plan);need(active,"initial full draw not accepted");return next.viewKey!==active.source.viewKey&&(next.mode==="projected"||active.source.mode==="projected");}
 async function prepare(plan,{signal}={}){
  live();const next=sourceFor(plan);need(active&&!pending&&!drawing&&!inFlight&&!stageOwner&&needsWrites(plan),"generation preparation not available");
  const controller=new AbortController(),cancel=()=>{controller.abort();if(stageOwner?.controller===controller)disposePrepared();};
  if(signal?.aborted)controller.abort();else signal?.addEventListener("abort",cancel,{once:true});
  const token={controller,promise:null};inFlight=token;
  const gate=()=>{live();need(inFlight===token&&!controller.signal.aborted,"canceled stale generation preparation");};
  token.promise=(async()=>{
   let stage=null;
   try{
    gate();const acquire=await createVerifiedPlateAcquirer({manifestBytes:manifest,fetchBytes,privateRackVariant,privateStudyBooksVariant,privateWorkshopVariant,privateStarBeam,privateTableLightVariant,privateStudyVaultVariant,privateStarProjector,privateGearVariant,privateStarDial,privateSakura,privateWestIsle,hidden:()=>hidden()||closed||invalid||controller.signal.aborted});
    gate();stage=await prepareStaticPlateGeneration(next,{acquire,gate,signal:controller.signal});gate();
    validatePreparedStaticPlateGeneration(stage,next);const opaque=F({});stageOwner={opaque,plan,stage,controller,signal,cancel};stage=null;return opaque;
   }finally{stage?.dispose();if(stageOwner?.controller!==controller)signal?.removeEventListener("abort",cancel);if(inFlight===token)inFlight=null;}
  })();
  retirement=token.promise.then(()=>{},()=>{});
  return token.promise;
 }
 function discard(token){need(stageOwner?.opaque===token,"foreign prepared generation");disposePrepared();return true;}
 function validateRows(stage,next){
  validatePreparedStaticPlateGeneration(stage,next);const images=new Set(),seen=[];
  for(const row of stage.writes){
   const loc=atlas.locations.get(row.id),r=row.rect;
   need(ids.has(row.id)&&loc&&loc.page===row.page&&r.every(Number.isSafeInteger)&&r[2]>0&&r[3]>0&&r[0]>=loc.x&&r[1]>=loc.y&&r[0]+r[2]<=loc.x+loc.width&&r[1]+r[3]<=loc.y+loc.height,"source owner bounds");
   need(!images.has(row.image),"duplicate source bitmap");images.add(row.image);
   for(const [key,other] of atlas.locations)if(key!==row.id&&other.page===row.page)need(!intersects(r,[other.x,other.y,other.width,other.height]),"source write overlaps foreign slot");
   for(const q of seen)if(q.page===row.page)need(!intersects(r,q.rect),"overlapping staged source writes");seen.push(row);
  }
  const pixels=stage.writes.reduce((n,r)=>n+r.rect[2]*r.rect[3],0);
  need(pixels===(next.mode==="projected"?next.projectedPixels:next.sourcePixels),"exact source pixel total");return pixels;
 }
 // The caller has already suspended UI/input/scheduler. Validation happens
 // before any mutation; writes and pending source adoption are synchronous.
 function begin(plan,token=null){
  live();const next=sourceFor(plan);need(active&&!pending&&!drawing&&!inFlight,"overlapping generation transaction");
  const required=needsWrites(plan);
  let stage=null,pixels=0;
  if(required){need(stageOwner?.opaque===token&&stageOwner.plan===plan&&!stageOwner.controller.signal.aborted,"foreign or reused prepared generation");stage=stageOwner.stage;pixels=validateRows(stage,next);}
  else need(token===null&&!stageOwner,"zero-write generation cannot consume source stage");
  try{
   if(stage){need(guard()===true,"pre-mutation GL guard");for(const row of stage.writes){live();attemptedWrites++;attemptedPixels+=row.rect[2]*row.rect[3];need(write(row)===true,"source write rejected");driverWrites++;}need(guard()===true,"post-mutation GL guard");}
   // Persist only metadata, not any borrowed or prepared bitmap.
   pending={plan,source:next,writes:stage?.writes.length??0,pixels,boot:false,drawn:false};
   disposePrepared();return true;
  }catch(e){fatal();throw e;}
 }
 // The backend calls this immediately before its original full world draw;
 // no alternate renderer or raster pass. A pending plan may be drawn once.
 function beginDraw(commands,projection,rects,canvas){
  live();need(!drawing,"reentrant static generation draw");
  const token=pending??active;need(token,"no authoritative static generation");
  try{
   const view=token.plan.view;
   need(canvas.width===view.width&&canvas.height===view.height&&eq(projection,view.projection)&&rects.length===1&&eq(rects[0],[0,0,canvas.width,canvas.height]),"draw differs from measured generation");
   if(pending){need(!pending.drawn,"pending draw already attempted");pending.drawn=true;}
   drawing=true;
   return {commands:token.source.mode==="projected"?transformPrivateBootProjection(commands,token.source,projection,rects,canvas,maxCommands):commands,token};
  }catch(e){fatal();throw e;}
 }
 function finishDraw(token){
  live();need(drawing&&(token===pending||token===active),"foreign full draw witness");drawing=false;
  if(token!==pending)return;
  try{
   need(guard()===true,"authoritative full draw GL guard");
   active=pending;pending=null;presentations++;acceptedWrites+=token.writes;acceptedPixels+=token.pixels;if(!token.boot&&!token.writes)zeroWritePresents++;
  }catch(e){fatal();throw e;}
 }
 function failedDraw(){if(drawing||pending)fatal();}
 function park(){if(closed||invalid)return;inFlight?.controller.abort();disposePrepared();if(pending&&!pending.boot)fatal();}
 function retire(){if(closed)return;closed=true;active=null;pending=null;drawing=false;inFlight?.controller.abort();disposePrepared();}
 // Opaque generation methods. No direct texture write or framebuffer access.
 const publicPort=F({planFor,needsWrites,prepare,discard,begin,retire,drain:()=>retirement,snapshot});
 return F({publicPort,beginDraw,finishDraw,failedDraw,park,retire,snapshot});
}
