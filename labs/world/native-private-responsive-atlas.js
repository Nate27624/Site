// Private atlas-generation transaction owner. Its public surface exposes only
// frozen measurement plans and opaque prepared tokens, never GL or bitmaps.
// No entry or DOM adapter is wired by this module.
import {NATIVE_PLATES} from "./native-asset-contract.js";
import {planProjectedStaticPlates,plateViewKey,prepareStaticPlateGeneration,validatePreparedStaticPlateGeneration,createVerifiedPlateAcquirer} from "./native-static-projected-plates.js";
import {measurePrivateBootView,transformPrivateBootProjection} from "./native-static-projected-boot.js";
const staticFinishWitnesses=new WeakSet();
export const isPreparedCanonicalStaticFinish=w=>staticFinishWitnesses.has(w);
const F=Object.freeze,need=(ok,why)=>{if(!ok)throw Error("Private responsive atlas HOLD: "+why);};
const eq=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));
const intersects=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
const ids=new Set(NATIVE_PLATES);
function exactMeasurement(m){
 need(m&&typeof m.key==="string"&&m.view&&Array.isArray(m.visual),"missing measured authority");
 const expected=measurePrivateBootView({w:m.view.w,h:m.view.h,dpr:m.dpr,visual:m.visual});
 need(m.key===expected.key&&plateViewKey(m.view)===plateViewKey(expected.view),"foreign measured authority");
 return expected;
}
// The backend supplies the exact preflight-verified dense atlas, original
// frozen map and synchronous borrowed boot plan. Internal callbacks are
// owner-scoped; write cannot be called from the returned publicPort.
export function createPrivateResponsiveAtlasOwner({map,atlas,initialMeasurement,initialPlan,manifestBytes,fetchBytes,hidden,write,guard,maxCommands}){
 need(Object.isFrozen(map)&&atlas.locations.size===55&&atlas.pages.length===2&&atlas.pixels===17777160&&atlas.sourcePixels===16697299&&typeof fetchBytes==="function"&&typeof hidden==="function"&&typeof write==="function"&&typeof guard==="function","exact combined53 source/atlas");
 need(manifestBytes instanceof Uint8Array&&manifestBytes.length>0,"pinned manifest bytes missing");
 const manifest=Uint8Array.from(manifestBytes),plans=new WeakMap();
 let preparedFinish=null,currentDraw=null,drawInput=null,closed=false,invalid=false,active=null,pending=null,inFlight=null,stageOwner=null,drawing=false,retirement=Promise.resolve(),attemptedWrites=0,driverWrites=0,acceptedWrites=0,attemptedPixels=0,acceptedPixels=0,presentations=0,failures=0,zeroWritePresents=0;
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
 function fatal(){if(!invalid){failures++;invalid=true;}active=null;pending=null;drawing=false;preparedFinish=currentDraw=drawInput=null;inFlight?.controller.abort();disposePrepared();}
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
    gate();const acquire=await createVerifiedPlateAcquirer({manifestBytes:manifest,fetchBytes,hidden:()=>hidden()||closed||invalid||controller.signal.aborted});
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
   drawInput=commands;currentDraw={commands:token.source.mode==="projected"?transformPrivateBootProjection(commands,token.source,projection,rects,canvas,maxCommands):commands,token};return currentDraw;
  }catch(e){fatal();throw e;}
 }
 function finishDraw(token){
  live();need(drawing&&(token===pending||token===active),"foreign full draw witness");drawing=false;currentDraw=drawInput=null;
  if(token!==pending)return;
  try{
   need(guard()===true,"authoritative full draw GL guard");
   active=pending;pending=null;presentations++;acceptedWrites+=token.writes;acceptedPixels+=token.pixels;if(!token.boot&&!token.writes)zeroWritePresents++;
  }catch(e){fatal();throw e;}
 }
 // Split source prerequisite for the later shared post-draw guard.
 // No static acceptance changes until the backend has checked the actual
 // canonical draw and its GL guard. Ordinary finishDraw remains untouched.
 function readyFinish(draw,canonical,canvas){
  live();const token=draw?.token;
  need(!preparedFinish&&drawing&&draw===currentDraw&&canonical?.commands===drawInput&&(token===pending||token===active)&&canonical?.key===token.plan.viewKey&&canonical.geometry.width===canvas.width&&canonical.geometry.height===canvas.height&&eq(canonical.geometry.projection,token.plan.view.projection),"foreign canonical static draw");
  const promote=token===pending,nextPresentations=presentations+(promote?1:0),nextWrites=acceptedWrites+(promote?token.writes:0),nextPixels=acceptedPixels+(promote?token.pixels:0),nextZero=zeroWritePresents+(promote&&!token.boot&&!token.writes?1:0);
  const stage={};preparedFinish=stage;
  const identityValid=()=>!closed&&!invalid&&drawing&&preparedFinish===stage&&currentDraw===draw&&(promote?pending===token:active===token&&pending===null);
  const valid=()=>identityValid()&&canvas.width===canonical.geometry.width&&canvas.height===canonical.geometry.height;
  const witness=F({needsFullGuard:promote,generationKey:token.plan.generationKey,valid,commit(){
   if(!identityValid())return false;
   preparedFinish=currentDraw=drawInput=null;drawing=false;
   if(promote){active=token;pending=null;presentations=nextPresentations;acceptedWrites=nextWrites;acceptedPixels=nextPixels;zeroWritePresents=nextZero;}
   return true;
  }});staticFinishWitnesses.add(witness);return witness;
 }
 function failedDraw(){if(drawing||pending)fatal();}
 function park(){if(closed||invalid)return;if(preparedFinish){fatal();return;}inFlight?.controller.abort();disposePrepared();if(pending&&!pending.boot)fatal();}
 function retire(){if(closed)return;closed=true;active=null;pending=null;drawing=false;preparedFinish=currentDraw=drawInput=null;inFlight?.controller.abort();disposePrepared();}
 // Opaque generation methods. No direct texture write or framebuffer access.
 const publicPort=F({planFor,needsWrites,prepare,discard,begin,retire,drain:()=>retirement,snapshot});
 return F({publicPort,beginDraw,finishDraw,readyFinish,failedDraw,park,retire,snapshot});
}
