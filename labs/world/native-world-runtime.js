import {GLASS_CAP,GLASS_SUFFIX,reverseGlassMap,isGlassMap} from "./native-greenhouse-glass.js";
import {NATIVE_MEDIA_KEYBOARD_TARGETS,NATIVE_SEAT_KEYBOARD_TARGETS,NATIVE_SEAT_MEDIA_KEYBOARD_TARGETS} from "./native-media-keyboard-focus.js";
import {IVY_CAP,IVY_SUFFIX,isIvyMap} from "./native-workshop-ivy.js";
import {GEAR_CAP,GEAR_SUFFIX,reverseRuntimeGearMap} from "./native-original-lab-gear.js";
import {ROOF_CAP,ROOF_SUFFIX,reverseRoofMap} from "./native-observatory-roof-motion.js";
import {DIAL_CAP,DIAL_SUFFIX,reverseStarDialMap} from "./native-star-dial-room.js";
import {SAKURA_CAP,SAKURA_SUFFIX,reverseSakuraMap} from "./native-sakura-isle-room.js";
import {OUTER_CAP,OUTER_IDS,OUTER_SUFFIX,reverseOuterMap} from "./native-original-west-isle.js";
import {DISH_CAP,isOriginalDishMap} from "./native-original-dish-cels.js";
import {VAULT_CAP,VAULT_CLEAN} from "./native-study-vault-room.js";
import {VAULT_DISH_SUFFIX,assertVaultDishMap} from "./native-vault-dish-map.js";
import {CABINET_CAP,CABINET_SUFFIX,isCabinetDrawerMap} from "./native-cabinet-drawers.js";
import {isHeldPuppyRoom} from "./native-held-puppy-room.js";
const puppyAcceptedPointer=new WeakSet();
export const isHeldRuntimeAcceptedPointer=e=>puppyAcceptedPointer.has(e);
import {createPrivatePortalOpeningSource,portalOpeningHit} from "./native-portal-opening-owner.js";
import {compileNativeScene,createNativeScenePlan,nativeSceneRequirements} from "./native-scene-order.js";
import {createNativeFrameScheduler,createNativeProfiler} from "./native-frame-lifecycle.js";
import {createNativeEventProfiler} from "./native-event-profiler.js";
import {createNativeOwnerCpuProfile} from "./native-owner-cpu-profile.js";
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
 const caps=unique(capabilities,"world capabilities"),rawGlassId=fixture?.id??"",glassVariant=rawGlassId.endsWith(GLASS_SUFFIX)&&caps.includes(GLASS_CAP),rawRoofId=glassVariant?rawGlassId.slice(0,-GLASS_SUFFIX.length):rawGlassId,roofVariant=rawRoofId.endsWith(ROOF_SUFFIX)&&caps.includes(ROOF_CAP),rawOuterId=roofVariant?rawRoofId.slice(0,-ROOF_SUFFIX.length):rawRoofId,outerVariant=rawOuterId.endsWith(OUTER_SUFFIX)&&caps.includes(OUTER_CAP),rawSakuraId=outerVariant?rawOuterId.slice(0,-OUTER_SUFFIX.length):rawOuterId,sakuraVariant=rawSakuraId.endsWith(SAKURA_SUFFIX)&&caps.includes(SAKURA_CAP),actualId=sakuraVariant?rawSakuraId.slice(0,-SAKURA_SUFFIX.length):rawSakuraId,dialVariant=actualId.endsWith(DIAL_SUFFIX)&&caps.includes(DIAL_CAP),dialParentId=dialVariant?actualId.slice(0,-DIAL_SUFFIX.length):actualId,ivyVariant=dialParentId.endsWith(IVY_SUFFIX)&&caps.includes(IVY_CAP),rawId=ivyVariant?dialParentId.slice(0,-IVY_SUFFIX.length):dialParentId,gearVariant=rawId.endsWith(GEAR_SUFFIX)&&caps.includes(GEAR_CAP),fixtureId=gearVariant?rawId.slice(0,-GEAR_SUFFIX.length):rawId,cabinetVariant=fixtureId.endsWith("-star-projector"+CABINET_SUFFIX)&&caps.includes(CABINET_CAP),preCabinet=cabinetVariant?fixtureId.slice(0,-CABINET_SUFFIX.length):fixtureId,projectorVariant=preCabinet.endsWith("-star-projector")&&caps.includes("native-original-star-projector"),fullId=projectorVariant?preCabinet.slice(0,-"-star-projector".length):preCabinet,pairVariant=fullId.endsWith("-star-beam"+VAULT_DISH_SUFFIX)&&caps.includes(VAULT_CAP)&&caps.includes(DISH_CAP)&&caps.includes("native-original-table-constellation")&&caps.includes("native-original-star-beam"),id=pairVariant?fullId.slice(0,-VAULT_DISH_SUFFIX.length):fullId,rackVariant=/-rack-variant(?:-study-books)?(?:-workshop-display-scope-variant)?(?:-star-beam)?$/.test(id)&&caps.includes("native-original-server-rack"),studyVariant=rackVariant&&/-rack-variant-study-books(?:-workshop-display-scope-variant)?(?:-star-beam)?$/.test(id)&&caps.includes("native-original-study-books"),workshopVariant=rackVariant&&/-rack-variant(?:-study-books)?-workshop-display-scope-variant(?:-star-beam)?$/.test(id)&&caps.includes("native-original-workshop-display-scope"),beamVariant=rackVariant&&id.endsWith("-star-beam")&&caps.includes("native-original-star-beam");require(caps.includes("sprite"),"Missing native sprite capability");
 require(Number.isSafeInteger(maxCommands)&&maxCommands>0,"Invalid native command limit");
 const expectedEffects=fixture?unique(fixture.effects??[],"fixture effects"):FULL_NATIVE_EFFECTS;
 const expectedHooks=fixture?unique(fixture.hooks??[],"fixture hooks"):FULL_NATIVE_HOOKS;
 const expectedRoutes=fixture?unique(fixture.routes??[],"fixture input routes"):FULL_NATIVE_INPUT_ORDER;
 if(fixture){
  require(typeof fixture.id==="string"&&fixture.id&&typeof fixture.compile==="function","Explicit scoped fixture compiler required");
  unique(fixture.slotKeys,"fixture painter slots");require(fixture.slotKeys.length>0,"Empty fixture painter scope");
  const keys=unique(fixture.inputKeys,"fixture asset keys");require(keys.includes("worldMap"),"Fixture requires canonical world map");
  for(const k of keys)require(own(NATIVE_ASSET_ALIASES,k),"Unknown fixture native asset "+k);
  require(expectedEffects.every(x=>FULL_NATIVE_EFFECTS.includes(x)||rackVariant&&x==="server-rack"||studyVariant&&x==="study-books"||workshopVariant&&["lab-displays","lab-scope"].includes(x)||beamVariant&&x==="star-beam"||pairVariant&&["wall-vault","satellite-dish"].includes(x)||ivyVariant&&gearVariant&&x==="lab-ivy"||gearVariant&&x==="lab-gear"||cabinetVariant&&projectorVariant&&pairVariant&&x==="cabinet-drawers"||projectorVariant&&["star-projector","star-projector-glass"].includes(x)||dialVariant&&pairVariant&&x==="star-dial"||sakuraVariant&&dialVariant&&x==="sakura-isle"||outerVariant&&sakuraVariant&&OUTER_IDS.includes(x)||roofVariant&&sakuraVariant&&ivyVariant&&x==="observatory-roof-motion"||glassVariant&&roofVariant&&outerVariant&&x==="garden-glass")&&expectedHooks.every(x=>FULL_NATIVE_HOOKS.includes(x))&&expectedRoutes.every(x=>FULL_NATIVE_INPUT_ORDER.includes(x)||rackVariant&&x==="server-rack"||studyVariant&&x==="study-books"||workshopVariant&&["lab-displays","lab-scope"].includes(x)||beamVariant&&x==="star-beam"||pairVariant&&["wall-vault","satellite-dish"].includes(x)||ivyVariant&&gearVariant&&x==="lab-ivy"||gearVariant&&x==="lab-gear"||cabinetVariant&&projectorVariant&&pairVariant&&x==="cabinet-drawers"||projectorVariant&&x==="star-projector"||sakuraVariant&&dialVariant&&x==="sakura-isle"||outerVariant&&sakuraVariant&&OUTER_IDS.includes(x)||glassVariant&&roofVariant&&outerVariant&&x==="garden-glass"),"Unexpected fixture effect/hook/input");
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
 const orderedRoutes=(rackVariant?[...FULL_NATIVE_INPUT_ORDER.slice(0,FULL_NATIVE_INPUT_ORDER.indexOf("cat")),...(workshopVariant?["lab-scope","lab-displays"]:[]),"server-rack",...FULL_NATIVE_INPUT_ORDER.slice(FULL_NATIVE_INPUT_ORDER.indexOf("cat"))]:[...FULL_NATIVE_INPUT_ORDER]);if(gearVariant)orderedRoutes.splice(orderedRoutes.indexOf("lab-scope"),0,"lab-gear");if(ivyVariant)orderedRoutes.splice(orderedRoutes.indexOf("lab-scope"),0,"lab-ivy");if(studyVariant)orderedRoutes.splice(orderedRoutes.indexOf("scope"),0,"study-books");if(beamVariant)orderedRoutes.splice(orderedRoutes.indexOf("scope"),0,"star-beam");if(projectorVariant){require(pairVariant&&beamVariant,"Exact original projector predecessor");orderedRoutes.splice(orderedRoutes.indexOf("star-beam"),0,"star-projector");}if(pairVariant){orderedRoutes.splice(orderedRoutes.indexOf("scope"),0,"wall-vault");orderedRoutes.splice(orderedRoutes.indexOf("kitchen")+1,0,"satellite-dish");}if(cabinetVariant)orderedRoutes.splice(orderedRoutes.indexOf("desk"),0,"cabinet-drawers");if(sakuraVariant){require(dialVariant&&gearVariant&&cabinetVariant&&projectorVariant,"Exact original island predecessor");orderedRoutes.splice(orderedRoutes.indexOf("city"),0,"sakura-isle");}if(outerVariant){require(sakuraVariant&&ivyVariant,"Exact west island predecessor");orderedRoutes.splice(orderedRoutes.indexOf("city")+1,0,"west-isle");}if(glassVariant){require(roofVariant&&outerVariant,"Exact original greenhouse predecessor");orderedRoutes.splice(orderedRoutes.indexOf("scope"),0,"garden-glass");}
 return freeze({mode:fixture?"fixture":"full",effects:freeze([...expectedEffects]),hooks:freeze([...expectedHooks]),routes:freeze(orderedRoutes.filter(x=>expectedRoutes.includes(x))),capabilities:freeze([...caps]),maxCommands,assetKeys:freeze([...assetKeys]),fullWorld:!fixture});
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
  profile=false,eventProfile=false,tabProfile=null,onError=()=>{},debugTrace=false,debugInputQueue=false,maxQueuedInputs=256,independentMonitorClick=false,persistentScreenRaster=false,typedLoungeGestures=false,viewAuthority=null,privateKeyboardMediaFocus=false,privateKeyboardSeatFocus=false,privatePuppyRuntime=false,privatePortalOpening=false,privatePortalPassage=false,privatePortalThreshold=false,coalesceVisualCapture=false}=options;
 const fixture=rawFixture?freeze({...rawFixture,inputKeys:freeze([...rawFixture.inputKeys]),slotKeys:freeze([...rawFixture.slotKeys]),effects:freeze([...(rawFixture.effects??[])]),hooks:freeze([...(rawFixture.hooks??[])]),routes:freeze([...(rawFixture.routes??[])])}):null;
 const copyDecl=table=>freeze(Object.fromEntries(Object.entries(table).map(([id,b])=>[id,freeze({...b,requires:freeze([...b.requires]),assetKeys:freeze([...b.assetKeys])})])));
 const effectDecl=copyDecl(rawEffects),hookDecl=copyDecl(rawHooks),factories=freeze(Object.fromEntries(Object.entries(rawOwners).map(([id,b])=>[id,freeze({create:b.create})]))),routes=freeze(Object.fromEntries(Object.entries(rawRoutes).map(([id,b])=>[id,freeze({...b,assetKeys:freeze([...b.assetKeys])})])));
 require(doc&&typeof registryFactory==="function"&&typeof backendFactory==="function"&&typeof readView==="function"&&typeof projectPointer==="function","Missing native runtime adapter");
 require(fixture||typeof isInputBlocked==="function"||typeof uiFactory==="function","Full native runtime requires original UI input gate");
 require(Number.isSafeInteger(maxQueuedInputs)&&maxQueuedInputs>=4,"Invalid input queue capacity");
 require(!privateKeyboardMediaFocus||fixture&&explicitKeyboardScope(),"Private media keyboard focus requires original mounted authority");
 require(!privateKeyboardSeatFocus||privateKeyboardMediaFocus&&explicitKeyboardScope(),"Private seat keyboard focus requires existing media ingress authority");
 function explicitKeyboardScope(){return !!viewAuthority&&viewAuthority.explicitOwnerBarrier===true&&persistentScreenRaster&&typedLoungeGestures;}
 require(!debugInputQueue||fixture&&debugTrace===true,"Input queue witness is scoped diagnostic only");
 if(viewAuthority)require(["measureDesiredView","viewKey","applyBacking","createGeneration","guardFullDraw"].every(k=>typeof viewAuthority[k]==="function"),"Incomplete optional committed view authority");
 require(!privatePuppyRuntime||fixture&&viewAuthority&&typedLoungeGestures&&routes.puppy?.owner==="lab-puppy-room","Private puppy runtime requires original mounted authority");
 require(typeof privatePortalOpening==="boolean"&&(!privatePortalOpening||fixture&&persistentScreenRaster&&typedLoungeGestures&&viewAuthority?.explicitOwnerBarrier===true),"Private portal source requires exact shared screen/view scope");
 require(typeof privatePortalPassage==="boolean"&&(!privatePortalPassage||privatePortalOpening&&fixture)&&typeof privatePortalThreshold==="boolean"&&(!privatePortalThreshold||privatePortalOpening&&fixture),"Explicit portal effect scope");
 require(typeof coalesceVisualCapture==="boolean"&&(!coalesceVisualCapture||fixture&&privatePortalOpening&&privatePuppyRuntime&&persistentScreenRaster&&typedLoungeGestures&&viewAuthority?.explicitOwnerBarrier===true),"Coalesced visual capture requires exact shared native world scope");
 const hidden=()=>doc.hidden;let profiler=null,eventProbe=null;const ownerCpu=profile?createNativeOwnerCpuProfile({owners:Object.keys(rawOwners)}):null;const tabObserver=profile&&typeof tabProfile==="function"?tabProfile:null;let tabDrawNeeded=!!tabObserver;
 const effects=registrations(effectDecl),hooks=registrations(hookDecl);
 let targetsParked=false,status="new",started=false,disposed=false,booting=false,bootEpoch=0,registry=null,assets=null,backend=null,compiled=null,map=null,roomInstances={},frame=null,slotOwners=new Map(),backendGeneration=0,recoveryCount=0,texturePin=null;
 let monitorCandidate=null,independentMonitorActions=0,portalOpeningSource=null,portalOpeningActions=0;
 let revision=0,queue=[],candidate=null,speakerIngressGesture=null,failure=null,bootCount=0,updateCount=0,submitted=0,hitActions=0,rejectedInput=0,viewDirty=false,queuedGesture=false;
 let deferredVisual=null,visualCaptures=0,coalescedVisualSteps=0;
 let diagnosticSerial=0,lastDrained=freeze([]),lastDrainedRevision=null;
 const inputWitness=e=>freeze({serial:e.diagnosticSerial,type:e.type,pointerId:e.pointerId,pointerType:e.pointerType,noRelatedTarget:e.noRelatedTarget});
 const commands=[],trace=[];
 let ui=null,lastView=null,uiDirty=false;
 let committedView=null,initialPendingView=null,capturedView=null,viewOwner=null,viewSerial=0,viewBlocked=false,viewUiSuspended=false,viewCommitInProgress=false,viewCommittedDirect=false,viewRetirement=Promise.resolve(),viewRetirementError=null;
 let mediaViewInvalidated=false,mediaViewRecaptures=0;
 const explicitBarrier=viewAuthority?.explicitOwnerBarrier===true;let viewInputLocked=false,viewDeferred=false,uiTransition=false,uiReconcilePending=false;
 let pendingHostGuard=null,acceptedHostRaw=null;
 let readinessEpoch=0,readinessTicket=null,readinessAccepted=0,readinessRejected=0,ingressEpoch=0,ingressBoundary=null,ingressLastBoundary=null,ingressLastStamp=null,ingressLastReceived=null,ingressViewKey=null,ingressReceipts=new WeakMap(),ingressEvents=new WeakSet(),ingressSerial=0,ingressLastConsumed=0,ingressAccepted=0,ingressRejected=0;
 let readyResolve,readyReject;const ready=new Promise((r,j)=>{readyResolve=r;readyReject=j;});
 // Suppress unhandled rejection for a caller that only observes status.
 ready.catch(()=>{});
 const clock=()=>freeze({revision,t:revision*stepMs/1000,wallMs:wallNow(),reduced:!!reduced(),visible:true,...(privatePortalOpening?{portalWall:now()/1000}:{})});
 function gate(){require(!disposed&&!hidden(),"Native world hidden or disposed");}
 let rackPaintTimestamp=null;
 function context(c,view){return freeze({clock:c,view,frame,worldMap:map,...(privatePortalPassage&&portalOpeningSource?{portalFlight:portalOpeningSource.flight(c)}:{}),...(assembly.capabilities.includes("native-original-server-rack")?{paintMs:rackPaintTimestamp}:{}),...(ui?{ui:freeze({state:plainFrozen(ui.state()),hitMailbox:ui.hitMailbox,activateMailbox:ui.activateMailbox})}:{})});}
 function blocked(ctx){return !!ui?.blocked()||!!isInputBlocked?.(frame,ctx);}
 const puppyRoom=()=>privatePuppyRuntime?roomInstances["lab-puppy-room"]:null;
 function clearGesture(){candidate=monitorCandidate=speakerIngressGesture=null;queue=[];queuedGesture=false;puppyRoom()?.clear();}
  function uiChanged(){
  if(explicitBarrier&&viewInputLocked){clearGesture();if(uiTransition||viewDeferred){uiDirty=true;uiReconcilePending=true;return;}fail(Error("UI ownership changed outside locked owner transition"));return;}
  if(viewAuthority&&viewBlocked&&!viewCommitInProgress){fail(Error("UI ownership changed during suspended view transaction"));return;}clearGesture();uiDirty=true;scheduler.wake();
 }
 function capture(c,view,portalFrame=null){
  require(!deferredVisual||deferredVisual.c.revision<=c.revision,"Stale deferred visual capture");deferredVisual=null;visualCaptures++;
  const ctx=context(c,view),rooms=Object.create(null),sampleOwner=ownerCpu?.sample(visualCaptures)??false;
  for(const [id,room] of Object.entries(roomInstances)){
   gate();const measurement=id==="library"?eventProbe?.current("journal"):null,at=measurement?eventProbe.stamp(measurement):null;const ownerAt=ownerCpu?.start(sampleOwner),snap=room.snapshot(ctx);ownerCpu?.record("snapshot",id,ownerAt);const validationAt=ownerCpu?.start(sampleOwner);if(measurement)eventProbe.phase(measurement,"library-snapshot",at);require(snap&&snap.slots&&typeof snap.slots==="object","Missing room snapshot slots "+id);
   const owned=slotOwners.get(id)??[];require(sameSet(Object.keys(snap.slots),owned),"Missing/unexpected room painter slot "+id);
   for(const key of owned){const row=snap.slots[key];require(row&&Array.isArray(row.commands)&&(row.commands.length||typeof row.inactive==="string"&&row.inactive),"Unexplained room painter omission "+key);}
   rooms[id]=plainFrozen(snap);ownerCpu?.record("validation",id,validationAt);
  }
  frame=freeze({revision:c.revision,t:c.t,wallMs:c.wallMs,reduced:c.reduced,rooms:freeze(rooms),...(portalOpeningSource?{portalOpening:portalFrame??portalOpeningSource.capture(c)}:{})});if(viewAuthority)capturedView=view;uiDirty=false;
 }
 function finishVisualAdvance(){if(deferredVisual){const {c,view,portalFrame}=deferredVisual;deferredVisual=null;capture(c,view,portalFrame);}}
 function validateView(v){require(v&&Number.isFinite(v.skyScale)&&v.skyScale>0&&Array.isArray(v.projection)&&Array.isArray(v.rects)&&v.rects.length,"Invalid native view");return plainFrozen(v);}
 // Optional view owner separates desired CSS/backing geometry from committed
 // authority. Ordinary entries retain their existing immediate view path.
 function currentView(){gate();if(viewAuthority){const v=status==="first-frame"&&initialPendingView?initialPendingView:committedView;require(v,"Missing committed view");return v;}lastView=validateView(readView());ui?.resize(lastView);return lastView;}
 function desiredView(){gate();const v=validateView(viewAuthority.measureDesiredView());require(typeof viewAuthority.viewKey(v)==="string","Invalid desired view key");return v;}
 function equalView(a,b){return !!a&&!!b&&viewAuthority.viewKey(a)===viewAuthority.viewKey(b);}
 function initialBacking(){const v=desiredView();require(viewAuthority.applyBacking(v)===true,"Initial backing layout rejected");initialPendingView=v;lastView=v;return v;}
 function uiContext(){return context(clock(),explicitBarrier?(committedView??initialPendingView??lastView):lastView);}
 function invalidateReadyTicket(){readinessTicket=null;readinessEpoch++;}
 function ownerReadyTicket(){
  invalidateReadyTicket();const epoch=readinessEpoch,token={epoch,used:false,armed:false};readinessTicket=token;
  return freeze({epoch,notifyReady(){
   if(readinessTicket!==token||token.used||!token.armed||!viewDeferred||hidden()||disposed||!["ready","first-frame"].includes(status)){readinessRejected++;return false;}
   token.used=true;readinessAccepted++;
   queueMicrotask(()=>{if(readinessTicket!==token||!viewDeferred||hidden()||disposed||!["ready","first-frame"].includes(status))return;requestDesiredView();});
   return true;
  }});
 }
 function revokeIngress(){eventProbe?.cancelAll();if(!explicitBarrier)return;pendingHostGuard=acceptedHostRaw=null;ingressBoundary=null;ingressViewKey=null;ingressReceipts=new WeakMap();ingressEvents=new WeakSet();}
 function acceptIngressView(v,hostFloor=null,hostKey=null){if(!explicitBarrier)return;const boundary=ui?.privateGuardedHost===true?hostFloor:now(),key=ui?.privateGuardedHost===true?hostKey:viewAuthority.viewKey(v);require(Number.isFinite(boundary)&&(ingressLastBoundary===null||boundary>=ingressLastBoundary),"Missing monotonic ingress boundary");require(typeof key==="string"&&key,"Missing committed ingress key");ingressEpoch++;ingressBoundary=ingressLastBoundary=ingressLastStamp=ingressLastReceived=boundary;ingressViewKey=key;ingressReceipts=new WeakMap();ingressEvents=new WeakSet();ingressLastConsumed=ingressSerial;}
 function baseIngressCurrent(){return explicitBarrier&&status==="ready"&&!hidden()&&!disposed&&!viewInputLocked&&!viewBlocked&&ingressBoundary!==null&&!!committedView&&ingressViewKey===viewAuthority.viewKey(committedView);}
 // Pure published metadata for ordinary UI presentation; actual GL loss
 // and geometry are checked only at event admission or guarded commit.
 function worldViewAdmissible(){try{return baseIngressCurrent()&&viewOwner?.allowsInput()===true;}catch{return false;}}
 function privateHostLive(v,key){return !!v&&!!backend&&backend.privateResponsiveLiveGuard?.(key,v.width,v.height)===true;}
 function ownerEventAdmissible(oldAuthority=false){
  try{if(status!=="ready"||hidden()||disposed||!committedView)return false;
   const key=viewAuthority.viewKey(committedView);
   if(oldAuthority)return viewInputLocked&&!viewBlocked&&privateHostLive(committedView,key);
   return baseIngressCurrent()&&ensureView()&&privateHostLive(committedView,key);
  }catch{return false;}
 }
 function ingressCurrent(){return baseIngressCurrent()&&ensureView()&&!ui?.blocked()&&(ui?.privateGuardedHost!==true||privateHostLive(committedView,ingressViewKey));}
 // The opaque guard is a one-shot witness of the exact accepted full
 // backend presentation and owner epoch. No ordinary draw or debug event
 // can mint it, and the host can consume it only during locked resume.
 function liveHostGuard(p,token,epoch,key,consumed){
  try{return !!p&&p===pendingHostGuard&&p.token===token&&p.consumed===consumed&&!p.confirmed&&uiTransition&&viewUiSuspended&&!hidden()&&!disposed&&!!backend&&p.generation===backendGeneration&&p.revision===revision&&p.epoch===epoch&&p.key===key&&!uiDirty&&!uiReconcilePending&&!!committedView&&equalView(capturedView,committedView)&&equalView(desiredView(),committedView)&&viewAuthority.viewKey(committedView)===p.key&&privateHostLive(committedView,p.key);}catch{return false;}
 }
 function acceptHostGuard(token,epoch,key){
  const p=pendingHostGuard;if(!liveHostGuard(p,token,epoch,key,false))return false;p.consumed=true;return true;
 }
 function confirmHostGuard(token,epoch,key){
  const p=pendingHostGuard;if(!liveHostGuard(p,token,epoch,key,true))return false;p.confirmed=true;return true;
 }
 const privateHostRuntime=explicitBarrier?freeze({worldViewAdmissible,ownerEventAdmissible,eventClock:now,acceptGuard:acceptHostGuard,confirmGuard:confirmHostGuard,acceptedMotion:e=>e===acceptedHostRaw,...(privateKeyboardMediaFocus?{keyboardFocus:()=>keyboardFocus}:{}),onHostHold:reason=>holdViewRenderer(Error("Original UI host held: "+reason))}):null;
 const keyboardButtons=new Map(),keyboardTargets=privateKeyboardSeatFocus?NATIVE_SEAT_MEDIA_KEYBOARD_TARGETS:NATIVE_MEDIA_KEYBOARD_TARGETS;let keyboardMediaActions=0,keyboardSeatActions=0;
 const keyboardFocus=privateKeyboardMediaFocus?freeze({targets:keyboardTargets,register(id,el){const q=keyboardTargets.find(x=>x.id===id);require(q&&el?.tagName==="BUTTON"&&el.getAttribute("aria-label")===q.label&&!keyboardButtons.has(id),"Invalid original keyboard focus element");keyboardButtons.set(id,el);return ()=>{if(keyboardButtons.get(id)===el)keyboardButtons.delete(id);};},activate:(event,id)=>handleKeyboard(event,inputIngress.receive(event,"keyboard"),id),pressed:()=>roomInstances["lounge-media"]?.keyboardPressed?.()??null}):null;
 const ingressSceneTypes=["pointermove","pointerdown","pointerup","pointercancel","pointerleave","click"];
 const inputIngress=explicitBarrier?freeze({
  receive(event,source){
   try{
    if(!ingressCurrent()||!event||event.isTrusted!==true||ingressEvents.has(event)||source!=="scene"&&source!=="mailbox"&&!(privateKeyboardMediaFocus&&source==="keyboard")||(source==="scene"?!ingressSceneTypes.includes(event.type):event.type!=="click"||source==="keyboard"&&event.detail!==0)){ingressRejected++;return null;}
    const stamp=event.timeStamp,received=now();
    if(!Number.isFinite(stamp)||!Number.isFinite(received)||stamp<=ingressBoundary||stamp>received||received<ingressLastReceived){ingressRejected++;return null;}
    ingressEvents.add(event);ingressLastReceived=received;const token=freeze({}),serial=++ingressSerial,receipts=ingressReceipts;
    receipts.set(token,{event,source,type:event.type,stamp,epoch:ingressEpoch,serial,key:ingressViewKey});
    // Host ingress must synchronously consume the same event, not replay a
    // receipt in a Promise or later task. Runtime internal queue is separate.
    queueMicrotask(()=>receipts.delete(token));return token;
   }catch(e){ingressRejected++;fail(e);return null;}
  },
  consume(event,token,source){
   try{
    const row=ingressReceipts.get(token);
    if(row)ingressReceipts.delete(token);
    if(!row||!ingressCurrent()||row.event!==event||event?.isTrusted!==true||row.stamp<ingressLastStamp||row.source!==source||row.type!==event?.type||row.stamp!==event?.timeStamp||row.epoch!==ingressEpoch||row.key!==ingressViewKey||row.serial<=ingressLastConsumed){ingressRejected++;return false;}
    ingressLastConsumed=row.serial;ingressLastStamp=row.stamp;ingressAccepted++;return true;
   }catch(e){ingressRejected++;fail(e);return false;}
  }
 }):null;
 function lockedUiCall(fn){uiTransition=true;try{return fn();}finally{uiTransition=false;}}
 function suspendView(next=null,{force=false}={}){
  if(!viewAuthority)return true;if(viewBlocked)return true;
  if(explicitBarrier){viewInputLocked=true;revokeIngress();clearGesture();scheduler.block();
   if(ui&&!viewUiSuspended){
    const ticket=ownerReadyTicket(),ready=ui.canSuspendView(uiContext(),next,ticket);
    require(ready==="ready"||ready==="defer","Invalid UI quiesce admission");
    if(ready==="defer"){if(force||hidden()||!committedView){invalidateReadyTicket();throw Error("Owner cannot quiesce before forced lock");}viewDeferred=true;readinessTicket.armed=true;ui.park();scheduler.resumeServiceOnly();return false;}
    invalidateReadyTicket();viewDeferred=false;require(lockedUiCall(()=>ui.quiesceView(uiContext(),next))===true,"Original UI owner quiesce rejected");
   }else{invalidateReadyTicket();viewDeferred=false;}
  }
  viewBlocked=true;clearGesture();scheduler.block();
  if(ui&&!viewUiSuspended){viewUiSuspended=true;ui.park();require(explicitBarrier?lockedUiCall(()=>ui.suspendView(uiContext(),next))===true:ui.suspendView()===true,"Original DOM input suspension rejected");}
  return true;
 }
 function resumeUiView(){if(viewUiSuspended){
  const host=ui?.privateGuardedHost===true,p=host?pendingHostGuard:null;
  if(host)require(p&&!p.consumed,"Missing exact original host full-draw receipt");
  require(ui&&(explicitBarrier?lockedUiCall(()=>ui.resumeView(uiContext(),p?.token))===true:ui.resumeView()===true),"Original DOM input resume rejected");
  if(explicitBarrier)require(!uiDirty&&!uiReconcilePending,"UI changed after guarded draw during resume");
  if(host){require(p.consumed&&p.confirmed&&p===pendingHostGuard,"Original host guard was not consumed and confirmed");const floor=ui.finalPublicationFloor();acceptIngressView(committedView,floor,p.key);pendingHostGuard=null;}
  viewUiSuspended=false;
 }}
 function resizeLockedUi(v){if(explicitBarrier){require(viewInputLocked&&viewUiSuspended,"UI layout not locked");require(lockedUiCall(()=>ui.resizeLocked(v,uiContext()))===true,"Locked UI geometry rejected");}else ui.resize(v);}
 function reconcileLockedUi(v){if(!explicitBarrier)return false;const before=uiDirty||uiReconcilePending;
  require(lockedUiCall(()=>ui.reconcileView(v,uiContext()))===true,"Locked UI owner reconciliation rejected");
  const changed=before||uiDirty||uiReconcilePending;uiReconcilePending=false;return changed;
 }
 function resumeView(){if(!viewAuthority||!viewBlocked)return;gate();require(viewCommittedDirect&&!initialPendingView,"View resume without accepted full presentation");resumeUiView();viewBlocked=false;viewInputLocked=false;viewDeferred=false;viewCommittedDirect=false;if(status==="first-frame"){status="ready";readyResolve(api);}scheduler.resumeAfterExternalDraw();readyTabDraw();}
 function requestDesiredView(){
  if(!viewAuthority||!viewOwner||hidden()||disposed||!["ready","first-frame"].includes(status))return false;
  try{
   const v=desiredView();
   if(initialPendingView){require(equalView(v,initialPendingView),"Initial backing changed before first authoritative presentation");if(!viewBlocked){scheduler.dirty();return true;}}
   if(!viewBlocked&&!viewInputLocked&&equalView(v,committedView))return true;
   if(explicitBarrier&&!equalView(v,committedView)){viewInputLocked=true;revokeIngress();clearGesture();scheduler.block();}
   const generation=viewOwner;void Promise.resolve(generation.request(v)).catch(e=>{if(viewOwner===generation&&!disposed)fail(e);});return true;
  }catch(e){fail(e);return false;}
 }
 function ensureView(){if(!viewAuthority)return true;if(viewBlocked||!viewOwner||viewInputLocked&&!initialPendingView)return false;
  if(initialPendingView){require(equalView(desiredView(),initialPendingView),"Initial backing changed before first authoritative presentation");return true;}
   if(!equalView(desiredView(),committedView)){requestDesiredView();return false;}
  require(viewOwner.allowsInput(),"Committed source generation not authoritative");return true;
 }
 function presentView(plan,{sameView=false}={}){
  gate();require(viewAuthority&&viewBlocked&&viewUiSuspended&&!viewCommitInProgress&&["ready","first-frame"].includes(status),"Invalid atomic view commit");
  const v=validateView(plan.view);require(equalView(v,desiredView()),"Desired view changed before atomic presentation");
  viewCommitInProgress=true;
  try{
   // Source textures have been synchronously accepted by the generation
   // owner. Only now mutate backing and UI layout. Input remains blocked.
   if(sameView){require(equalView(v,initialPendingView??committedView)&&equalView(v,capturedView),"Warm view has stale source state");if(ui?.privateGuardedHost===true)resizeLockedUi(v);const reconcile=reconcileLockedUi(v);if(mediaViewInvalidated||reconcile)captureViewRevision(v);}
   else {require(viewAuthority.applyBacking(v)===true,"New backing layout rejected");lastView=v;resizeLockedUi(v);reconcileLockedUi(v);captureViewRevision(v);}
   viewDirty=false;
   submitCaptured(v,{pendingView:true});completeAuthoritativeView(v);viewCommittedDirect=true;
   return true;
  }finally{viewCommitInProgress=false;}
 }
 function attachViewGeneration(){
  if(!viewAuthority)return;
  require(!viewOwner&&backend&&assets&&(committedView||initialPendingView)&&ui&&typeof ui.suspendView==="function"&&typeof ui.resumeView==="function","Missing committed source or explicit DOM view suspension");
  const serial=++viewSerial,backendToken=backendGeneration;
  const valid=()=>!disposed&&viewSerial===serial&&backendGeneration===backendToken&&!["failed","disposed","context-lost","renderer-held","waiting-recovery"].includes(status);
  const value=viewAuthority.createGeneration({backend,assets,map,initialView:initialPendingView??committedView,hidden:()=>hidden()||!valid(),isCurrent:plan=>valid()&&!hidden()&&equalView(plan.view,desiredView()),
   onStale(){if(valid()&&!hidden())requestDesiredView();},suspend(next){return valid()&&suspendView(next);},resume(){if(valid())resumeView();},
   commitLayoutAndPresent(plan,opts){require(valid(),"Retired native source generation");return presentView(plan,opts);},
   failClosed(e){if(valid())holdViewRenderer(e);}});
  require(value&&["request","park","dispose","drain","allowsInput","snapshot"].every(k=>typeof value[k]==="function")&&(value.allowsInput()||explicitBarrier&&initialPendingView&&value.initialSeeded?.()),"Invalid initial committed source generation");
  viewOwner=value;
 }
 function retireViewGeneration(){
  if(!viewAuthority||!viewOwner)return;
  const old=viewOwner;viewOwner=null;viewSerial++;
  try{old.dispose();viewRetirement=Promise.all([viewRetirement,Promise.resolve(old.drain())]).then(()=>{},e=>{viewRetirementError=String(e);});}
  catch(e){viewRetirementError=String(e);}
 }
 async function awaitViewRetirement(){if(viewAuthority){await viewRetirement;gate();require(!viewRetirementError,"Prior view preparation did not retire");}}
 function pointFor(e,view){const p=projectPointer(e,view);require(p&&Array.isArray(p.point)&&p.point.length===2&&p.point.every(Number.isFinite)&&Number.isFinite(p.unit)&&p.unit>0,"Invalid source pointer projection");return plainFrozen({point:[...p.point],unit:p.unit});}
 function hit(p,ctx){
  if(blocked(ctx))return null;
  for(const id of assembly.routes){if(independentMonitorClick&&id==="monitor"||privatePuppyRuntime&&id==="puppy")continue;
   const portal=()=>({id:"portal-opening",owner:"portal-opening",target:"portal"});
   // Same original stone priority before kitchen; doorway after kitchen.
   if(portalOpeningSource&&id==="kitchen"&&portalOpeningHit(p.point,true))return portal();
   const r=routes[id],owner=roomInstances[r.owner],target=owner.hit(id,p,ctx);
   require(target===null||typeof target==="string"&&target,"Invalid source hit owner "+id);
   if(target!==null)return {id,owner:r.owner,target};
   if(portalOpeningSource&&id==="kitchen"&&portalOpeningHit(p.point))return portal();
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
  if(blocked(ctx)){candidate=monitorCandidate=null;puppyRoom()?.clear();return;}
  if(e.type==="keyboard-seat"){candidate=monitorCandidate=null;puppyRoom()?.clear();const q=privateKeyboardSeatFocus&&NATIVE_SEAT_KEYBOARD_TARGETS.find(x=>x.id===e.controlId);if(!q)return;require(routes[q.route]?.owner===pointerOwner&&typeof pointer.activateKeyboardSeat==="function","Exact original keyboard seat owner unavailable");const pointerBefore=plainFrozen(pointer.captureBefore(ctx)),accepted=pointer.activateKeyboardSeat(q.id,freeze({...ctx,before:frame,pointerBefore,inputTimestamp:e.inputTime}));require(typeof accepted==="boolean","Keyboard seat source acceptance");if(accepted){hitActions++;keyboardSeatActions++;}return;}
  if(e.type==="keyboard-media"){candidate=monitorCandidate=null;puppyRoom()?.clear();const q=NATIVE_MEDIA_KEYBOARD_TARGETS.find(x=>x.id===e.controlId);if(!q)return;const p=freeze({point:q.point,unit:view.unit}),h=hit(p,ctx);if(!h||h.id!==q.route||h.target!==q.target)return;const pointerBefore=typeof pointer.captureBefore==="function"?plainFrozen(pointer.captureBefore(ctx)):null;const accepted=roomInstances[h.owner].activate(h.id,h.target,p,freeze({...ctx,before:frame,...(pointerBefore?{pointerBefore}:{}),inputTimestamp:e.inputTime}));require(typeof accepted==="boolean","Keyboard original source acceptance");if(accepted){hitActions++;keyboardMediaActions++;ui?.syncKeyboardMedia?.();}return;}
  if(privatePuppyRuntime)puppyAcceptedPointer.add(e);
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
   pointer.pointer(e,null,ctx);puppyRoom()?.input(e.type==="pointercancel"?"cancel":"leave",e,null,ctx);return;
  }
  const p=pointFor(e,view);
  if(e.type==="pointermove"){pointer.pointer(e,p,ctx);puppyRoom()?.input("move",e,p,ctx);if(puppyRoom()?.armed())return;if(candidate&&(candidate.implicitLeave||!matches(candidate.hit,hit(p,ctx))))candidate=null;return;}
  if(e.type==="pointerdown"){
   candidate=null;const before=frame;
   // Optional original pointer-owner snapshot is captured synchronously
   // BEFORE its pointerdown movement. Earlier coalesced events in this same
   // fixed step have already run. Keep the previous immutable frame too.
   const hasPointerBefore=typeof pointer.captureBefore==="function",pointerBefore=hasPointerBefore?plainFrozen(pointer.captureBefore(ctx)):null;
   pointer.pointer(e,p,ctx);if(puppyRoom()?.input("down",e,p,ctx)||puppyRoom()?.armed())return;const h=hit(p,ctx);
   if(h)candidate={hit:h,pointerId:e.pointerId,pointerType:e.pointerType,button:e.button,before,hasPointerBefore,pointerBefore,downPoint:p,up:false};return;
  }
  if(e.type==="pointerup"){
   if(puppyRoom()?.armed()){puppyRoom().input("up",e,p,ctx);return;}
   if(candidate&&!candidate.implicitLeave&&candidate.pointerId===e.pointerId&&candidate.pointerType===e.pointerType&&candidate.button===e.button&&matches(candidate.hit,hit(p,ctx))){candidate.up=true;candidate.upAt=e.inputTime;candidate.upReceived=e.receivedAt;}else candidate=null;return;
  }
  if(e.type==="click"){
   const arm=candidate,monitorArm=monitorCandidate;candidate=monitorCandidate=null;
   const puppy=puppyRoom()?.input("click",e,p,ctx);if(puppy?.accepted)hitActions++;
   if(!puppy?.consumed&&!puppyRoom()?.armed()&&arm?.up&&e.pointerId===arm.pointerId&&e.pointerType===arm.pointerType&&e.button===arm.button&&(!arm.implicitLeave||withinDirectCompletion(arm,e))&&matches(arm.hit,hit(p,ctx))){
    // Primary source actions retain the precise pointerdown anchor.
    const journal=eventProbe&&arm.hit.id==="journal"?eventProbe.begin("journal","toggle",e.timeStamp??null,"scene",e.receivedAt,"runtime-handler"):null,actionAt=journal?eventProbe.stamp(journal):null;
    const acted=arm.hit.owner==="portal-opening"&&portalOpeningSource?portalOpeningSource.activate(p.point,c,privatePortalPassage&&arm.pointerBefore?(arm.pointerBefore.deskPose?.point??arm.pointerBefore.sipPose?.point??arm.pointerBefore.petPose?.point??arm.pointerBefore.player):null):roomInstances[arm.hit.owner].activate(arm.hit.id,arm.hit.target,arm.hasPointerBefore?arm.downPoint:p,freeze({...ctx,before:arm.before,...(arm.hasPointerBefore?{pointerBefore:arm.pointerBefore}:null),...(ui?{inputTimestamp:e.timeStamp,...(eventProbe?{inputReceipt:e.receivedAt}:{})}:{})}));
     if(acted&&arm.hit.owner==="portal-opening")portalOpeningActions++;
    require(typeof acted==="boolean","Source activation must report accepted state");if(journal){eventProbe.phase(journal,"action",actionAt);if(acted)eventProbe.accept(journal,c.revision);else eventProbe.abort(journal,"canceled");}if(acted){hitActions++;ui?.syncKeyboardMedia?.();}
   }
   commitMonitor(monitorArm,e,p,c,view);
  }
 }
 function advance(){
  gate();if(viewAuthority&&!ensureView())return;revision++;const c=clock(),view=currentView(),events=queue;queue=[];viewDirty=false;
  if(debugInputQueue&&events.length){const drained=[];for(const e of events){gate();const before=hitActions,monitorBefore=independentMonitorActions;processInput(e,c,view);drained.push(freeze({...inputWitness(e),hitActionsBefore:before,hitActionsAfter:hitActions,...(independentMonitorClick?{monitorActionsBefore:monitorBefore,monitorActionsAfter:independentMonitorActions}:{})}));}lastDrained=freeze(drained);lastDrainedRevision=revision;}
  else for(const e of events){gate();processInput(e,c,view);}
  const ctx=context(c,view);
  const sampleAdvance=ownerCpu?.sample(revision)??false;
  if(!eventProbe&&!sampleAdvance){for(const room of Object.values(roomInstances)){gate();room.advance(ctx);}}else for(const [id,room] of Object.entries(roomInstances)){gate();const measurement=id==="library"?eventProbe?.current("journal"):null,at=measurement?eventProbe.stamp(measurement):null,ownerAt=ownerCpu?.start(sampleAdvance);room.advance(ctx);ownerCpu?.record("advance",id,ownerAt);if(measurement)eventProbe.phase(measurement,"library-advance",at);}
  updateCount++;
  // Input/event edges and ownership/reduced-motion changes retain immediate
  // capture. Pure fixed-step progression updates every controller but only
  // the last undrawn snapshot is composed on the shared RAF.
  if(coalesceVisualCapture&&!c.reduced&&!frame?.reduced&&!uiDirty&&!events.some(e=>e.type!=="pointermove")){
   if(deferredVisual)coalescedVisualSteps++;
   // Portal's authored wall-clock quantization is stateful across steps;
   // advance only its small source receipt on every step, as before.
   deferredVisual={c,view,portalFrame:portalOpeningSource.capture(c)};
  }else{if(deferredVisual)coalescedVisualSteps++;capture(c,view);}
 }
 function submitCaptured(view,{pendingView=false}={}){
  const sampleSubmit=ownerCpu?.sample(submitted+1)??false,ownerAt=ownerCpu?.start(sampleSubmit),eventTokens=eventProbe?.capture(),composeAt=eventTokens?.length?eventProbe.stamp():null,out=compiled.compose(frame,view,{commands,trace:debugTrace?trace:null});ownerCpu?.record("compose","scene",ownerAt);
  if(eventTokens)for(const token of eventTokens)eventProbe.phase(token,"compose",composeAt);
  require(out&&Array.isArray(out.commands)&&out.commands.length<=assembly.maxCommands,"Invalid native compositor output");
  gate();const drawAt=eventTokens?.length?eventProbe.stamp():null,ownerDrawAt=ownerCpu?.start(sampleSubmit);require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");ownerCpu?.record("submit","scene",ownerDrawAt);
  if(eventTokens)for(const token of eventTokens)eventProbe.phase(token,"gpu-submit",drawAt);
  if(viewAuthority&&(pendingView||status==="first-frame"))require(viewAuthority.guardFullDraw(backend,view)===true,"New authoritative full GPU draw guard failed");
  submitted++;ui?.afterSubmit(frame,{currentPointer:!pendingView&&!viewUiSuspended&&queue.length===0&&!uiDirty});if(viewAuthority&&(pendingView||status==="first-frame"))require(!uiDirty&&backend&&["ready","first-frame"].includes(status),"UI changed authoritative frame during guarded presentation");profiler?.submitted();if(eventTokens&&!pendingView&&status==="ready")eventProbe.submit(eventTokens,frame.revision);
  if(ui?.privateGuardedHost===true&&(pendingView||status==="first-frame")){const epoch=ui.hostEpoch();require(Number.isSafeInteger(epoch)&&epoch>=0&&viewUiSuspended&&!pendingHostGuard,"Invalid original host guard epoch");pendingHostGuard={token:freeze({}),generation:backendGeneration,revision,key:viewAuthority.viewKey(view),epoch,consumed:false,confirmed:false};}
  return true;
 }
 function completeAuthoritativeView(view){require(viewAuthority&&equalView(view,capturedView),"Accepted frame does not match captured view");committedView=view;initialPendingView=null;if(ui?.privateGuardedHost!==true)acceptIngressView(view);invalidateReadyTicket();}
 function finishFirstFrame(view){if(status!=="first-frame")return;if(viewAuthority){require(initialPendingView,"Missing first view authority");completeAuthoritativeView(view);resumeUiView();viewInputLocked=false;viewDeferred=false;}status="ready";readyResolve(api);readyTabDraw();
 }
 function draw(){
  gate();require(frame&&!deferredVisual,"Missing final immutable frame");
  // Modal actions arrive synchronously from original DOM; don't submit a stale
  // frame after an owner transition, wait for the next fixed-state capture.
  if(uiDirty||viewAuthority&&!ensureView())return false;
  const v=currentView();const ok=submitCaptured(v);if(ok){finishFirstFrame(v);readyTabDraw();}return ok;
 }
 function canAdvance(){try{return (status==="ready"||status==="first-frame")&&!hidden()&&(!viewAuthority||ensureView())&&(queue.length>0||viewDirty||uiDirty||Object.values(roomInstances).some(r=>r.wantsFrame(frame))||!!portalOpeningSource&&!frame?.reduced);}catch(e){fail(e);return false;}}
 const scheduler=createNativeFrameScheduler({hidden,request,cancel,advance,draw,canAdvance,finishAdvance:coalesceVisualCapture?finishVisualAdvance:null,service:ms=>{if(["ready","first-frame"].includes(status)&&(!viewAuthority||!viewUiSuspended&&(explicitBarrier&&viewDeferred||ensureView())))ui?.flush(ms);},hasWork:()=>["ready","first-frame"].includes(status)&&(!viewAuthority||!viewBlocked&&!viewUiSuspended&&(!viewInputLocked||explicitBarrier&&viewDeferred))&&!!ui?.needsFrame(),now,stepMs,maxDelta,profile:profile?sample=>profiler?.record(sample):null,onError:fail,onCallback:assembly.capabilities.includes("native-original-server-rack")?ts=>{rackPaintTimestamp=ts;eventProbe?.raf(ts);}:eventProfile?ts=>eventProbe?.raf(ts):null});
 // Profile-only compact event snapshot: no GL calls, readback or new scheduler.
 function tabDiagnosticSnapshot(){
  const s=scheduler.snapshot();let b=null;try{b=backend?.snapshot()??null;}catch{}if(status==="ready"&&(!b||![b.frames,b.calls,b.uploads].every(Number.isSafeInteger)))return null;
  return {hidden:!!hidden(),status,targetsParked,pending:s.pending,counters:{requested:s.requested,callbacks:s.callbacks,simulated:s.simulated,schedulerSubmitted:s.submitted,hiddenCallbacks:s.hiddenCallbacks,submitted,updateCount,bootCount,recoveryCount,gpuFrames:b?.frames??0,gpuCalls:b?.calls??0,gpuUploads:b?.uploads??0}};
 }
 function tabEvent(kind){if(tabObserver)try{tabObserver(kind,tabDiagnosticSnapshot());}catch{/* Diagnostic failures cannot affect the world. */}}
 function readyTabDraw(){if(tabDrawNeeded&&status==="ready"&&!hidden()&&!viewBlocked&&!viewInputLocked){tabDrawNeeded=false;tabEvent("draw");}}
 function releaseAssets(){eventProbe?.cancelAll();retireViewGeneration();targetsParked=false;backendGeneration++;try{registry?.dispose?.();}catch(e){if(explicitBarrier)viewRetirementError=String(e);}registry=null;assets=null;backend=null;}
 function clearRuntime(){
  deferredVisual=null;
  candidate=monitorCandidate=speakerIngressGesture=null;queue=[];queuedGesture=false;viewDirty=false;uiDirty=false;scheduler.park();
  try{ui?.dispose();}catch{}ui=null;lastView=null;committedView=null;initialPendingView=null;capturedView=null;mediaViewInvalidated=false;revokeIngress();invalidateReadyTicket();viewInputLocked=false;viewDeferred=false;uiReconcilePending=false;viewBlocked=false;viewUiSuspended=false;viewCommittedDirect=false;
  for(const room of Object.values(roomInstances)){try{room?.dispose?.();}catch{}}portalOpeningSource?.dispose();portalOpeningSource=null;
  releaseAssets();compiled=null;frame=null;map=null;roomInstances={};slotOwners=new Map();
 }
 function parkMediaView(){puppyRoom()?.park();portalOpeningSource?.park();roomInstances[pointerOwner]?.parkTransientEffects?.();roomInstances["printer-room"]?.parkTransientEffects?.();roomInstances["server-rack"]?.parkTransientEffects?.();roomInstances["workshop-display-scope"]?.parkTransientEffects?.();roomInstances["star-beam"]?.parkTransientEffects?.();roomInstances["star-projector"]?.parkTransientEffects?.();roomInstances["lab-gear"]?.parkTransientEffects?.();roomInstances["sakura-isle"]?.parkTransientEffects?.();roomInstances["west-isle"]?.parkTransientEffects?.();if(persistentScreenRaster){roomInstances["lounge-media"]?.park();if(viewAuthority)mediaViewInvalidated=true;}}
 function captureViewRevision(view){finishVisualAdvance();revision++;const c=clock(),ctx=context(c,view);for(const room of Object.values(roomInstances)){gate();room.advance(ctx);}updateCount++;capture(c,view);if(mediaViewInvalidated){mediaViewInvalidated=false;mediaViewRecaptures++;}}
 function holdViewRenderer(error){
  deferredVisual=null;
  if(disposed||status==="renderer-held")return;eventProbe?.cancelAll("error");
  failure=String(error?.message??error);status="renderer-held";bootEpoch++;revokeIngress();invalidateReadyTicket();clearGesture();scheduler.block();
  try{suspendView(null,{force:true});}catch(e){failure+="; UI suspend failed: "+String(e);}
  if(explicitBarrier&&ui)try{require(lockedUiCall(()=>ui.holdView(uiContext()))===true,"Explicit UI hold rejected");viewUiSuspended=true;viewInputLocked=true;}catch(e){failure+="; owner hold failed: "+String(e);}
  viewBlocked=true;viewCommittedDirect=false;initialPendingView=null;try{parkMediaView();}catch(e){failure+="; media park failed: "+String(e);}releaseAssets();readyReject(error);onError(error);
 }
 function fail(error){
  if(disposed||status==="renderer-held")return;
  // A real GL loss can be observable before the queued trusted contextlost event.
  // Treat that failed submission as the same loss boundary; the guarded event
  // still owns restore, and the backend-generation token prevents duplication.
  if(privatePuppyRuntime&&["ready","first-frame"].includes(status)&&backend?.isContextLost?.()===true){contextLost(backendGeneration);return;}
  eventProbe?.cancelAll("error");if(viewAuthority&&ui&&(explicitBarrier||viewBlocked||viewInputLocked||status==="first-frame"||status==="recovering"||status==="context-lost")){holdViewRenderer(error);return;}failure=String(error?.message??error);status="failed";clearRuntime();readyReject(error);onError(error);
 }
 function assetRequest(){return fixture?{fixture:{id:fixture.id,inputKeys:fixture.inputKeys,effects:assembly.effects,hooks:assembly.hooks,...((assembly.capabilities.includes("native-original-printer-raster")||assembly.capabilities.includes("native-original-cat-dream-raster")||assembly.capabilities.includes("native-original-server-rack"))?{slotKeys:fixture.slotKeys,excludedSlotKeys:fixture.excludedSlotKeys,routes:fixture.routes}:{})},effects,hooks,capabilities:assembly.capabilities}:{effects,hooks,capabilities:assembly.capabilities};}
 function openBackend(){
  const media=persistentScreenRaster?roomInstances["lounge-media"]:null;
  if(persistentScreenRaster)require(media?.screenSource&&typeof media.refresh==="function"&&typeof media.park==="function","Missing original screen source binding");
  const typed=typedLoungeGestures?roomInstances[pointerOwner]?.typedGestureProvider:null;if(typedLoungeGestures)require(typed?.owns&&typed.plan,"Missing typed original gesture provider");
  const backendMap=explicitBarrier?assets.json("worldMap"):map;
  if(explicitBarrier)require(backendMap===map||JSON.stringify(backendMap)===JSON.stringify(map),"Verified recovery map differs from original authored scene");
  const token=++backendGeneration,factory=x=>{if(privatePuppyRuntime){const p=puppyRoom();require(isHeldPuppyRoom(p)&&typeof x.retainPuppySource==="function","Missing verified puppy source");p.bind(x.retainPuppySource(token));}return backendFactory({...x,map:backendMap,assets,...(viewAuthority?{initialView:initialPendingView??committedView}:{}),onLost:()=>contextLost(token),...(media?{persistentScreenSource:media.screenSource}:{}),...(typed?{typedGestureProvider:typed}:{}),...(privatePuppyRuntime?{puppyRasterProvider:puppyRoom().rasterPort}:{}),...(portalOpeningSource?{privatePortalOpeningPort:portalOpeningSource.port}:{})});};
  const finish=value=>{gate();require(token===backendGeneration,"Native upload generation changed");backend=value;require(backend&&typeof backend.draw==="function","Native GPU draw absent");};
  if(typeof assets.uploadStreaming==="function"){require(!viewAuthority,"Optional committed view boot requires synchronous verified source generation");return assets.uploadStreaming(factory).then(finish);}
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
  status="context-lost";revokeIngress();invalidateReadyTicket();clearGesture();if(viewAuthority)try{suspendView(null,{force:true});}catch(error){fail(error);return;}scheduler.park();ui?.park();parkMediaView();releaseAssets();
 }
 // An actual trusted context-restored event authorizes fresh verification/upload.
 // Ordinary visibility changes never use this path or recreate room owners.
 function restoreContext(event){
  if(disposed||!(status==="context-lost"||viewAuthority&&status==="renderer-held")||event?.type!=="webglcontextrestored"||event.isTrusted!==true)return false;
  if(explicitBarrier&&ui){try{if(ui.ownerRecoveryAllowed()!==true)return false;}catch{return false;}}
  status="waiting-recovery";if(!hidden())void recover();return true;
 }
 async function recover(){
  if(disposed||booting||hidden()||status!=="waiting-recovery")return;
  booting=true;status="recovering";const epoch=++bootEpoch;recoveryCount++;
  try{
   if(viewAuthority)await awaitViewRetirement();gate();if(viewAuthority)require(epoch===bootEpoch,"Visibility invalidated retired view recovery");registry=registryFactory({hidden,visibilityTarget:doc});require(registry?.load&&registry?.dispose,"Invalid native recovery registry");
   assets=await registry.load(assetRequest());require(epoch===bootEpoch,"Visibility invalidated native recovery");gate();
   require(assets.plan.fullWorld===assembly.fullWorld&&JSON.stringify(assets.textureSizes)===texturePin,"Recovered asset scope or sizes changed");
   // Fresh loader rechecks pinned map and texture bytes. Keep authored room
   // instances and the detached last frame unchanged; never rerun initialize.
   assets.json("worldMap");const oldView=capturedView,nextView=viewAuthority?initialBacking():null;const opening=openBackend();if(opening)await opening;require(epoch===bootEpoch,"Visibility invalidated native recovery upload");gate();
   if(viewAuthority){resizeLockedUi(nextView);const reconcile=reconcileLockedUi(nextView);if(!equalView(oldView,nextView)||mediaViewInvalidated||reconcile)captureViewRevision(nextView);attachViewGeneration();viewBlocked=false;viewCommittedDirect=false;scheduler.unblock();}
   else refreshPersistentScreens();status="first-frame";scheduler.dirty();
  }catch(error){
   if(disposed)return;
   if(epoch!==bootEpoch||hidden()){releaseAssets();status="waiting-recovery";}else fail(error);
  }finally{booting=false;if(status==="waiting-recovery"&&!hidden()&&!disposed)void recover();}
 }
 async function boot(){
  if(disposed||booting||hidden()||(status==="ready"||status==="first-frame")||status==="failed")return;
  booting=true;status="booting";const epoch=++bootEpoch;bootCount++;
  try{
   if(viewAuthority)await awaitViewRetirement();gate();if(viewAuthority)require(epoch===bootEpoch,"Visibility invalidated retired view boot");registry=registryFactory({hidden,visibilityTarget:doc});require(registry?.load&&registry?.dispose,"Invalid native asset registry");
   assets=await registry.load(assetRequest());require(epoch===bootEpoch,"Visibility invalidated native boot");gate();
   require(assets.plan.fullWorld===assembly.fullWorld,"Wrong native asset scope");map=assets.json("worldMap");if(privatePortalOpening)portalOpeningSource=createPrivatePortalOpeningSource(map,{passage:privatePortalPassage,threshold:privatePortalThreshold});
   const glassPredecessor=assembly.capabilities.includes(GLASS_CAP)?reverseGlassMap(map):map;const roofPredecessor=assembly.capabilities.includes(ROOF_CAP)?reverseRoofMap(glassPredecessor):glassPredecessor;const outerPredecessor=assembly.capabilities.includes(OUTER_CAP)?reverseOuterMap(roofPredecessor):roofPredecessor;const sakuraPredecessor=assembly.capabilities.includes(SAKURA_CAP)?reverseSakuraMap(outerPredecessor):outerPredecessor;const dialPredecessor=assembly.capabilities.includes(DIAL_CAP)?reverseStarDialMap(sakuraPredecessor):sakuraPredecessor;
   if(assembly.capabilities.includes(VAULT_CAP)||assembly.capabilities.includes(DISH_CAP)){require(assembly.capabilities.includes(VAULT_CAP)&&assembly.capabilities.includes(DISH_CAP),"Both original base variants required");assertVaultDishMap(dialPredecessor.labGearMotion?reverseRuntimeGearMap(dialPredecessor):dialPredecessor);}
   const fullPlan=createNativeScenePlan(map),reqs=nativeSceneRequirements(fullPlan);
   require(sameSet(reqs.effects,[...FULL_NATIVE_EFFECTS,...(assembly.capabilities.includes("native-original-server-rack")&&map.serverRackMotion?.hitSha256==="0ccc8b6fba771a7adb901e7aa16b816aaf575a51580c03861337674a8541f140"?["server-rack"]:[]),...(assembly.capabilities.includes("native-original-study-books")&&map.studyBooksMotion?.cleanPlateSha256==="0175ddc75687ef1499a4052f54c63860fe11fbdef8e15fd8be2b3c6f63841682"?["study-books"]:[]),...(assembly.capabilities.includes("native-original-workshop-display-scope")&&map.workshopDisplayScopeMotion?.captureRun===53240370213?["lab-displays","lab-scope"]:[]),...(assembly.capabilities.includes("native-original-star-beam")&&map.starBeamMotion?.cleanPlateSha256==="e1afd64cb00001709b7a9ff307a1b4fb0b26aa63bc3197a7d6896dfc9fad4aed"?["star-beam"]:[]),...(assembly.capabilities.includes("native-original-star-projector")&&map.starProjectorMotion?.cleanPlateSha256==="ca844363f5dfe1be20cffaa954d8cc2b76eec086cd3857675b16f020048c6873"?["star-projector","star-projector-glass"]:[]),...(assembly.capabilities.includes(VAULT_CAP)&&map.studyVaultMotion?.cleanPlateSha256===VAULT_CLEAN?["wall-vault"]:[]),...(assembly.capabilities.includes(DISH_CAP)&&isOriginalDishMap(map)?["satellite-dish"]:[]),...(assembly.capabilities.includes(CABINET_CAP)&&isCabinetDrawerMap(map)?["cabinet-drawers"]:[]),...(assembly.capabilities.includes(IVY_CAP)&&isIvyMap(map)?["lab-ivy"]:[]),...(assembly.capabilities.includes(GEAR_CAP)&&map.labGearMotion?.captureArtifact===18446125776?["lab-gear"]:[]),...(assembly.capabilities.includes(DIAL_CAP)&&map.starDialMotion?["star-dial"]:[]),...(assembly.capabilities.includes(SAKURA_CAP)&&map.sakuraMotion?.cleanPlateSha256==="aef1f7d3c17f9ee72d7b25748dde2f808e661f6b25db85d38a9d4c7109dcef05"?["sakura-isle"]:[]),...(assembly.capabilities.includes(OUTER_CAP)&&map.westIsleMotion?.cleanPlateSha256==="4a9e24d7e288032d15fedd862ce4dba73942bb1423e04a39fbedb8748f824129"?OUTER_IDS:[]),...(assembly.capabilities.includes(ROOF_CAP)&&map.observatoryRoofMotion?["observatory-roof-motion"]:[]),...(assembly.capabilities.includes(GLASS_CAP)&&isGlassMap(map)?["garden-glass"]:[])])&&sameSet(reqs.hooks,FULL_NATIVE_HOOKS)&&sameSet(reqs.plates,FULL_NATIVE_PLATES),"Frozen world scene inventory mismatch");
   const plan=fixture?fixturePlan(fullPlan,fixture):fullPlan;
   const compiler=fixture?fixture.compile:compileNativeScene;
   if(assets.privatePackedSkyRuntime===true)require(explicitBarrier&&fixture&&plan.length===53+Number(privatePuppyRuntime)+Number(assembly.capabilities.includes("native-original-printer-raster")&&privatePuppyRuntime&&plan.some(s=>s.key==="effect:printer"))+Number(assembly.capabilities.includes("native-original-cat-dream-raster")&&privatePuppyRuntime&&plan.some(s=>s.key==="effect:cat-dreams"))+Number(assembly.capabilities.includes("native-original-server-rack")&&privatePuppyRuntime&&plan.some(s=>s.key==="effect:server-rack"))+Number(assembly.capabilities.includes("native-original-study-books")&&privatePuppyRuntime&&plan.some(s=>s.key==="effect:study-books"))+2*Number(assembly.capabilities.includes("native-original-workshop-display-scope")&&privatePuppyRuntime&&["lab-displays","lab-scope"].every(id=>plan.some(s=>s.key==="effect:"+id)))+Number(assembly.capabilities.includes("native-original-star-beam")&&privatePuppyRuntime&&plan.some(s=>s.key==="effect:star-beam"))+4*Number(assembly.capabilities.includes("native-original-shore-raster")&&privatePuppyRuntime&&["frog","frog-flight","frog-splash","turtle"].every(k=>plan.some(s=>s.key==="effect:"+k)))+Number(assembly.capabilities.includes(VAULT_CAP)&&privatePuppyRuntime&&plan.some(s=>s.key==="effect:wall-vault"))+Number(assembly.capabilities.includes(DISH_CAP)&&privatePuppyRuntime&&plan.some(s=>s.key==="effect:satellite-dish"))+2*Number(assembly.capabilities.includes("native-original-star-projector")&&privatePuppyRuntime&&["star-projector","star-projector-glass"].every(id=>plan.some(s=>s.key==="effect:"+id)))+Number(assembly.capabilities.includes(CABINET_CAP)&&privatePuppyRuntime&&plan.some(s=>s.key==="effect:cabinet-drawers"))+Number(assembly.capabilities.includes(IVY_CAP)&&privatePuppyRuntime&&plan.some(s=>s.key==="effect:lab-ivy"))+Number(assembly.capabilities.includes(GEAR_CAP)&&privatePuppyRuntime&&plan.some(s=>s.key==="effect:lab-gear"))+Number(assembly.capabilities.includes(DIAL_CAP)&&privatePuppyRuntime&&plan.some(s=>s.key==="effect:star-dial"))+Number(assembly.capabilities.includes(ROOF_CAP)&&privatePuppyRuntime&&plan.some(s=>s.key==="effect:observatory-roof-motion"))+Number(assembly.capabilities.includes(SAKURA_CAP)&&privatePuppyRuntime&&plan.some(s=>s.key==="effect:sakura-isle"))+Number(assembly.capabilities.includes(OUTER_CAP)&&privatePuppyRuntime&&OUTER_IDS.every(id=>plan.some(s=>s.key==="effect:"+id)))+Number(assembly.capabilities.includes(GLASS_CAP)&&privatePuppyRuntime&&plan.some(s=>s.key==="effect:garden-glass"))&&!!assets.privatePuppyRuntime===privatePuppyRuntime,"Private packed sky exact responsive compiler");
   compiled=compiler(map,{textureSizes:assets.textureSizes,effects,hooks,capabilities:assembly.capabilities,maxCommands:assembly.maxCommands,scopePlan:plan,...(assets.privatePackedSkyRuntime===true?{packedSkyRootWitness:true}:{})});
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
   const c=clock(),view=viewAuthority?initialBacking():currentView();
   texturePin=JSON.stringify(assets.textureSizes);
   if(uiFactory){
    // UI and room state share the same initial closed snapshot. Mount only
    // after the backend is ready; any later boot failure disposes the island.
    const opening=openBackend();if(opening)await opening;require(epoch===bootEpoch,"Visibility invalidated native boot upload");gate();
    ui=uiFactory({map,assets,pointer:roomInstances[pointerOwner],context:uiContext,wake:()=>scheduler.wake(),stateChanged:uiChanged,handlePointer,...(inputIngress?{inputIngress,privateHostRuntime}:{}),...(profiler?{observeInput:(category,event)=>profiler.recordInput(category,event)}:{}),...(eventProbe?{eventProfile:eventProbe}:{})});
    require(ui&&["blocked","state","hitMailbox","activateMailbox","needsFrame","flush","notePointer","resize","afterSubmit","park","dispose",...(viewAuthority?["suspendView","resumeView"]:[]),...(explicitBarrier?["canSuspendView","quiesceView","resizeLocked","reconcileView","holdView","ownerRecoveryAllowed"]:[])].every(k=>typeof ui[k]==="function"),"Invalid native UI runtime port");if(ui.privateGuardedHost===true)require(explicitBarrier&&["hostEpoch","finalPublicationFloor","noteCommittedRawPointer"].every(k=>typeof ui[k]==="function"),"Missing private mounted host receipt port");
   }
   const ctx=context(c,view);
   for(const r of Object.values(roomInstances)){gate();r.initialize?.(ctx);}capture(c,view);gate();
   if(!uiFactory){const opening=openBackend();if(opening)await opening;require(epoch===bootEpoch,"Visibility invalidated native boot upload");gate();}
   if(viewAuthority){require(suspendView(null,{force:true}),"Initial UI owner lock rejected");if(explicitBarrier){resizeLockedUi(view);reconcileLockedUi(view);if(uiDirty)capture(c,view);}attachViewGeneration();viewBlocked=false;scheduler.unblock();}status="first-frame";scheduler.dirty();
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
   revokeIngress();invalidateReadyTicket();clearGesture();if(explicitBarrier&&viewOwner&&!targetsParked&&["ready","first-frame"].includes(status)){targetsParked=true;try{parkMediaView();backend?.parkTargets?.();}catch(error){fail(error);return;}}if(viewAuthority&&viewOwner)try{viewOwner.park();}catch(error){fail(error);return;}scheduler.park();ui?.park();
   if(status==="booting"||status==="recovering"){bootEpoch++;registry?.dispose?.();}
   else if((status==="ready"||status==="first-frame")&&!targetsParked){
    // Delete only transient actor targets. Keep immutable source texture
    // pages, program state and detached simulation; ordinary return is warm.
    targetsParked=true;try{parkMediaView();backend?.parkTargets?.();}catch(error){fail(error);}
   }
   tabEvent("parked");return;
  }
  if(tabObserver){tabDrawNeeded=true;tabEvent("visible");}
  targetsParked=false;
  if(status==="ready"||status==="first-frame"){try{puppyRoom()?.refresh();}catch(error){fail(error);return;}if(viewAuthority)requestDesiredView();else try{refreshPersistentScreens();scheduler.dirty();}catch(error){fail(error);}return;}
  if(status==="waiting-visible"||status==="booting")void boot();else if(status==="waiting-recovery")void recover();
 }
 function start(){
  require(!disposed,"Native runtime disposed");
  if(started)return ready;started=true;if(profile)profiler=createNativeProfiler({now,initiallyHidden:hidden()});if(eventProfile)eventProbe=createNativeEventProfiler({now,hidden,revision:()=>revision,admitted:()=>status==="ready"&&!disposed&&!viewInputLocked&&!viewBlocked});doc.addEventListener("visibilitychange",visibility);
  status="waiting-visible";if(!hidden())void boot();return ready;
 }
 // Web Audio priming must happen inside an actual user gesture, even on
 // browsers that require transient activation. Playback itself remains
 // exclusively owned by the already-authoritative queued input transaction.
 // Track only the original speaker ingress; no duplicate visual/action path.
 function primeTrustedSpeakerIngress(item){
  const media=roomInstances["lounge-media"];
  if(!media?.prepareTrustedSpeaker)return;
  const type=item.type;
  if(type==="pointerdown")speakerIngressGesture=null;
  if(type!=="pointerdown"&&!speakerIngressGesture)return;
  if(type==="pointercancel"){speakerIngressGesture=null;return;}
  if(type==="pointerleave"){
   if(directLeave(speakerIngressGesture,item))speakerIngressGesture.implicitLeave=true;
   else speakerIngressGesture=null;
   return;
  }
  const view=currentView(),ctx=context(clock(),view),p=pointFor(item,view),h=hit(p,ctx);
  if(type==="pointerdown"){
   if(h?.owner==="lounge-media"&&["left-speaker","right-speaker"].includes(h.target))
    speakerIngressGesture={hit:h,pointerId:item.pointerId,pointerType:item.pointerType,button:item.button,up:false};
   return;
  }
  const arm=speakerIngressGesture;
  if(item.pointerId!==arm.pointerId||item.pointerType!==arm.pointerType||!matches(arm.hit,h)){speakerIngressGesture=null;return;}
  if(type==="pointermove"){if(arm.implicitLeave)speakerIngressGesture=null;return;}
  if(type==="pointerup"){
   if(!samePointer(arm,item)||arm.implicitLeave){speakerIngressGesture=null;return;}
   arm.up=true;arm.upAt=item.inputTime;arm.upReceived=item.receivedAt;return;
  }
  if(type==="click"){
   speakerIngressGesture=null;
   if(arm.up&&samePointer(arm,item)&&(!arm.implicitLeave||withinDirectCompletion(arm,item)))media.prepareTrustedSpeaker(arm.hit.target,p);
  }
 }
 function handleKeyboard(e,receipt,id){
  const el=keyboardButtons.get(id);if(!privateKeyboardMediaFocus||!el||!el.isConnected||el.disabled||e?.target!==el||e.currentTarget!==el||doc.activeElement!==el||e.isTrusted!==true||e.detail!==0||e.type!=="click")return false;
  if(!inputIngress?.consume(e,receipt,"keyboard")||!ingressCurrent()||queuedGesture||candidate||monitorCandidate||queue.length>=maxQueuedInputs)return false;
  queue.push(freeze({type:privateKeyboardSeatFocus&&NATIVE_SEAT_KEYBOARD_TARGETS.some(q=>q.id===id)?"keyboard-seat":"keyboard-media",controlId:id,inputTime:e.timeStamp,receivedAt:now()}));scheduler.wake();return true;
 }
 function handlePointer(e,receipt){
  if(inputIngress&&!inputIngress.consume(e,receipt,"scene"))return false;
  if(status!=="ready"||hidden()||disposed||viewInputLocked||ui?.blocked()){puppyRoom()?.clear();return false;}
  try{if(viewAuthority&&!ensureView())return false;}catch(error){fail(error);return false;}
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
  const item=freeze({type,pointerId,clientX:e.clientX??0,clientY:e.clientY??0,pointerType:e.pointerType??"mouse",button:Number.isInteger(e.button)?e.button:null,buttons:Number.isInteger(e.buttons)?e.buttons:null,noRelatedTarget:e.relatedTarget===null,inputTime,receivedAt,...(debugInputQueue?{diagnosticSerial:++diagnosticSerial}:{}),...(ui||eventProbe?{timeStamp:Number.isFinite(e.timeStamp)?e.timeStamp:null}:{})});
  ui?.notePointer(item);
  if(type==="pointermove"&&!queuedGesture&&!candidate&&!monitorCandidate&&queue.at(-1)?.type==="pointermove"&&queue.at(-1).pointerId===pointerId)queue[queue.length-1]=item;
  else{if(queue.length>=maxQueuedInputs){clearGesture();rejectedInput++;return false;}queue.push(item);}
  if(type==="pointerdown")queuedGesture=true;else if(type==="click"||cancelLike)queuedGesture=false;
  try{primeTrustedSpeakerIngress(item);}catch(error){fail(error);return false;}
  if(ui?.privateGuardedHost===true&&type==="pointermove"){acceptedHostRaw=e;try{ui.noteCommittedRawPointer(e);}catch(error){fail(error);return false;}finally{acceptedHostRaw=null;}}
  scheduler.wake();return true;
 }
 function invalidateView(){if(viewAuthority)return requestDesiredView();if(status!=="ready"||hidden())return false;eventProbe?.cancelAll();ui?.park();viewDirty=true;scheduler.wake();return true;}
 function dispose(){if(disposed)return;disposed=true;bootEpoch++;status="disposed";doc.removeEventListener("visibilitychange",visibility);clearRuntime();readyReject(Error("Native runtime disposed"));}
 const api=freeze({start,handlePointer,...(tabObserver?{tabDiagnosticSnapshot}:{}),...(inputIngress?{inputIngress}:{}),observeInput:(category,event)=>profiler?.recordInput(category,event)??false,invalidateView,restoreContext,dispose,snapshot:()=>freeze({status,failure,mode:assembly.mode,fullWorld:assembly.fullWorld,releaseQualified:false,revision,updateCount,submitted,hitActions,...(privateKeyboardMediaFocus?{keyboardMediaActions,keyboardFocusPorts:keyboardButtons.size}:{}),...(privateKeyboardSeatFocus?{keyboardSeatActions}:{}),...(coalesceVisualCapture?{visualCaptures,coalescedVisualSteps,pendingVisualCapture:!!deferredVisual}:{}),...(portalOpeningSource?{portalOpeningActions,portalOpening:portalOpeningSource.snapshot()}:{}),...(independentMonitorClick?{independentMonitorActions}:{}),rejectedInput,bootCount,recoveryCount,queuedInput:queue.length,...(debugInputQueue?{inputQueueWitness:freeze({validatedSerial:diagnosticSerial,pending:freeze(queue.map(inputWitness)),lastDrained,lastDrainedRevision})}:{}),...(viewAuthority?{viewAuthority:freeze({committed:committedView,blocked:viewBlocked,inputLocked:viewInputLocked,deferred:viewDeferred,readinessEpoch,readinessAccepted,readinessRejected,ingressEpoch,ingressBoundary,ingressAccepted,ingressRejected,uiSuspended:viewUiSuspended,serial:viewSerial,rendererHeld:status==="renderer-held",mediaInvalidated:mediaViewInvalidated,mediaRecaptures:mediaViewRecaptures,generation:viewOwner?.snapshot()??null,retirementError:viewRetirementError})}:{}),scheduler:scheduler.snapshot(),profiler:profiler?.snapshot()??null,...(ownerCpu?{ownerCpu:ownerCpu.snapshot()}:{}),...(eventProbe?{eventProfile:eventProbe.snapshot()}:{}),...(profiler||debugTrace?{assetRegistry:assets?.snapshot?.()??null}:{}),trace:debugTrace?trace.map(r=>({...r})):null})});
 return api;
}
