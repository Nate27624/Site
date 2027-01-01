import {compileScopedNativeScene} from "./native-scene-order.js";
import {ownsNativeCatDreamRoom} from "./native-multi-region.js";
import {isCatDreamControllerWitness} from "./native-shared-player-room.js";
import {CAT_DREAM_CONTROLLER_CAP} from "./native-cat-dream-controller-witness.js";
import {currentOriginalMonitorRow,MONITOR_SLOT} from "./native-monitor-provider.js";
import {compileNativeScene,createNativeScenePlan,nativeSceneRequirements} from "./native-scene-order.js";
import {createNativeFrameScheduler,createNativeProfiler} from "./native-frame-lifecycle.js";
import {NATIVE_ASSET_ALIASES,PROVIDER_ASSETS} from "./native-asset-contract.js";
import {FULL_NATIVE_EFFECTS,FULL_NATIVE_HOOKS,FULL_NATIVE_PLATES,FULL_NATIVE_INPUT_ORDER,NATIVE_ROUTE_ASSETS} from "./native-world-contract.js";
const freeze=Object.freeze,own=(o,k)=>Object.hasOwn(o,k);
// Direct-manipulation browsers may emit the normal implicit pointerleave
// after accepted pointerup but before the associated trusted click. Keep
// only that exact completion authority for a bounded event/receipt interval.
const DIRECT_CLICK_MS=500;
// Issuance occurs only inside the actual synchronous runtime submit below.
// Neither a descriptor clone nor arbitrary callback can mint this receipt.
const canonicalSourceFrames=new WeakMap(),canonicalSourcePorts=new WeakSet(),canonicalReceivers=new WeakMap(),canonicalCatLeases=new WeakMap();
// Consumer-only exact current original cat lease, issued only in the same
// actual synchronous canonical submit as the normal53 frame. No cat source
// command can enter the packed renderer's primary command array.
export function ownsCanonicalCatDreamLease(lease,geometry){const r=canonicalCatLeases.get(lease);return !!r&&r.consumed&&r.publicRow.catLease===lease&&lease.geometry===geometry&&r.live();}
export const isCanonicalActorSourcePort=port=>canonicalSourcePorts.has(port)&&!canonicalReceivers.has(port);
export function claimCanonicalActorSourceReceiver(port){require(isCanonicalActorSourcePort(port),"Foreign/repeated canonical backend port");const receiver=freeze({});canonicalReceivers.set(port,receiver);return receiver;}
export function takeCanonicalActorSourceFrame(port,receipt,commands,projection,rects,receiver){
 const r=canonicalSourceFrames.get(receipt);
 require(receiver&&canonicalReceivers.get(port)===receiver&&r&&r.port===port&&!r.consumed&&r.commands===commands&&r.view.projection===projection&&r.view.rects===rects&&r.live(),"Foreign/stale canonical actor source frame");
 r.consumed=true;
 return r.publicRow;
}
export function canonicalActorSourceFrameCurrent(port,receipt,row,receiver){
 const r=canonicalSourceFrames.get(receipt);return !!receiver&&canonicalReceivers.get(port)===receiver&&!!r&&r.port===port&&r.consumed&&r.publicRow===row&&r.live();
}
// Prepared only by the claimed backend receiver, while its actual canonical
// frame is still consumed. Commit is pure metadata: no view/owner/GL callback.
// The sealed identity is counted by the runtime even if the later host floor
// fails. It is not a browser presentation or rollback guarantee.
export function prepareCanonicalActorSourceAcceptance(port,receipt,row,receiver,staticFinish,actorFinish){
 const r=canonicalSourceFrames.get(receipt);
 require(receiver&&canonicalReceivers.get(port)===receiver&&r&&r.port===port&&r.consumed&&!r.prepared&&!r.accepted&&r.publicRow===row&&staticFinish&&actorFinish,"Foreign/repeated canonical acceptance preparation");
 const seal=freeze({row,receiver,staticFinish,actorFinish,backendGeneration:row.backendGeneration,revision:row.revision,key:row.key});
 r.prepared=seal;
 const valid=()=>canonicalSourceFrames.get(receipt)===r&&r.consumed&&!r.accepted&&r.prepared===seal&&r.port===port&&r.publicRow===row;
 return freeze({valid,commit(){if(!valid())return false;r.accepted=seal;return true;}});
}
// Private diagnostic only. The original c75 DOM elevates the cursor and,
// for right-side petting after its CSS-clock threshold, cat + detached glove.
// This metadata describes only exact local occurrence constraints; it never
// reorders the canonical stream, authorizes a draw, or certifies legacy pixels.
function legacyCatOrderDiagnostic(room,stream,cat,dream,gen){
 const player=room.state;
 const F=freeze,need=(v,m)=>require(v,"HOLD legacy cat order source "+m),ord=c=>{const i=stream.indexOf(c);need(i>=0&&stream.lastIndexOf(c)===i,"foreign/repeated occurrence");return i;};
 const p=player.petPose,stable=p?.seatKind==="sofa"&&["petting","seated"].includes(p.kind)&&player.catLayer&&!player.menuOpen&&!player.deskPose&&!player.sipPose;
 const seatX=p?.seatKind==="sofa"?p.seatPoint?.[0]??null:null;
 const side=Number.isFinite(seatX)?(seatX<455?"left":"right"):null;
 const catBody=cat.filter(c=>c.key==="cat"),body=cat.filter(c=>c.key==="playerCompact"),arm=cat.filter(c=>c.kind==="projected-authored-gesture"&&c.gesture==="cat"&&c.part==="arm"),glove=cat.filter(c=>c.kind==="projected-authored-gesture"&&c.gesture==="cat"&&c.part==="glove-heart");
 const contact=cat.filter(c=>c.kind==="shape"),known=[...contact,...body,...arm,...catBody,...glove];
 need(catBody.length===1&&known.length===cat.length&&new Set(known).size===known.length&&body.length<=1&&arm.length<=1&&glove.length<=1&&arm.length===glove.length&&cat.every(c=>ord(c)<ord(dream)),"unexpected original cat occurrence");
 const table=room.slots["effect:coffee-table"]?.commands?.filter(c=>c.key==="coffee-table")??[];
 need(table.length<=1&&(!table.length||ord(table[0])>ord(dream)),"unexpected downstream coffee-table");
 const roles=F({contact:F(contact.map(ord)),cat:ord(catBody[0]),dream:ord(dream),table:table.length?ord(table[0]):null,avatar:body.length?ord(body[0]):null,arm:arm.length?ord(arm[0]):null,glove:glove.length?ord(glove[0]):null});
 const current=F([...contact,...catBody,dream,...table,...body,...arm,...glove].map(ord).sort((a,b)=>a-b));
 const base={revision:player.revision,backendGeneration:gen,t:player.t,reduced:player.reduced,nativeKind:p?.kind??null,nativeSide:p?.side??null,legacySide:side,seatX,roles,current,sourceOnly:true,normal53Unchanged:true,totalOrderQualified:false,legacyPixelsQualified:false};
 const hold=reason=>F({...base,status:"held",reason,legacyRequired:null});
 if(!table.length)return hold("downstream coffee-table variant is outside stable local sofa evidence");
 if(p?.kind==="landing"&&p.seatKind==="sofa")return hold("legacy DOM landing elevation uses rounded CSS-pixel duration and separate wall callback; native pressure cannot certify its threshold");
 if(p?.kind==="departing"&&p.seatKind==="sofa")return hold("legacy restores cat depth and clears pet hand before departure; native avatar depth/trajectory is not equivalent");
 if(!stable){
  if(!p&&!player.visiblePlayer&&!player.menuOpen)return F({...base,status:"local-normal",legacyRequired:F([...contact,...catBody,dream,...table].map(ord)),reason:"no visible scene avatar; local cat/dream/table only"});
  return hold("ordinary/masked avatar or other owner has no exact legacy contextual ordering witness");
 }
 need(body.length===1,"stable sofa rider occurrence");
 if(p.pet&&side!==p.side)return hold("legacy seat side cut at x=455 differs from native cat-box midpoint");
 if(p.kind==="petting")need(p.pet&&player.hand&&!!player.hand.reach===(arm.length===1),"stable original hand occurrence");
 else need(!p.pet&&!arm.length&&!glove.length,"nonpet sofa unexpected gesture");
 const nativeRight=p.side==="right",nativeSequence=nativeRight?[...contact,...body,...arm,...catBody,...glove]:[...contact,...catBody,...body,...arm,...glove];
 need(nativeSequence.length===cat.length&&nativeSequence.every((c,i)=>c===cat[i]),"current original typed sofa row order changed");
 const raised=p.kind==="petting"&&side==="right";
 const before=raised?[...contact,dream,...table,...body,...arm,...catBody,...glove]:[...contact,...catBody,dream,...table,...body,...arm,...glove];
 const desired=F(before.map(ord));
 need(desired.length===current.length&&new Set(desired).size===desired.length&&desired.every(i=>current.includes(i)),"non-permutation of exact source occurrences");
 return F({...base,status:"local-stable",raised,legacyRequired:desired,requiresReorder:desired.some((x,i)=>x!==current[i]),reason:"local legacy relation only; downstream global depth and actual DOM clock not qualified"});
}
// Private actual writer comparator only. The original native DOM gives
// the cursor its final scene z layer and promotes right-pet cat + detached
// glove afterwards. Move only the exact stable source occurrences; a
// transition, visible ordinary pointer, or unqualified seat side stays held.
// Preserve all other canonical commands and owner identities.
function legacyCatStableWriterOrder(stream,order){
 if(order?.status!=="local-stable")return stream;
 const r=order.roles,raised=order.raised;
 const indices=[r.avatar,r.arm,...(raised?[r.cat]:[]),r.glove].filter(i=>i!==null);
 require(indices.length>=1&&new Set(indices).size===indices.length&&indices.every(i=>Number.isSafeInteger(i)&&i>=0&&i<stream.length),"HOLD exact stable legacy cat indices");
 const moved=indices.map(i=>stream[i]);
 require(moved[0]?.key==="playerCompact"&&stream.filter(c=>c.key==="playerCompact").length===1&&stream.every(c=>c.kind!=="avatar-depth"),"HOLD another avatar lane in stable legacy cat frame");
 const rest=stream.filter((_,i)=>!indices.includes(i)),ordered=freeze([...rest,...moved]);
 require(ordered.length===stream.length&&new Set(ordered).size===new Set(stream).size&&stream.every(c=>ordered.includes(c)),"HOLD non-permutation of stable legacy occurrences");
 const actual=order.legacyRequired.map(i=>ordered.indexOf(stream[i]));
 require(actual.every((i,k)=>i>=0&&(!k||actual[k-1]<i)),"HOLD required stable legacy order");
 return ordered;
}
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
  profile=false,onError=()=>{},debugTrace=false,debugInputQueue=false,maxQueuedInputs=256,independentMonitorClick=false,persistentScreenRaster=false,typedLoungeGestures=false,viewAuthority=null,privateActorFrameSourceOnly=false,privateCatDreamSourceOnly=false,privateCatDreamWriterSourceOnly=false,privateCatLegacyOrderSourceOnly=false,privateCatLegacyOrderActualOnly=false,privateCatLegacyOrderWriterOnly=false}=options;
 const fixture=rawFixture?freeze({...rawFixture,inputKeys:freeze([...rawFixture.inputKeys]),slotKeys:freeze([...rawFixture.slotKeys]),effects:freeze([...(rawFixture.effects??[])]),hooks:freeze([...(rawFixture.hooks??[])]),routes:freeze([...(rawFixture.routes??[])])}):null;
 const copyDecl=table=>freeze(Object.fromEntries(Object.entries(table).map(([id,b])=>[id,freeze({...b,requires:freeze([...b.requires]),assetKeys:freeze([...b.assetKeys])})])));
 const effectDecl=copyDecl(rawEffects),hookDecl=copyDecl(rawHooks),factories=freeze(Object.fromEntries(Object.entries(rawOwners).map(([id,b])=>[id,freeze({create:b.create})]))),routes=freeze(Object.fromEntries(Object.entries(rawRoutes).map(([id,b])=>[id,freeze({...b,assetKeys:freeze([...b.assetKeys])})])));
 require(doc&&typeof registryFactory==="function"&&typeof backendFactory==="function"&&typeof readView==="function"&&typeof projectPointer==="function","Missing native runtime adapter");
 require(fixture||typeof isInputBlocked==="function"||typeof uiFactory==="function","Full native runtime requires original UI input gate");
 require(Number.isSafeInteger(maxQueuedInputs)&&maxQueuedInputs>=4,"Invalid input queue capacity");
 require(!debugInputQueue||fixture&&debugTrace===true,"Input queue witness is scoped diagnostic only");
 if(viewAuthority)require(["measureDesiredView","viewKey","applyBacking","createGeneration","guardFullDraw"].every(k=>typeof viewAuthority[k]==="function"),"Incomplete optional committed view authority");
 require(!privateActorFrameSourceOnly||fixture&&typedLoungeGestures&&viewAuthority,"Explicit private combined source frame fixture required");
 require(!privateCatDreamWriterSourceOnly||privateCatDreamSourceOnly,"Explicit original cat source writer fixture required");
 require(!privateCatLegacyOrderSourceOnly||privateCatDreamSourceOnly&&!privateCatDreamWriterSourceOnly,"Legacy cat order diagnostic requires canonical source-only marker stripped from primary53");
  require(!privateCatLegacyOrderActualOnly||privateCatDreamSourceOnly&&privateCatDreamWriterSourceOnly&&!privateCatLegacyOrderSourceOnly&&debugTrace,"Legacy actual writer witness requires explicit private full54 diagnostic");
  require(!privateCatLegacyOrderWriterOnly||privateCatLegacyOrderActualOnly,"Legacy stable writer cannot be independently enabled");
 require(assembly.capabilities.includes(CAT_DREAM_CONTROLLER_CAP)===privateCatDreamSourceOnly&&(!privateCatDreamSourceOnly||privateActorFrameSourceOnly&&rawFixture?.compile===compileScopedNativeScene&&rawFixture.slotKeys.length===54&&rawFixture.slotKeys.includes("effect:cat-dreams")),"Exact canonical54 source-only diagnostic scope");
 const hidden=()=>doc.hidden;let profiler=null;
 const effects=registrations(effectDecl),hooks=registrations(hookDecl);
 let targetsParked=false,status="new",started=false,disposed=false,booting=false,bootEpoch=0,registry=null,assets=null,backend=null,compiled=null,map=null,roomInstances={},frame=null,slotOwners=new Map(),backendGeneration=0,recoveryCount=0,texturePin=null;
 let canonicalSourcePort=null,canonicalEpoch=0,monitorCandidate=null,independentMonitorActions=0;
 let revision=0,queue=[],candidate=null,failure=null,bootCount=0,updateCount=0,submitted=0,hitActions=0,rejectedInput=0,viewDirty=false,queuedGesture=false;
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
 const clock=()=>freeze({revision,t:revision*stepMs/1000,wallMs:wallNow(),reduced:!!reduced(),visible:true});
 function gate(){require(!disposed&&!hidden(),"Native world hidden or disposed");}
 function context(c,view){return freeze({clock:c,view,frame,worldMap:map,...(ui?{ui:freeze({state:plainFrozen(ui.state()),hitMailbox:ui.hitMailbox,activateMailbox:ui.activateMailbox})}:{})});}
 function blocked(ctx){return !!ui?.blocked()||!!isInputBlocked?.(frame,ctx);}
 function clearGesture(){candidate=monitorCandidate=null;queue=[];queuedGesture=false;}
  function uiChanged(){
  if(privateActorFrameSourceOnly)canonicalEpoch++;
  if(explicitBarrier&&viewInputLocked){clearGesture();if(uiTransition||viewDeferred){uiDirty=true;uiReconcilePending=true;return;}fail(Error("UI ownership changed outside locked owner transition"));return;}
  if(viewAuthority&&viewBlocked&&!viewCommitInProgress){fail(Error("UI ownership changed during suspended view transaction"));return;}clearGesture();uiDirty=true;scheduler.wake();
 }
 function capture(c,view){
  const ctx=context(c,view),rooms=Object.create(null);
  for(const [id,room] of Object.entries(roomInstances)){
   gate();const snap=room.snapshot(ctx);require(snap&&snap.slots&&typeof snap.slots==="object","Missing room snapshot slots "+id);
   const owned=slotOwners.get(id)??[];require(sameSet(Object.keys(snap.slots),owned),"Missing/unexpected room painter slot "+id);
   for(const key of owned){const row=snap.slots[key];require(row&&Array.isArray(row.commands)&&(row.commands.length||typeof row.inactive==="string"&&row.inactive),"Unexplained room painter omission "+key);}
   rooms[id]=plainFrozen(snap);
  }
  frame=freeze({revision:c.revision,t:c.t,wallMs:c.wallMs,reduced:c.reduced,rooms:freeze(rooms)});if(viewAuthority)capturedView=view;uiDirty=false;
 }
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
 function revokeIngress(){if(!explicitBarrier)return;pendingHostGuard=acceptedHostRaw=null;ingressBoundary=null;ingressViewKey=null;ingressReceipts=new WeakMap();ingressEvents=new WeakSet();}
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
 const privateHostRuntime=explicitBarrier?freeze({worldViewAdmissible,ownerEventAdmissible,eventClock:now,acceptGuard:acceptHostGuard,confirmGuard:confirmHostGuard,acceptedMotion:e=>e===acceptedHostRaw,onHostHold:reason=>holdViewRenderer(Error("Original UI host held: "+reason))}):null;
 const ingressSceneTypes=["pointermove","pointerdown","pointerup","pointercancel","pointerleave","click"];
 const inputIngress=explicitBarrier?freeze({
  receive(event,source){
   try{
    if(!ingressCurrent()||!event||event.isTrusted!==true||ingressEvents.has(event)||source!=="scene"&&source!=="mailbox"||(source==="scene"?!ingressSceneTypes.includes(event.type):event.type!=="click")){ingressRejected++;return null;}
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
 function resumeView(){if(!viewAuthority||!viewBlocked)return;gate();require(viewCommittedDirect&&!initialPendingView,"View resume without accepted full presentation");resumeUiView();viewBlocked=false;viewInputLocked=false;viewDeferred=false;viewCommittedDirect=false;if(status==="first-frame"){status="ready";readyResolve(api);}scheduler.resumeAfterExternalDraw();}
 function requestDesiredView(){
  if(privateActorFrameSourceOnly)canonicalEpoch++;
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
  gate();if(viewAuthority&&!ensureView())return;revision++;const c=clock(),view=currentView(),events=queue;queue=[];viewDirty=false;
  if(debugInputQueue&&events.length){const drained=[];for(const e of events){gate();const before=hitActions,monitorBefore=independentMonitorActions;processInput(e,c,view);drained.push(freeze({...inputWitness(e),hitActionsBefore:before,hitActionsAfter:hitActions,...(independentMonitorClick?{monitorActionsBefore:monitorBefore,monitorActionsAfter:independentMonitorActions}:{})}));}lastDrained=freeze(drained);lastDrainedRevision=revision;}
  else for(const e of events){gate();processInput(e,c,view);}
  const ctx=context(c,view);
  for(const room of Object.values(roomInstances)){gate();room.advance(ctx);}
  updateCount++;capture(c,view);
 }
 function submitCaptured(view,{pendingView=false}={}){
  if(privateActorFrameSourceOnly)canonicalEpoch++;
  const out=compiled.compose(frame,view,{commands,trace:debugTrace?trace:null});
  require(out&&Array.isArray(out.commands)&&out.commands.length<=assembly.maxCommands,"Invalid native compositor output");
  gate();
  if(privateActorFrameSourceOnly){
   const currentFrame=frame,currentBackend=backend,port=canonicalSourcePort,gen=backendGeneration,epoch=canonicalEpoch;
   const roomId=effectDecl["desk-monitors"].owner,room=roomInstances[roomId],monitor=frame.rooms[roomId].slots[MONITOR_SLOT];
   require(currentOriginalMonitorRow(room,monitor,frame.revision),"Stale original monitor producer row");
   const fullStream=plainFrozen(out.commands.slice()),geometry=freeze({width:view.width,height:view.height,projection:view.projection});
   let catLease=null,catCurrent=()=>true,stream=fullStream;
   if(privateCatDreamSourceOnly){
    const owner=roomInstances[pointerOwner],player=frame.rooms[pointerOwner],w=owner?.catDreamWitness,dream=player.slots["effect:cat-dreams"]?.commands?.[0],cat=player.slots["effect:cat"]?.commands,at=fullStream.indexOf(dream);
    require(isCatDreamControllerWitness(w)&&ownsNativeCatDreamRoom(owner,player)&&w.ownsDescriptor(dream)&&dream.revision===frame.revision&&dream.state.t===frame.t&&dream.state.still===frame.reduced&&fullStream.filter(c=>c.kind==="native-cat-dream-source").length===1&&at>=cat.length&&cat.every((c,i)=>fullStream[at-cat.length+i]===c),"Exact current canonical sofa cat then dream occurrence");
    const legacyOrder=privateCatLegacyOrderSourceOnly||privateCatLegacyOrderActualOnly?legacyCatOrderDiagnostic(player,fullStream,cat,dream,gen):null;
    if(privateCatLegacyOrderWriterOnly)stream=legacyCatStableWriterOrder(fullStream,legacyOrder);
    const witness=legacyOrder&&privateCatLegacyOrderActualOnly?freeze({...legacyOrder,actualPrivateWriter:true,stableReordered:stream!==fullStream,actualRoles:freeze(Object.fromEntries(Object.entries(legacyOrder.roles).map(([k,v])=>[k,Array.isArray(v)?freeze(v.map(i=>stream.indexOf(fullStream[i]))):v===null?null:stream.indexOf(fullStream[v])]))),actualLocal:freeze(legacyOrder.current.map(i=>stream.indexOf(fullStream[i])).sort((a,b)=>a-b)),actualLegacyRequired:legacyOrder.legacyRequired?freeze(legacyOrder.legacyRequired.map(i=>stream.indexOf(fullStream[i]))):null}):legacyOrder;
    catLease=freeze({descriptor:dream,geometry,revision:frame.revision,backendGeneration:gen,ordinal:stream.indexOf(dream),writerSourceOnly:privateCatDreamWriterSourceOnly,...(witness?{legacyOrder:witness}:{})});
    catCurrent=()=>ownsNativeCatDreamRoom(owner,player)&&w.ownsDescriptor(dream);
    if(!privateCatDreamWriterSourceOnly){stream=freeze(fullStream.filter(c=>c!==dream));require(stream.length===fullStream.length-1&&stream.every(c=>c.kind!=="native-cat-dream-source"),"Diagnostic dream cannot enter packed53");}
   }
   const groups=freeze(stream.filter(c=>c.kind==="native-target-group"));
   require(groups.length===monitor.commands.length&&groups.every((c,i)=>c===monitor.commands[i])&&new Set(groups).size===groups.length,"Canonical monitor occurrence/order mismatch");
   const crt=stream.filter(c=>c.kind==="projected-authored-target"),typed=freeze(stream.filter(c=>c.kind==="projected-authored-gesture"));
   const media=roomInstances["lounge-media"].screenSource,gestures=roomInstances[pointerOwner].typedGestureProvider;
   require(crt.length===1&&media.owns(crt[0])&&typed.every(c=>gestures.owns(c)&&c.revision===frame.revision),"Canonical actor source ownership mismatch");
   const receipt=freeze({}),publicRow=freeze({revision:frame.revision,backendGeneration:gen,key:viewAuthority.viewKey(view),geometry,commands:stream,monitor:groups,crt:crt[0],typed,...(catLease?{catLease}:{})});
   const live=()=>equalView(desiredView(),view)&&!hidden()&&!disposed&&backend===currentBackend&&backendGeneration===gen&&canonicalSourcePort===port&&canonicalEpoch===epoch&&frame===currentFrame&&!uiDirty&&equalView(capturedView,view)&&currentOriginalMonitorRow(room,monitor,currentFrame.revision)&&media.owns(crt[0])&&typed.every(c=>gestures.owns(c))&&catCurrent();
   const record={port,commands:stream,view,publicRow,consumed:false,prepared:null,accepted:null,counted:false,live};canonicalSourceFrames.set(receipt,record);if(catLease)canonicalCatLeases.set(catLease,record);
   try{
    let result;
    try{result=backend.draw(stream,view.projection,view.rects,receipt);}
    finally{
     // Count the exact sealed backend commit before any fallible source,
     // desired-view, host or profiler callback. A failed later publication
     // must not erase an already accepted backend submission.
     const seal=record.accepted;
     if(seal&&record.consumed&&seal===record.prepared&&seal.row===publicRow&&seal.backendGeneration===gen&&seal.revision===currentFrame.revision&&!record.counted){record.counted=true;submitted++;}
    }
    require(result===true&&record.counted,"Canonical native GPU submission rejected");
    require(live(),"Post-accepted canonical host authority expired");
   }finally{canonicalSourceFrames.delete(receipt);if(catLease)canonicalCatLeases.delete(catLease);}
  }else require(backend.draw(out.commands,view.projection,view.rects)===true,"Native GPU submission rejected");
  if(viewAuthority&&(pendingView||status==="first-frame"))require(viewAuthority.guardFullDraw(backend,view)===true,"New authoritative full GPU draw guard failed");
  if(!privateActorFrameSourceOnly)submitted++;ui?.afterSubmit(frame,{currentPointer:!pendingView&&!viewUiSuspended&&queue.length===0&&!uiDirty});if(viewAuthority&&(pendingView||status==="first-frame"))require(!uiDirty&&backend&&["ready","first-frame"].includes(status),"UI changed authoritative frame during guarded presentation");profiler?.submitted();
  if(ui?.privateGuardedHost===true&&(pendingView||status==="first-frame")){const epoch=ui.hostEpoch();require(Number.isSafeInteger(epoch)&&epoch>=0&&viewUiSuspended&&!pendingHostGuard,"Invalid original host guard epoch");pendingHostGuard={token:freeze({}),generation:backendGeneration,revision,key:viewAuthority.viewKey(view),epoch,consumed:false,confirmed:false};}
  return true;
 }
 function completeAuthoritativeView(view){require(viewAuthority&&equalView(view,capturedView),"Accepted frame does not match captured view");committedView=view;initialPendingView=null;if(ui?.privateGuardedHost!==true)acceptIngressView(view);invalidateReadyTicket();}
 function finishFirstFrame(view){if(status!=="first-frame")return;if(viewAuthority){require(initialPendingView,"Missing first view authority");completeAuthoritativeView(view);resumeUiView();viewInputLocked=false;viewDeferred=false;}status="ready";readyResolve(api);
 }
 function draw(){
  gate();require(frame,"Missing immutable frame");
  // Modal actions arrive synchronously from original DOM; don't submit a stale
  // frame after an owner transition, wait for the next fixed-state capture.
  if(uiDirty||viewAuthority&&!ensureView())return false;
  const v=currentView();const ok=submitCaptured(v);if(ok)finishFirstFrame(v);return ok;
 }
 function canAdvance(){try{return (status==="ready"||status==="first-frame")&&!hidden()&&(!viewAuthority||ensureView())&&(queue.length>0||viewDirty||uiDirty||Object.values(roomInstances).some(r=>r.wantsFrame(frame)));}catch(e){fail(e);return false;}}
 const scheduler=createNativeFrameScheduler({hidden,request,cancel,advance,draw,canAdvance,service:ms=>{if(["ready","first-frame"].includes(status)&&(!viewAuthority||!viewUiSuspended&&(explicitBarrier&&viewDeferred||ensureView())))ui?.flush(ms);},hasWork:()=>["ready","first-frame"].includes(status)&&(!viewAuthority||!viewBlocked&&!viewUiSuspended&&(!viewInputLocked||explicitBarrier&&viewDeferred))&&!!ui?.needsFrame(),now,stepMs,maxDelta,profile:profile?sample=>profiler?.record(sample):null,onError:fail});
 function releaseAssets(){canonicalSourcePort=null;retireViewGeneration();targetsParked=false;backendGeneration++;try{registry?.dispose?.();}catch(e){if(explicitBarrier)viewRetirementError=String(e);}registry=null;assets=null;backend=null;}
 function clearRuntime(){
  candidate=monitorCandidate=null;queue=[];queuedGesture=false;viewDirty=false;uiDirty=false;scheduler.park();
  try{ui?.dispose();}catch{}ui=null;lastView=null;committedView=null;initialPendingView=null;capturedView=null;mediaViewInvalidated=false;revokeIngress();invalidateReadyTicket();viewInputLocked=false;viewDeferred=false;uiReconcilePending=false;viewBlocked=false;viewUiSuspended=false;viewCommittedDirect=false;
  for(const room of Object.values(roomInstances)){try{room?.dispose?.();}catch{}}
  releaseAssets();compiled=null;frame=null;map=null;roomInstances={};slotOwners=new Map();
 }
 function parkMediaView(){if(privateCatDreamSourceOnly)roomInstances[pointerOwner]?.parkCatDreamWitness?.();if(persistentScreenRaster){roomInstances["lounge-media"]?.park();if(viewAuthority)mediaViewInvalidated=true;}}
 function captureViewRevision(view){revision++;const c=clock(),ctx=context(c,view);for(const room of Object.values(roomInstances)){gate();room.advance(ctx);}updateCount++;capture(c,view);if(mediaViewInvalidated){mediaViewInvalidated=false;mediaViewRecaptures++;}}
 function holdViewRenderer(error){
  if(disposed||status==="renderer-held")return;
  failure=String(error?.message??error);status="renderer-held";bootEpoch++;revokeIngress();invalidateReadyTicket();clearGesture();scheduler.block();
  try{suspendView(null,{force:true});}catch(e){failure+="; UI suspend failed: "+String(e);}
  if(explicitBarrier&&ui)try{require(lockedUiCall(()=>ui.holdView(uiContext()))===true,"Explicit UI hold rejected");viewUiSuspended=true;viewInputLocked=true;}catch(e){failure+="; owner hold failed: "+String(e);}
  viewBlocked=true;viewCommittedDirect=false;initialPendingView=null;try{parkMediaView();}catch(e){failure+="; media park failed: "+String(e);}releaseAssets();readyReject(error);onError(error);
 }
 function fail(error){
  if(disposed||status==="renderer-held")return;if(viewAuthority&&ui&&(explicitBarrier||viewBlocked||viewInputLocked||status==="first-frame"||status==="recovering"||status==="context-lost")){holdViewRenderer(error);return;}failure=String(error?.message??error);status="failed";clearRuntime();readyReject(error);onError(error);
 }
 function assetRequest(){
  if(privateCatDreamSourceOnly){
   // The only actual packed renderer and verified asset inventory remains
   // the established 53-slot source. Cat is a diagnostic compiler witness.
   const ordinary=Object.fromEntries(Object.entries(effects).filter(([k])=>k!=="cat-dreams")),ids=assembly.effects.filter(k=>k!=="cat-dreams"),caps=assembly.capabilities.filter(k=>k!==CAT_DREAM_CONTROLLER_CAP);
   return {fixture:{id:fixture.id,inputKeys:fixture.inputKeys,effects:ids,hooks:assembly.hooks},effects:ordinary,hooks,capabilities:caps};
  }return fixture?{fixture:{id:fixture.id,inputKeys:fixture.inputKeys,effects:assembly.effects,hooks:assembly.hooks},effects,hooks,capabilities:assembly.capabilities}:{effects,hooks,capabilities:assembly.capabilities};}
 function openBackend(){
  const media=persistentScreenRaster?roomInstances["lounge-media"]:null;
  if(persistentScreenRaster)require(media?.screenSource&&typeof media.refresh==="function"&&typeof media.park==="function","Missing original screen source binding");
  const typed=typedLoungeGestures?roomInstances[pointerOwner]?.typedGestureProvider:null;if(typedLoungeGestures)require(typed?.owns&&typed.plan,"Missing typed original gesture provider");
  const backendMap=explicitBarrier?assets.json("worldMap"):map;
  if(explicitBarrier)require(backendMap===map||JSON.stringify(backendMap)===JSON.stringify(map),"Verified recovery map differs from original authored scene");
  const token=++backendGeneration;
  if(privateActorFrameSourceOnly){canonicalSourcePort=freeze({});canonicalSourcePorts.add(canonicalSourcePort);}
  const factory=x=>backendFactory({...x,map:backendMap,assets,...(privateActorFrameSourceOnly?{canonicalActorSourcePort:canonicalSourcePort}:{}),...(privateCatDreamSourceOnly?{privateCatDreamSourceOnly:true,privateCatDreamWriterSourceOnly}:{}),...(viewAuthority?{initialView:initialPendingView??committedView}:{}),onLost:()=>contextLost(token),...(media?{persistentScreenSource:media.screenSource}:{}),...(typed?{typedGestureProvider:typed}:{})});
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
   const setup=freeze({map,assets,...(privateActorFrameSourceOnly?{privateActorFrameSourceOnly:true}:{}),...(persistentScreenRaster?{doc}:{}),slotKeys:freeze(Object.fromEntries([...slotOwners].map(([id,keys])=>[id,freeze([...keys])])) )});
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
    ui=uiFactory({map,assets,pointer:roomInstances[pointerOwner],context:uiContext,wake:()=>scheduler.wake(),stateChanged:uiChanged,handlePointer,...(inputIngress?{inputIngress,privateHostRuntime}:{}),...(profiler?{observeInput:(category,event)=>profiler.recordInput(category,event)}:{})});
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
  if(privateActorFrameSourceOnly)canonicalEpoch++;
  profiler?.visibility(hidden());if(disposed||!started)return;
  if(hidden()){
   revokeIngress();invalidateReadyTicket();clearGesture();if(explicitBarrier&&viewOwner&&!targetsParked&&["ready","first-frame"].includes(status)){targetsParked=true;try{parkMediaView();backend?.parkTargets?.();}catch(error){fail(error);return;}}if(viewAuthority&&viewOwner)try{viewOwner.park();}catch(error){fail(error);return;}scheduler.park();ui?.park();
   if(status==="booting"||status==="recovering"){bootEpoch++;registry?.dispose?.();}
   else if((status==="ready"||status==="first-frame")&&!targetsParked){
    // Delete only transient actor targets. Keep immutable source texture
    // pages, program state and detached simulation; ordinary return is warm.
    targetsParked=true;try{parkMediaView();backend?.parkTargets?.();}catch(error){fail(error);}
   }
   return;
  }
  targetsParked=false;
  if(status==="ready"||status==="first-frame"){if(viewAuthority)requestDesiredView();else try{refreshPersistentScreens();scheduler.dirty();}catch(error){fail(error);}return;}
  if(status==="waiting-visible"||status==="booting")void boot();else if(status==="waiting-recovery")void recover();
 }
 function start(){
  require(!disposed,"Native runtime disposed");
  if(started)return ready;started=true;if(profile)profiler=createNativeProfiler({now,initiallyHidden:hidden()});doc.addEventListener("visibilitychange",visibility);
  status="waiting-visible";if(!hidden())void boot();return ready;
 }
 function handlePointer(e,receipt){
  if(privateActorFrameSourceOnly)canonicalEpoch++;
  if(inputIngress&&!inputIngress.consume(e,receipt,"scene"))return false;
  if(status!=="ready"||hidden()||disposed||viewInputLocked||ui?.blocked())return false;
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
  const item=freeze({type,pointerId,clientX:e.clientX??0,clientY:e.clientY??0,pointerType:e.pointerType??"mouse",button:Number.isInteger(e.button)?e.button:null,buttons:Number.isInteger(e.buttons)?e.buttons:null,noRelatedTarget:e.relatedTarget===null,inputTime,receivedAt,...(debugInputQueue?{diagnosticSerial:++diagnosticSerial}:{}),...(ui?{timeStamp:Number.isFinite(e.timeStamp)?e.timeStamp:null}:{})});
  ui?.notePointer(item);
  if(type==="pointermove"&&!queuedGesture&&!candidate&&!monitorCandidate&&queue.at(-1)?.type==="pointermove"&&queue.at(-1).pointerId===pointerId)queue[queue.length-1]=item;
  else{if(queue.length>=maxQueuedInputs){candidate=monitorCandidate=null;queue=[];queuedGesture=false;rejectedInput++;return false;}queue.push(item);}
  if(type==="pointerdown")queuedGesture=true;else if(type==="click"||cancelLike)queuedGesture=false;
  if(ui?.privateGuardedHost===true&&type==="pointermove"){acceptedHostRaw=e;try{ui.noteCommittedRawPointer(e);}catch(error){fail(error);return false;}finally{acceptedHostRaw=null;}}
  scheduler.wake();return true;
 }
 function invalidateView(){if(viewAuthority)return requestDesiredView();if(status!=="ready"||hidden())return false;ui?.park();viewDirty=true;scheduler.wake();return true;}
 function dispose(){if(disposed)return;disposed=true;bootEpoch++;status="disposed";doc.removeEventListener("visibilitychange",visibility);clearRuntime();readyReject(Error("Native runtime disposed"));}
 const api=freeze({start,handlePointer,...(inputIngress?{inputIngress}:{}),observeInput:(category,event)=>profiler?.recordInput(category,event)??false,invalidateView,restoreContext,dispose,snapshot:()=>freeze({status,failure,mode:assembly.mode,fullWorld:assembly.fullWorld,releaseQualified:false,revision,updateCount,submitted,hitActions,...(independentMonitorClick?{independentMonitorActions}:{}),rejectedInput,bootCount,recoveryCount,queuedInput:queue.length,...(debugInputQueue?{inputQueueWitness:freeze({validatedSerial:diagnosticSerial,pending:freeze(queue.map(inputWitness)),lastDrained,lastDrainedRevision})}:{}),...(viewAuthority?{viewAuthority:freeze({committed:committedView,blocked:viewBlocked,inputLocked:viewInputLocked,deferred:viewDeferred,readinessEpoch,readinessAccepted,readinessRejected,ingressEpoch,ingressBoundary,ingressAccepted,ingressRejected,uiSuspended:viewUiSuspended,serial:viewSerial,rendererHeld:status==="renderer-held",mediaInvalidated:mediaViewInvalidated,mediaRecaptures:mediaViewRecaptures,generation:viewOwner?.snapshot()??null,retirementError:viewRetirementError})}:{}),scheduler:scheduler.snapshot(),profiler:profiler?.snapshot()??null,...(profiler||debugTrace?{assetRegistry:assets?.snapshot?.()??null}:{}),trace:debugTrace?trace.map(r=>({...r})):null})});
 return api;
}
