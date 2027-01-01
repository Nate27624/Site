import {ownsNativeCatDreamRoom} from "./native-multi-region.js";
import {CAT_DREAM_CONTROLLER_CAP} from "./native-cat-dream-controller-witness.js";
import {isCatDreamControllerWitness} from "./native-shared-player-room.js";
import {compileNativeScene,compileScopedNativeScene,createNativeScenePlan,nativeSceneRequirements} from "./native-scene-order.js";
import {createNativeFrameScheduler,createNativeProfiler} from "./native-frame-lifecycle.js";
import {NATIVE_ASSET_ALIASES,PROVIDER_ASSETS} from "./native-asset-contract.js";
import {FULL_NATIVE_EFFECTS,FULL_NATIVE_HOOKS,FULL_NATIVE_PLATES,FULL_NATIVE_INPUT_ORDER,NATIVE_ROUTE_ASSETS} from "./native-world-contract.js";
const freeze=Object.freeze,own=(o,k)=>Object.hasOwn(o,k);
// Direct-manipulation browsers may emit the normal implicit pointerleave
// after accepted pointerup but before the associated trusted click. Keep
// only that exact completion authority for a bounded event/receipt interval.
const DIRECT_CLICK_MS=500;
function require(ok,why){if(!ok)throw Error(why);}
function unique(xs,label){require(Array.isArray(xs)&&xs.every(x=>typeof x==="string"&&x)&&new Set(xs).size===xs.length,"Invalid "+label);return xs;}
function sameSet(a,b){return a.length===b.length&&a.every(x=>b.includes(x));}
function plainFrozen(value,seen=new Set(),done=new WeakSet()){
 if(value===null||["string","boolean","undefined"].includes(typeof value))return value;
 if(typeof value==="number"){require(Number.isFinite(value),"Nonfinite native snapshot");return value;}
 require(value&&typeof value==="object"&&(Array.isArray(value)||[null,Object.prototype].includes(Object.getPrototypeOf(value))),"Snapshot must be detached plain data");
 require(!seen.has(value),"Cyclic native snapshot");if(done.has(value))return value;seen.add(value);
 for(const v of Object.values(value))plainFrozen(v,seen,done);seen.delete(value);done.add(value);
 return freeze(value);
}
// Provider registrations are metadata, not mutable controllers. A room owner
// adapts original source state once per fixed step and returns detached, plain
// snapshots containing precomputed emissions for every owned painter slot.
// Thus draw never invokes a room controller (including mailbox sync events).
export function validateNativeWorldAssembly({fixture=null,owners,effects,hooks,routes,pointerOwner,capabilities,maxCommands=1024,independentMonitorClick=false,persistentScreenRaster=false,typedLoungeGestures=false}){
 require(owners&&effects&&hooks&&routes,"Missing world assembly registrations");
 const caps=unique(capabilities,"world capabilities");require(caps.includes("sprite"),"Missing native sprite capability");
 require(Number.isSafeInteger(maxCommands)&&maxCommands>0,"Invalid native command limit");
 const expectedEffects=fixture?unique(fixture.effects??[],"fixture effects"):FULL_NATIVE_EFFECTS;
 const expectedHooks=fixture?unique(fixture.hooks??[],"fixture hooks"):FULL_NATIVE_HOOKS;
 const expectedRoutes=fixture?unique(fixture.routes??[],"fixture input routes"):FULL_NATIVE_INPUT_ORDER;
 if(fixture){
  require(typeof fixture.id==="string"&&fixture.id&&typeof fixture.compile==="function","Explicit scoped fixture compiler required");
  unique(fixture.slotKeys,"fixture painter slots");require(fixture.slotKeys.length>0,"Empty fixture painter scope");
  const keys=unique(fixture.inputKeys,"fixture asset keys");require(keys.includes("worldMap"),"Fixture requires canonical world map");
  for(const k of keys)require(own(NATIVE_ASSET_ALIASES,k),"Unknown fixture native asset "+k);
  require(expectedEffects.every(x=>FULL_NATIVE_EFFECTS.includes(x))&&expectedHooks.every(x=>FULL_NATIVE_HOOKS.includes(x))&&expectedRoutes.every(x=>FULL_NATIVE_INPUT_ORDER.includes(x)),"Unexpected fixture effect/hook/input");
 }
 require(sameSet(Object.keys(effects),expectedEffects)&&sameSet(Object.keys(hooks),expectedHooks),"Missing/unexpected native effect or hook registrations");
 require(sameSet(Object.keys(routes),expectedRoutes),"Missing/unexpected native source input routes");
 require(typeof pointerOwner==="string"&&own(owners,pointerOwner),"Missing native pointer owner");
 require(typeof independentMonitorClick==="boolean","Invalid independent monitor option");
 if(independentMonitorClick)require(fixture&&expectedRoutes.includes("monitor")&&effects["desk-monitors"]&&routes.monitor?.owner===effects["desk-monitors"].owner&&routes.monitor.owner!==pointerOwner,"Independent monitor requires explicit scoped original route and owner");
 require(typeof persistentScreenRaster==="boolean","Invalid persistent screen option");
 if(persistentScreenRaster)require(fixture&&independentMonitorClick&&caps.includes("native-persistent-screen-raster")&&caps.includes("native-monitor-raster")&&effects["mountain-screen"]?.owner==="lounge-media"&&routes.media?.owner==="lounge-media"&&pointerOwner!=="lounge-media","Persistent screen requires explicit owned original TV and monitor scope");
 require(typeof typedLoungeGestures==="boolean","Invalid typed gesture option");if(typedLoungeGestures)require(persistentScreenRaster&&caps.includes("native-owned-typed-lounge-gesture-source"),"Explicit typed source scope required");
 const used=new Set([pointerOwner]),assetKeys=new Set();
 for(const [kind,table] of [["effect",effects],["hook",hooks]])for(const [id,b] of Object.entries(table)){
  require(b&&own(owners,b.owner),"Unknown room owner "+kind+":"+id);used.add(b.owner);
  require(Number.isSafeInteger(b.maxCommands)&&b.maxCommands>0,"Unbounded native provider "+id);
  const needs=unique(b.requires,"provider capabilities "+id);require(needs.length>0&&needs.every(k=>caps.includes(k)),"Missing native capability for "+id);
  const inputs=unique(b.assetKeys,"provider asset keys "+id);require(inputs.every(k=>own(NATIVE_ASSET_ALIASES,k)),"Unknown provider asset "+id);
  for(const k of PROVIDER_ASSETS[id]??[])require(inputs.includes(k),"Missing declared provider asset "+k+" for "+id);
  for(const k of inputs)assetKeys.add(k);
 }
 for(const [id,r] of Object.entries(routes)){
  require(r&&own(owners,r.owner),"Unknown source input route owner "+id);used.add(r.owner);
  const inputs=unique(r.assetKeys,"source route assets "+id);require(inputs.every(k=>own(NATIVE_ASSET_ALIASES,k)),"Unknown source route asset "+id);
  for(const k of NATIVE_ROUTE_ASSETS[id])require(inputs.includes(k),"Missing source route asset "+k+" for "+id);
  for(const k of inputs)require(fixture?fixture.inputKeys.includes(k):k==="worldMap"||assetKeys.has(k),"Source route asset not backed by declared loaded input "+k);
 }
 require(sameSet(Object.keys(owners),[...used]),"Unused or missing room owners");
 for(const [id,o] of Object.entries(owners))require(o&&typeof o.create==="function","Missing room owner factory "+id);
 if(fixture)for(const k of assetKeys)require(fixture.inputKeys.includes(k),"Fixture omitted provider asset "+k);
 return freeze({mode:fixture?"fixture":"full",effects:freeze([...expectedEffects]),hooks:freeze([...expectedHooks]),routes:freeze(FULL_NATIVE_INPUT_ORDER.filter(x=>expectedRoutes.includes(x))),capabilities:freeze([...caps]),maxCommands,assetKeys:freeze([...assetKeys]),fullWorld:!fixture});
}
function registrations(table){
 // Native compiler receives immutable per-frame snapshots, not room objects.
 // Every source provider must explicitly emit an inactive reason if absent.
 return Object.fromEntries(Object.entries(table).map(([id,b])=>[id,freeze({
  requires:freeze([...b.requires]),assetKeys:freeze([...b.assetKeys]),maxCommands:b.maxCommands,
  emit(frame,slot){const row=frame.rooms[b.owner]?.slots?.[slot.key];require(row,"Missing room emission "+slot.key);return row;}
 })]));
}
function fixturePlan(plan,fixture){
 const filter=plan.filter(s=>fixture.slotKeys.includes(s.key));
 require(filter.length===fixture.slotKeys.length&&filter.every((s,i)=>s.key===fixture.slotKeys[i]),"Scoped fixture painter keys/order mismatch");
 const e=[...new Set(filter.filter(s=>s.kind==="effect").map(s=>s.id))],h=[...new Set(filter.filter(s=>s.kind==="hook"&&s.id!=="sky").map(s=>s.id))];
 require(sameSet(e,fixture.effects??[])&&sameSet(h,fixture.hooks??[]),"Scoped fixture painter/provider mismatch");
 for(const s of filter)if(s.kind==="plate"||s.id==="sky")require(fixture.inputKeys.includes(s.id),"Fixture omitted plate "+s.id);
 return freeze(filter);
}
export function createNativeWorldRuntime(options){
 const assembly=validateNativeWorldAssembly(options);
 const {fixture:rawFixture=null,owners:rawOwners,effects:rawEffects,hooks:rawHooks,routes:rawRoutes,pointerOwner,registryFactory,backendFactory,readView,projectPointer,
  doc=globalThis.document,request=fn=>requestAnimationFrame(fn),cancel=id=>cancelAnimationFrame(id),
  now=()=>performance.now(),wallNow=()=>Date.now(),reduced=()=>false,isInputBlocked,uiFactory=null,stepMs=1000/60,maxDelta=50,
  profile=false,onError=()=>{},debugTrace=false,debugInputQueue=false,maxQueuedInputs=256,independentMonitorClick=false,persistentScreenRaster=false,typedLoungeGestures=false,catDreamSourceComposeOnly=false}=options;
 require(typeof catDreamSourceComposeOnly==='boolean'&&assembly.capabilities.includes(CAT_DREAM_CONTROLLER_CAP)===catDreamSourceComposeOnly,'HOLD cat dream scope is source-compose only');
 if(catDreamSourceComposeOnly)require(rawFixture?.compile===compileScopedNativeScene&&rawFixture.slotKeys.length===54&&rawFixture.slotKeys.includes('effect:cat-dreams'),'HOLD exact actual scoped compiler and 54-slot fixture');
 const fixture=rawFixture?freeze({...rawFixture,inputKeys:freeze([...rawFixture.inputKeys]),slotKeys:freeze([...rawFixture.slotKeys]),effects:freeze([...(rawFixture.effects??[])]),hooks:freeze([...(rawFixture.hooks??[])]),routes:freeze([...(rawFixture.routes??[])])}):null;
 const copyDecl=table=>freeze(Object.fromEntries(Object.entries(table).map(([id,b])=>[id,freeze({...b,requires:freeze([...b.requires]),assetKeys:freeze([...b.assetKeys])})])));
 const effectDecl=copyDecl(rawEffects),hookDecl=copyDecl(rawHooks),factories=freeze(Object.fromEntries(Object.entries(rawOwners).map(([id,b])=>[id,freeze({create:b.create})]))),routes=freeze(Object.fromEntries(Object.entries(rawRoutes).map(([id,b])=>[id,freeze({...b,assetKeys:freeze([...b.assetKeys])})])));
 require(doc&&typeof registryFactory==="function"&&typeof backendFactory==="function"&&typeof readView==="function"&&typeof projectPointer==="function","Missing native runtime adapter");
 require(fixture||typeof isInputBlocked==="function"||typeof uiFactory==="function","Full native runtime requires original UI input gate");
 require(Number.isSafeInteger(maxQueuedInputs)&&maxQueuedInputs>=4,"Invalid input queue capacity");
 require(!debugInputQueue||fixture&&debugTrace===true,"Input queue witness is scoped diagnostic only");
 const hidden=()=>doc.hidden;let profiler=null;
 const effects=registrations(effectDecl),hooks=registrations(hookDecl);
 let targetsParked=false,status="new",started=false,disposed=false,booting=false,bootEpoch=0,registry=null,assets=null,backend=null,compiled=null,map=null,roomInstances={},frame=null,slotOwners=new Map(),backendGeneration=0,recoveryCount=0,texturePin=null;
 let monitorCandidate=null,independentMonitorActions=0;
 let revision=0,queue=[],candidate=null,failure=null,bootCount=0,updateCount=0,submitted=0,hitActions=0,rejectedInput=0,viewDirty=false,queuedGesture=false;
 let diagnosticSerial=0,lastDrained=freeze([]),lastDrainedRevision=null;
 const inputWitness=e=>freeze({serial:e.diagnosticSerial,type:e.type,pointerId:e.pointerId,pointerType:e.pointerType,noRelatedTarget:e.noRelatedTarget});
 const commands=[],trace=[];
 let ui=null,lastView=null,uiDirty=false;
 let dreamCompose=null,dreamVisibility=0,dreamCompositions=0;
 function revokeDream(){dreamCompose=null;}
 function parkDream(){if(catDreamSourceComposeOnly){revokeDream();dreamVisibility++;roomInstances[pointerOwner]?.parkCatDreamWitness?.();}}
 function resumeDream(){if(catDreamSourceComposeOnly&&frame){roomInstances[pointerOwner].resumeCatDreamWitness({clock:{revision:frame.revision,t:frame.t,reduced:frame.reduced,visible:true}});}}
 function consumeCatDreamCompose(){const row=dreamCompose;revokeDream();if(!catDreamSourceComposeOnly||hidden()||disposed||status!=='ready'||uiDirty||viewDirty||queue.length||!row)return null;return row.frame===frame&&row.view===lastView&&row.backendGeneration===backendGeneration&&row.visibilityGeneration===dreamVisibility&&ownsNativeCatDreamRoom(roomInstances[pointerOwner],frame.rooms[pointerOwner])?row:null;}
 let readyResolve,readyReject;const ready=new Promise((r,j)=>{readyResolve=r;readyReject=j;});
 // Suppress unhandled rejection for a caller that only observes status.
 ready.catch(()=>{});
 const clock=()=>freeze({revision,t:revision*stepMs/1000,wallMs:wallNow(),reduced:!!reduced(),visible:true});
 function gate(){require(!disposed&&!hidden(),"Native world hidden or disposed");}
 function context(c,view){return freeze({clock:c,view,frame,worldMap:map,...(ui?{ui:freeze({state:plainFrozen(ui.state()),hitMailbox:ui.hitMailbox,activateMailbox:ui.activateMailbox})}:{})});}
 function blocked(ctx){return !!ui?.blocked()||!!isInputBlocked?.(frame,ctx);}
 function clearGesture(){candidate=monitorCandidate=null;queue=[];queuedGesture=false;}
 function uiChanged(){if(catDreamSourceComposeOnly)revokeDream();clearGesture();uiDirty=true;scheduler.wake();}
 function capture(c,view){
  const ctx=context(c,view),rooms=Object.create(null);
  for(const [id,room] of Object.entries(roomInstances)){
   gate();const snap=room.snapshot(ctx);require(snap&&snap.slots&&typeof snap.slots==="object","Missing room snapshot slots "+id);
   const owned=slotOwners.get(id)??[];require(sameSet(Object.keys(snap.slots),owned),"Missing/unexpected room painter slot "+id);
   for(const key of owned){const row=snap.slots[key];require(row&&Array.isArray(row.commands)&&(row.commands.length||typeof row.inactive==="string"&&row.inactive),"Unexplained room painter omission "+key);}
   rooms[id]=plainFrozen(snap);
  }
  frame=freeze({revision:c.revision,t:c.t,wallMs:c.wallMs,reduced:c.reduced,rooms:freeze(rooms)});uiDirty=false;
 }
 function currentView(){gate();const v=readView();require(v&&Number.isFinite(v.skyScale)&&v.skyScale>0&&Array.isArray(v.projection)&&Array.isArray(v.rects)&&v.rects.length,"Invalid native view");lastView=plainFrozen(v);ui?.resize(lastView);return lastView;}
 function pointFor(e,view){const p=projectPointer(e,view);require(p&&Array.isArray(p.point)&&p.point.length===2&&p.point.every(Number.isFinite)&&Number.isFinite(p.unit)&&p.unit>0,"Invalid source pointer projection");return plainFrozen({point:[...p.point],unit:p.unit});}
 function hit(p,ctx){
  if(blocked(ctx))return null;
  for(const id of assembly.routes){if(independentMonitorClick&&id==="monitor")continue;const r=routes[id],owner=roomInstances[r.owner],target=owner.hit(id,p,ctx);
   require(target===null||typeof target==="string"&&target,"Invalid source hit owner "+id);
   if(target!==null)return {id,owner:r.owner,target};
  }return null;
 }
 const matches=(a,b)=>a&&b&&a.id===b.id&&a.owner===b.owner&&a.target===b.target;
 const withinDirectCompletion=(a,e)=>Number.isFinite(a.upAt)&&Number.isFinite(a.upReceived)&&
  e.inputTime>=a.upAt&&e.inputTime-a.upAt<=DIRECT_CLICK_MS&&e.receivedAt>=a.upReceived&&e.receivedAt-a.upReceived<=DIRECT_CLICK_MS;
 // Original monitor click is independent of the primary pointerdown
 // action. Retain the runtime's trusted down/up/click authority, but do not
 // substitute the primary hit or its down anchor for the actual click point.
 // An unrelated original action at the same point runs first; newly opened
 // modal state suppresses the monitor just like the original click listener.
 function samePointer(a,e){return a&&a.pointerId===e.pointerId&&a.pointerType===e.pointerType&&a.button===e.button;}
 function directLeave(a,e){return e.type==="pointerleave"&&a?.up&&!a.implicitLeave&&(a.pointerType==="touch"||a.pointerType==="pen")&&e.pointerId===a.pointerId&&e.pointerType===a.pointerType&&a.button===0&&(e.button===-1||e.button===a.button)&&e.buttons===0&&e.noRelatedTarget&&withinDirectCompletion(a,e);}
 function monitorEvent(e){
  if(!independentMonitorClick)return;
  if(monitorCandidate?.implicitLeave&&!withinDirectCompletion(monitorCandidate,e))monitorCandidate=null;
  if(e.type==="pointerdown"){monitorCandidate={pointerId:e.pointerId,pointerType:e.pointerType,button:e.button,up:false};return;}
  if(e.type==="pointerup"){
   if(samePointer(monitorCandidate,e)&&!monitorCandidate.implicitLeave){monitorCandidate.up=true;monitorCandidate.upAt=e.inputTime;monitorCandidate.upReceived=e.receivedAt;}else monitorCandidate=null;
  }else if(e.type==="pointercancel"||e.type==="pointerleave"){
   if(directLeave(monitorCandidate,e))monitorCandidate.implicitLeave=true;else monitorCandidate=null;
  }else if(e.type==="pointermove"&&monitorCandidate?.implicitLeave)monitorCandidate=null;
 }
 function commitMonitor(arm,e,p,c,view){
  if(!independentMonitorClick||!arm?.up||!samePointer(arm,e)||arm.implicitLeave&&!withinDirectCompletion(arm,e)||c.reduced)return;
  const ctx=context(c,view);if(blocked(ctx))return;
  const owner=roomInstances[routes.monitor.owner],target=owner.hit("monitor",p,ctx);
  require(target===null||target==="desk-monitors","Invalid original independent monitor target");
  if(target===null)return;
  const acted=owner.activate("monitor",target,p,ctx);
  require(typeof acted==="boolean","Independent monitor activation must report acceptance");if(acted)independentMonitorActions++;
 }
 function processInput(e,c,view){
  const ctx=context(c,view),pointer=roomInstances[pointerOwner];
  if(blocked(ctx)){candidate=monitorCandidate=null;return;}
  if(e.type!=="click")monitorEvent(e);
  if(candidate?.implicitLeave&&(!withinDirectCompletion(candidate,e)))candidate=null;
  if(e.type==="pointercancel"||e.type==="pointerleave"){
   // Chrome touch EventTiming: down -> up -> lostpointercapture -> out/leave
   // -> touchend -> click, all the same interaction. This leave is not a
   // cancellation. The original pointer owner still receives the leave;
   // only the already accepted click authority is retained.
   const direct=e.type==="pointerleave"&&candidate?.up&&!candidate.implicitLeave&&
    (candidate.pointerType==="touch"||candidate.pointerType==="pen")&&
    e.pointerId===candidate.pointerId&&e.pointerType===candidate.pointerType&&
    candidate.button===0&&(e.button===-1||e.button===candidate.button)&&e.buttons===0&&e.noRelatedTarget&&withinDirectCompletion(candidate,e);
   if(direct)candidate.implicitLeave=true;else candidate=null;
   pointer.pointer(e,null,ctx);return;
  }
  const p=pointFor(e,view);
  if(e.type==="pointermove"){pointer.pointer(e,p,ctx);if(candidate&&(candidate.implicitLeave||!matches(candidate.hit,hit(p,ctx))))candidate=null;return;}
  if(e.type==="pointerdown"){
   candidate=null;const before=frame;
   // Optional original pointer-owner snapshot is captured synchronously
   // BEFORE its pointerdown movement. Earlier coalesced events in this same
   // fixed step have already run. Keep the previous immutable frame too.
   const hasPointerBefore=typeof pointer.captureBefore==="function",pointerBefore=hasPointerBefore?plainFrozen(pointer.captureBefore(ctx)):null;
   pointer.pointer(e,p,ctx);const h=hit(p,ctx);
   if(h)candidate={hit:h,pointerId:e.pointerId,pointerType:e.pointerType,button:e.button,before,hasPointerBefore,pointerBefore,downPoint:p,up:false};return;
  }
  if(e.type==="pointerup"){
   if(candidate&&!candidate.implicitLeave&&candidate.pointerId===e.pointerId&&candidate.pointerType===e.pointerType&&candidate.button===e.button&&matches(candidate.hit,hit(p,ctx))){candidate.up=true;candidate.upAt=e.inputTime;candidate.upReceived=e.receivedAt;}else candidate=null;return;
  }
  if(e.type==="click"){
   const arm=candidate,monitorArm=monitorCandidate;candidate=monitorCandidate=null;
   if(arm?.up&&e.pointerId===arm.pointerId&&e.pointerType===arm.pointerType&&e.button===arm.button&&(!arm.implicitLeave||withinDirectCompletion(arm,e))&&matches(arm.hit,hit(p,ctx))){
    // Primary source actions retain the precise pointerdown anchor.
    const acted=roomInstances[arm.hit.owner].activate(arm.hit.id,arm.hit.target,arm.hasPointerBefore?arm.downPoint:p,freeze({...ctx,before:arm.before,...(arm.hasPointerBefore?{pointerBefore:arm.pointerBefore}:null),...(ui?{inputTimestamp:e.timeStamp}:{})}));
    require(typeof acted==="boolean","Source activation must report accepted state");if(acted)hitActions++;
   }
   commitMonitor(monitorArm,e,p,c,view);
  }
 }
 function advance(){
  if(catDreamSourceComposeOnly)revokeDream();gate();revision++;const c=clock(),view=currentView(),events=queue;queue=[];viewDirty=false;
  if(debugInputQueue&&events.length){const drained=[];for(const e of events){gate();const before=hitActions,monitorBefore=independentMonitorActions;processInput(e,c,view);drained.push(freeze({...inputWitness(e),hitActionsBefore:before,hitActionsAfter:hitActions,...(independentMonitorClick?{monitorActionsBefore:monitorBefore,monitorActionsAfter:independentMonitorActions}:{})}));}lastDrained=freeze(drained);lastDrainedRevision=revision;}
  else for(const e of events){gate();processInput(e,c,view);}
  const ctx=context(c,view);
  for(const room of Object.values(roomInstances)){gate();room.advance(ctx);}
  updateCount++;capture(c,view);
 }
 function draw(){
  if(catDreamSourceComposeOnly)revokeDream();gate();require(frame,"Missing immutable frame");
  // Modal actions arrive synchronously from original DOM; don't submit a stale
  // frame after an owner transition, wait for the next fixed-state capture.
  if(uiDirty)return false;
  const view=currentView();
  const out=compiled.compose(frame,view,{commands,trace:debugTrace?trace:null});
  require(out&&Array.isArray(out.commands)&&out.commands.length<=assembly.maxCommands,"Invalid native compositor output");
  gate();if(catDreamSourceComposeOnly){
   const owner=roomInstances[pointerOwner],room=frame.rooms[pointerOwner],w=owner?.catDreamWitness,p=view.projection,max=Math.sqrt(2100000/(1344*862));
   require(isCatDreamControllerWitness(w)&&ownsNativeCatDreamRoom(owner,room)&&Object.isFrozen(frame)&&Object.isFrozen(view)&&p.length===4&&p.every(Number.isFinite)&&p[0]>0&&p[1]>0&&p[0]<=max+1e-12&&p[1]<=max+1e-12,"HOLD exact source frame/view identity");
   const dream=room.slots["effect:cat-dreams"].commands[0],cat=room.slots["effect:cat"].commands;const at=out.commands.indexOf(dream);
   require(w.ownsDescriptor(dream)&&out.commands.filter(c=>c.kind==="native-cat-dream-source").length===1&&at>=cat.length&&cat.every((c,i)=>out.commands[at-cat.length+i]===c),"HOLD compiled cat then dream order");
   dreamCompose=freeze({frame,view,commands:plainFrozen(out.commands.slice()),descriptor:dream,backendGeneration,visibilityGeneration:dreamVisibility,revision:frame.revision,sourceOnly:true});dreamCompositions++;
   if(status==="first-frame"){status="ready";readyResolve(api);}return false;
  }
  require(backend.draw(out.commands,view.projection,view.rects)===true,"Native GPU submission rejected");
  submitted++;ui?.afterSubmit(frame,{currentPointer:queue.length===0&&!uiDirty});profiler?.submitted();if(status==="first-frame"){status="ready";readyResolve(api);}return true;
 }
 function canAdvance(){try{return (status==="ready"||status==="first-frame")&&!hidden()&&(queue.length>0||viewDirty||uiDirty||Object.values(roomInstances).some(r=>r.wantsFrame(frame)));}catch(e){fail(e);return false;}}
 const scheduler=createNativeFrameScheduler({hidden,request,cancel,advance,draw,canAdvance,service:ms=>{if(["ready","first-frame"].includes(status))ui?.flush(ms);},hasWork:()=>["ready","first-frame"].includes(status)&&!!ui?.needsFrame(),now,stepMs,maxDelta,profile:profile?sample=>profiler?.record(sample):null,onError:fail});
 function releaseAssets(){targetsParked=false;backendGeneration++;try{registry?.dispose?.();}catch{}registry=null;assets=null;backend=null;}
 function clearRuntime(){
  if(catDreamSourceComposeOnly)revokeDream();candidate=monitorCandidate=null;queue=[];queuedGesture=false;viewDirty=false;uiDirty=false;scheduler.park();
  try{ui?.dispose();}catch{}ui=null;lastView=null;
  for(const room of Object.values(roomInstances)){try{room?.dispose?.();}catch{}}
  releaseAssets();compiled=null;frame=null;map=null;roomInstances={};slotOwners=new Map();
 }
 function fail(error){
  if(disposed)return;failure=String(error?.message??error);status="failed";clearRuntime();readyReject(error);onError(error);
 }
 function assetRequest(){return fixture?{fixture:{id:fixture.id,inputKeys:fixture.inputKeys,effects:assembly.effects,hooks:assembly.hooks},effects,hooks,capabilities:assembly.capabilities}:{effects,hooks,capabilities:assembly.capabilities};}
 function openBackend(){
  const media=persistentScreenRaster?roomInstances["lounge-media"]:null;
  if(persistentScreenRaster)require(media?.screenSource&&typeof media.refresh==="function"&&typeof media.park==="function","Missing original screen source binding");
  const typed=typedLoungeGestures?roomInstances[pointerOwner]?.typedGestureProvider:null;if(typedLoungeGestures)require(typed?.owns&&typed.plan,"Missing typed original gesture provider");
  const token=++backendGeneration,factory=x=>backendFactory({...x,map,assets,onLost:()=>contextLost(token),...(media?{persistentScreenSource:media.screenSource}:{}),...(typed?{typedGestureProvider:typed}:{})});
  const finish=value=>{gate();require(token===backendGeneration,"Native upload generation changed");backend=value;require(backend&&typeof backend.draw==="function","Native GPU draw absent");};
  if(typeof assets.uploadStreaming==="function")return assets.uploadStreaming(factory).then(finish);
  finish(assets.upload(factory));return null;
 }
 // A parked CRT callback is invalidated by original visibility ownership.
 // Refresh only that detached room row at the captured clock, not other
 // room state, input, player or independent simulation revision.
 function refreshPersistentScreens(){
  if(!persistentScreenRaster||!frame)return;
  const media=roomInstances["lounge-media"];require(media?.refresh,"Missing persistent screen refresh");
  const c=freeze({revision:frame.revision,t:frame.t,wallMs:frame.wallMs,reduced:frame.reduced,visible:true}),ctx=context(c,lastView??currentView());
  media.refresh(ctx);const snap=media.snapshot(ctx);require(sameSet(Object.keys(snap.slots),slotOwners.get("lounge-media")??[]),"Invalid refreshed media scope");
  frame=freeze({...frame,rooms:freeze({...frame.rooms,"lounge-media":plainFrozen(snap)})});
 }
 function contextLost(token){
  if(disposed||token!==backendGeneration||!["ready","first-frame"].includes(status))return;
  status="context-lost";parkDream();candidate=monitorCandidate=null;queue=[];queuedGesture=false;scheduler.park();ui?.park();if(persistentScreenRaster)roomInstances["lounge-media"]?.park();releaseAssets();
 }
 // An actual trusted context-restored event authorizes fresh verification/upload.
 // Ordinary visibility changes never use this path or recreate room owners.
 function restoreContext(event){
  if(disposed||status!=="context-lost"||event?.type!=="webglcontextrestored"||event.isTrusted!==true)return false;
  status="waiting-recovery";if(!hidden())void recover();return true;
 }
 async function recover(){
  if(disposed||booting||hidden()||status!=="waiting-recovery")return;
  booting=true;status="recovering";const epoch=++bootEpoch;recoveryCount++;
  try{
   gate();registry=registryFactory({hidden,visibilityTarget:doc});require(registry?.load&&registry?.dispose,"Invalid native recovery registry");
   assets=await registry.load(assetRequest());require(epoch===bootEpoch,"Visibility invalidated native recovery");gate();
   require(assets.plan.fullWorld===assembly.fullWorld&&JSON.stringify(assets.textureSizes)===texturePin,"Recovered asset scope or sizes changed");
   // Fresh loader rechecks pinned map and texture bytes. Keep authored room
   // instances and the detached last frame unchanged; never rerun initialize.
   assets.json("worldMap");const opening=openBackend();if(opening)await opening;require(epoch===bootEpoch,"Visibility invalidated native recovery upload");gate();refreshPersistentScreens();resumeDream();status="first-frame";scheduler.dirty();
  }catch(error){
   if(disposed)return;
   if(epoch!==bootEpoch||hidden()){releaseAssets();status="waiting-recovery";}else fail(error);
  }finally{booting=false;if(status==="waiting-recovery"&&!hidden()&&!disposed)void recover();}
 }
 async function boot(){
  if(disposed||booting||hidden()||(status==="ready"||status==="first-frame")||status==="failed")return;
  booting=true;status="booting";const epoch=++bootEpoch;bootCount++;
  try{
   gate();registry=registryFactory({hidden,visibilityTarget:doc});require(registry?.load&&registry?.dispose,"Invalid native asset registry");
   assets=await registry.load(assetRequest());require(epoch===bootEpoch,"Visibility invalidated native boot");gate();
   require(assets.plan.fullWorld===assembly.fullWorld,"Wrong native asset scope");map=assets.json("worldMap");
   const fullPlan=createNativeScenePlan(map),reqs=nativeSceneRequirements(fullPlan);
   require(sameSet(reqs.effects,FULL_NATIVE_EFFECTS)&&sameSet(reqs.hooks,FULL_NATIVE_HOOKS)&&sameSet(reqs.plates,FULL_NATIVE_PLATES),"Frozen world scene inventory mismatch");
   const plan=fixture?fixturePlan(fullPlan,fixture):fullPlan;
   const compiler=fixture?fixture.compile:compileNativeScene;
   compiled=compiler(map,{textureSizes:assets.textureSizes,effects,hooks,capabilities:assembly.capabilities,maxCommands:assembly.maxCommands,scopePlan:plan});
   require(compiled&&typeof compiled.compose==="function"&&Array.isArray(compiled.plan)&&compiled.plan.length===plan.length&&compiled.plan.every((s,i)=>s.key===plan[i].key),"Compiled native painter order/scope mismatch");
   for(const s of plan){
    if(s.kind==="plate"||s.id==="sky")continue;
    const b=(s.kind==="effect"?effectDecl:hookDecl)[s.id];require(b,"Unowned native painter slot "+s.key);
    if(!slotOwners.has(b.owner))slotOwners.set(b.owner,[]);slotOwners.get(b.owner).push(s.key);
   }
   const setup=freeze({map,assets,...(persistentScreenRaster?{doc}:{}),slotKeys:freeze(Object.fromEntries([...slotOwners].map(([id,keys])=>[id,freeze([...keys])])) )});
   for(const [id,f] of Object.entries(factories)){
    gate();const r=f.create(setup);roomInstances[id]=r;
    require(r&&typeof r.advance==="function"&&typeof r.snapshot==="function"&&typeof r.wantsFrame==="function","Invalid native room owner "+id);
    if(id===pointerOwner)require(typeof r.pointer==="function","Original native pointer callback missing");
    if(Object.values(routes).some(v=>v.owner===id))require(typeof r.hit==="function"&&typeof r.activate==="function","Source hit/action callbacks missing "+id);
   }
   const c=clock(),view=currentView();
   texturePin=JSON.stringify(assets.textureSizes);
   if(uiFactory){
    // UI and room state share the same initial closed snapshot. Mount only
    // after the backend is ready; any later boot failure disposes the island.
    const opening=openBackend();if(opening)await opening;require(epoch===bootEpoch,"Visibility invalidated native boot upload");gate();
    ui=uiFactory({map,assets,pointer:roomInstances[pointerOwner],context:()=>context(clock(),lastView),wake:()=>scheduler.wake(),stateChanged:uiChanged,handlePointer,...(profiler?{observeInput:(category,event)=>profiler.recordInput(category,event)}:{})});
    require(ui&&["blocked","state","hitMailbox","activateMailbox","needsFrame","flush","notePointer","resize","afterSubmit","park","dispose"].every(k=>typeof ui[k]==="function"),"Invalid native UI runtime port");
   }
   const ctx=context(c,view);
   for(const r of Object.values(roomInstances)){gate();r.initialize?.(ctx);}capture(c,view);gate();
   if(!uiFactory){const opening=openBackend();if(opening)await opening;require(epoch===bootEpoch,"Visibility invalidated native boot upload");gate();}
   status="first-frame";scheduler.dirty();
  }catch(error){
   // Hidden before/during boot: loader discards all decoded sources. Retry
   // only after an actual visible transition using a fresh one-shot registry.
   if(disposed)return;
   if(epoch!==bootEpoch||hidden()){clearRuntime();status="waiting-visible";}
   else fail(error);
  }finally{booting=false;if(status==="waiting-visible"&&!hidden()&&!disposed)void boot();}
 }
 function visibility(){
  profiler?.visibility(hidden());if(disposed||!started)return;
  if(hidden()){
   parkDream();queue=[];candidate=monitorCandidate=null;queuedGesture=false;scheduler.park();ui?.park();
   if(status==="booting"||status==="recovering"){bootEpoch++;registry?.dispose?.();}
   else if((status==="ready"||status==="first-frame")&&!targetsParked){
    // Delete only transient actor targets. Keep immutable source texture
    // pages, program state and detached simulation; ordinary return is warm.
    targetsParked=true;try{if(persistentScreenRaster)roomInstances["lounge-media"]?.park();backend?.parkTargets?.();}catch(error){fail(error);}
   }
   return;
  }
  targetsParked=false;
  if(status==="ready"||status==="first-frame"){try{refreshPersistentScreens();resumeDream();scheduler.dirty();}catch(error){fail(error);}return;}
  if(status==="waiting-visible"||status==="booting")void boot();else if(status==="waiting-recovery")void recover();
 }
 function start(){
  require(!disposed,"Native runtime disposed");
  if(started)return ready;started=true;if(profile)profiler=createNativeProfiler({now,initiallyHidden:hidden()});doc.addEventListener("visibilitychange",visibility);
  status="waiting-visible";if(!hidden())void boot();return ready;
 }
 function handlePointer(e){
  if(status!=="ready"||hidden()||disposed||ui?.blocked())return false;
  const type=e?.type;if(!["pointermove","pointerdown","pointerup","pointercancel","pointerleave","click"].includes(type)||e.isTrusted!==true||(type!=="click"&&e.isPrimary===false)){rejectedInput++;return false;}
  if(["pointerdown","pointerup","click"].includes(type)&&e.button!==0){rejectedInput++;return false;}
  if(["pointerdown","pointerup"].includes(type)&&e.isPrimary!==true){rejectedInput++;return false;}
  const pointerId=Number.isSafeInteger(e.pointerId)?e.pointerId:null;
  // Chrome 159 emits trusted physical click with isPrimary=false (observed
  // on mouse pointerId 1), even after primary down/up. Click authority is
  // the matching already-accepted primary transaction, not click.isPrimary.
  // Require its real native pointer identity; keyboard/synthetic/mismatched
  // completions cannot borrow a different pointer or owner.
  if(["pointerdown","pointerup","click"].includes(type)&&(pointerId===null||typeof e.pointerType!=="string"||!e.pointerType)){rejectedInput++;return false;}
  const cancelLike=type==="pointercancel"||type==="pointerleave";
  if(!cancelLike&&(!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))){rejectedInput++;return false;}
  const receivedAt=now(),inputTime=Number.isFinite(e.timeStamp)?e.timeStamp:receivedAt;
  const item=freeze({type,pointerId,clientX:e.clientX??0,clientY:e.clientY??0,pointerType:e.pointerType??"mouse",button:Number.isInteger(e.button)?e.button:null,buttons:Number.isInteger(e.buttons)?e.buttons:null,noRelatedTarget:e.relatedTarget===null,inputTime,receivedAt,...(debugInputQueue?{diagnosticSerial:++diagnosticSerial}:{}),...(ui?{timeStamp:Number.isFinite(e.timeStamp)?e.timeStamp:null}:{})});
  // Revoke before any synchronous owner callback or queue overflow. The
  // previously composed row must not become eligible when the queue clears.
  if(catDreamSourceComposeOnly)revokeDream();
  ui?.notePointer(item);
  if(type==="pointermove"&&!queuedGesture&&!candidate&&!monitorCandidate&&queue.at(-1)?.type==="pointermove"&&queue.at(-1).pointerId===pointerId)queue[queue.length-1]=item;
  else{if(queue.length>=maxQueuedInputs){candidate=monitorCandidate=null;queue=[];queuedGesture=false;rejectedInput++;return false;}queue.push(item);}
  if(type==="pointerdown")queuedGesture=true;else if(type==="click"||cancelLike)queuedGesture=false;
  scheduler.wake();return true;
 }
 function invalidateView(){if(status!=="ready"||hidden())return false;if(catDreamSourceComposeOnly)revokeDream();ui?.park();viewDirty=true;scheduler.wake();return true;}
 function dispose(){if(disposed)return;disposed=true;bootEpoch++;status="disposed";doc.removeEventListener("visibilitychange",visibility);clearRuntime();readyReject(Error("Native runtime disposed"));}
 const api=freeze({start,handlePointer,...(catDreamSourceComposeOnly?{consumeCatDreamCompose}:{}),observeInput:(category,event)=>profiler?.recordInput(category,event)??false,invalidateView,restoreContext,dispose,snapshot:()=>freeze({status,failure,...(catDreamSourceComposeOnly?{sourceDreamCompositions:dreamCompositions}:{}),mode:assembly.mode,fullWorld:assembly.fullWorld,releaseQualified:false,revision,updateCount,submitted,hitActions,...(independentMonitorClick?{independentMonitorActions}:{}),rejectedInput,bootCount,recoveryCount,queuedInput:queue.length,...(debugInputQueue?{inputQueueWitness:freeze({validatedSerial:diagnosticSerial,pending:freeze(queue.map(inputWitness)),lastDrained,lastDrainedRevision})}:{}),scheduler:scheduler.snapshot(),profiler:profiler?.snapshot()??null,...(profiler||debugTrace?{assetRegistry:assets?.snapshot?.()??null}:{}),trace:debugTrace?trace.map(r=>({...r})):null})});
 return api;
}
