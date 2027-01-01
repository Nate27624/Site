import {extendHeldPuppyRoomAssembly} from "./native-held-puppy-room.js";
import {extendNativeOriginalAmbientAssembly} from "./native-original-ambient.js";
import {extendNativePondAssembly} from "./native-pond-assembly.js";
import {createMultiRegionAssembly} from "./native-multi-region.js";
import {createNativeUiRuntimePort} from "./native-ui-runtime-port.js";
import {createNativeEntryBootClock,mountNativeProfileExport} from "./native-entry-profile.js";
import {createNativeTabCohortProfile} from "./native-tab-cohort-profile.js";
import {runVisiblePreflight} from "./native-visible-preflight.js";
import {createNativeWorldRuntime} from "./native-world-runtime.js";
import {createNativeAssetRegistry} from "./native-asset-registry.js";
import {createLibraryShapeGpuProgram} from "./gpu-library-provider.js";
import {createOrderedGpuBackend} from "./gpu-packed-backend.js";
import {prepareDepthOcclusion} from "./depth-occlusion.js";
import {createPrivateResponsiveViewAuthority} from "./native-private-responsive-view-adapter.js";
import {MONITOR_TARGET} from "./native-monitor-provider.js";
const SOURCE="4912ce6da2e8f4c931facf7c3e6b469d33fa7a5e",SEAT_SOURCE="98c9ec90f6bf28e844e3f964dfa006e5f1da17c2",BUILD_COMMIT=__G6_BUILD_COMMIT__,BUILD_TREE=__G6_BUILD_TREE__,ENTRY_REVISION="private-normal-full54-packed-sky-regressions-seats-cursor-ui-tab-cohort-2027-01-01";
const MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630";
const SIDECAR="4aa0955c27a62cfa57c84e757817df393da9989c73270ac3c7003ac070d2dc7a",RAW="f93164eb5ae3aafa61bd492afa0527fb92bf7f4fe57f895de54d64567a203ac2";
const qp=new URLSearchParams(location.search),profileEnabled=qp.get("profile")==="1",entryBoot=profileEnabled?createNativeEntryBootClock(document):null;
if(!["localhost","127.0.0.1","[::1]"].includes(location.hostname)||qp.get("softwareCorrectness")!=="1")throw Error("Private loopback batch measurement only");
let observed=null,submittedPlayer=null,glCalls={arrays:0,instanced:0,bindTexture:0,attribPointer:0,activeTexture:0,reservedBinds:0},reservedViolations=0;const wrapped=new WeakMap();
let glRef=null,paused=false,freezeRequest=null,frozenArgs=null,referencePixels=null,freezeRevision=null,seq=0;const pendingFrames=new Map();
function armFrame(k,entry){entry.raf=requestAnimationFrame(ts=>{entry.raf=null;if(paused)return;pendingFrames.delete(k);entry.fn(ts);});}
function diagnosticRequest(fn){const k=++seq,entry={fn,raf:null};pendingFrames.set(k,entry);if(!paused)armFrame(k,entry);return k;}
function diagnosticCancel(k){const e=pendingFrames.get(k);if(e){if(e.raf!==null)cancelAnimationFrame(e.raf);pendingFrames.delete(k);}}
function resume(){paused=false;frozenArgs=null;referencePixels=null;freezeRevision=null;for(const [k,e] of pendingFrames)if(e.raf===null)armFrame(k,e);}
function instrument(gl){glRef=gl;if(wrapped.has(gl))return;const state={active:gl.getParameter(gl.ACTIVE_TEXTURE)-gl.TEXTURE0,reserved:[null,null]};wrapped.set(gl,state);
 for(const [method,k] of [["drawArrays","arrays"],["drawArraysInstanced","instanced"],["vertexAttribPointer","attribPointer"]]){const f=gl[method].bind(gl);gl[method]=(...args)=>{glCalls[k]++;return f(...args);};}
 const active=gl.activeTexture.bind(gl),bind=gl.bindTexture.bind(gl);
 gl.activeTexture=(u)=>{glCalls.activeTexture++;state.active=u-gl.TEXTURE0;return active(u);};
 gl.bindTexture=(target,texture)=>{glCalls.bindTexture++;if(state.active===2||state.active===3){glCalls.reservedBinds++;const v=state.active-2;if(state.reserved[v]&&state.reserved[v]!==texture)reservedViolations++;state.reserved[v]=texture;}return bind(target,texture);};
 canvas.addEventListener("webglcontextrestored",()=>{state.active=0;state.reserved=[null,null];},{capture:true});
}
function residentWitness(){const gl=glRef,s=wrapped.get(gl),active=gl.getParameter(gl.ACTIVE_TEXTURE),saved=s.active,bindings=[];for(const unit of [2,3]){gl.activeTexture(gl.TEXTURE0+unit);bindings.push(gl.getParameter(gl.TEXTURE_BINDING_2D)===s.reserved[unit-2]&&!!s.reserved[unit-2]);}gl.activeTexture(active);return {bindings,active:active-gl.TEXTURE0,tracked:saved,violations:reservedViolations,maxUnits:gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)};}
function pixels(){const gl=glRef,b=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,b);need(gl.getError()===gl.NO_ERROR,"Exact actual GL readback");return b;}
function comparePixels(a,b){need(a.length===b.length,"Raw shape mismatch");let peak=0,changed=0,alpha=0;for(let i=0;i<a.length;i+=4){let d=0;for(let j=0;j<4;j++){let q=Math.abs(a[i+j]-b[i+j]);d=Math.max(d,q);if(j===3)alpha=Math.max(alpha,q);}if(d)changed++;peak=Math.max(peak,d);}return {peak,changed,alpha,pixels:a.length/4};}
async function rawHash(b){return sha(b);}
function replayDual(flag){
 need(paused&&frozenArgs&&!document.hidden&&runtime.snapshot().revision===freezeRevision,"One frozen genuine submitted revision required");
 backend.setPrivateDualAtlasPagesForDiagnostic(flag);const before={...glCalls},b0=backend.snapshot(),started=performance.now();const ok=backend.draw(...frozenArgs);const cpuMs=performance.now()-started;need(ok,"Exact immutable source replay");const delta=Object.fromEntries(Object.keys(before).map(k=>[k,glCalls[k]-before[k]])),b1=backend.snapshot(),raw=pixels();
 if(!flag)referencePixels=raw;
 const parity=flag?comparePixels(referencePixels,raw):null;
 return rawHash(raw).then(hash=>({hash,parity,delta,cpuMs,revision:freezeRevision,sourceFrames:[b0.frames,b1.frames],sourceUploads:[b0.uploads,b1.uploads],actorTransfers:[b0.sharedActorTransaction?.acceptedBytes,b1.sharedActorTransaction?.acceptedBytes],portalUploads:[b0.privatePortalOpening?.uploads,b1.privatePortalOpening?.uploads],geometryBytes:b1.geometryBytes-b0.geometryBytes,backendDraws:b1.calls-b0.calls,expectedMerge:b1.pageRunProbe.pageSwitches-b0.pageRunProbe.pageSwitches,oldSpriteRuns:b1.pageRunProbe.spriteRuns-b0.pageRunProbe.spriteRuns}));
}

function observe(id,s){if(id==="player-room"){const p=s.state;observed={revision:p.revision,player:p.player,visiblePlayer:p.visiblePlayer,ordinary:p.ordinary,riders:p.riders,depthActive:p.depthActive,depthIds:p.depthIds,petPose:p.petPose,deskPose:p.deskPose,sipPose:p.sipPose,wii:p.wii};}}

const canvas=document.querySelector("canvas"),status=document.querySelector("#status"),scopeText=document.querySelector("#scope"),lifetime=new AbortController();
let runtime,backend,hostPort,witness,referenceBytes,rawSkyRetired,disposeProfileExport,stopped=false,tabCohort=null;
const need=(ok,m)=>{if(!ok)throw Error(m);};
function measure(){const q=window.visualViewport;return {w:innerWidth,h:innerHeight,dpr:devicePixelRatio,visual:q?[q.width,q.height,q.scale,q.offsetLeft,q.offsetTop]:[innerWidth,innerHeight,1,0,0]};}
const authority=createPrivateResponsiveViewAuthority({measure,applyBacking(v){if(canvas.width!==v.width)canvas.width=v.width;if(canvas.height!==v.height)canvas.height=v.height;return canvas.width===v.width&&canvas.height===v.height;}});
const currentView=()=>runtime.snapshot().viewAuthority.committed;
const recheck=()=>{if(runtime&&!stopped)runtime.invalidateView();};
window.addEventListener("resize",recheck,{capture:true});window.addEventListener("orientationchange",recheck,{capture:true});window.visualViewport?.addEventListener("resize",recheck,{capture:true});window.visualViewport?.addEventListener("scroll",recheck,{capture:true});
matchMedia("(resolution: "+devicePixelRatio+"dppx)").addEventListener("change",recheck,{capture:true});
canvas.addEventListener("webglcontextlost",e=>e.preventDefault(),{capture:true});canvas.addEventListener("webglcontextrestored",e=>runtime?.restoreContext(e));
window.addEventListener("pagehide",()=>{stopped=true;lifetime.abort();tabCohort?.dispose();runtime?.dispose();entryBoot?.dispose();disposeProfileExport?.();},{once:true});
const stageRoot=new URL("../",location.href),manifestURL=new URL("frozen-art-manifest.json",stageRoot);
const by=p=>new URL(p,stageRoot),sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
async function verified(url,hash,signal){const r=await fetch(url,{cache:"force-cache",credentials:"same-origin",redirect:"error",signal});if(!r.ok)throw Error("Asset "+r.status+" "+url);const b=await r.arrayBuffer();if(await sha(b)!==hash)throw Error("Unpinned "+url);return b;}
function identity(){
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:false});
 let why=null,renderer=null,vendor=null;
 if(!gl||gl.isContextLost())why="no live WebGL2 context";
 else{const ext=gl.getExtension("WEBGL_debug_renderer_info");if(!ext)why="GPU identity unavailable";else{
  renderer=String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));vendor=String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));const s=renderer+" "+vendor;
  if(!/swiftshader/i.test(s))why="not exact private software renderer: "+renderer;
 }}
 if(!why){const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision;if(gl.getParameter(gl.MAX_VERTEX_ATTRIBS)<13||gl.getParameter(gl.MAX_VARYING_VECTORS)<12||gl.getParameter(gl.MAX_TEXTURE_SIZE)<3695||!Number.isFinite(precision)||precision<23||!gl.getContextAttributes()?.stencil)why="exact ordered packed sky hardware capability unavailable";}
 if(why)throw Error("HOLD: "+why);
 witness={physicalCandidate:false,correctnessOnly:true,renderer,vendor,reason:why};instrument(gl);return {ok:true,gl,renderer};
}
function terminal(e){if(stopped)return;stopped=true;lifetime.abort();tabCohort?.dispose();runtime?.dispose();entryBoot?.dispose();disposeProfileExport?.();document.documentElement.classList.remove("realm-mouse");window.__NATIVE_READY=false;window.__NATIVE_ERROR=String(e);status.textContent=String(e);}
function onError(e){status.textContent=String(e);window.__NATIVE_ERROR=String(e);if(runtime?.snapshot().status==="failed")terminal(e);}
async function main(){
 const {map,manifest,b}=await runVisiblePreflight(document,async({signal,gate})=>{
  gate();identity();gate();
  const map=JSON.parse(new TextDecoder().decode(await verified(by("test/world.json"),MAP,signal)));gate();
  const b=await verified(manifestURL,MANIFEST,signal);gate();return {map,manifest:JSON.parse(new TextDecoder().decode(b)),b};
 },{signal:lifetime.signal});
 if(profileEnabled)try{tabCohort=createNativeTabCohortProfile({doc:document,win:window,buildKey:SOURCE+'-'+BUILD_COMMIT+'-'+ENTRY_REVISION+'-'+MANIFEST,read:()=>runtime?.tabDiagnosticSnapshot?.()??null});}catch{/* Optional profile collection does not stop boot. */}
 referenceBytes=new Uint8Array(b);const rows=new Map(manifest.files.map(r=>[r.destination,r]));
 const base=extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{observe,includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:true,includeLabPuppy:true,continuousCustomPointer:true,includePlayerExhaust:true,includeOriginalSeatActions:true}),map),map);
 const assembly=extendHeldPuppyRoomAssembly(base,map);
 need(assembly.fixture.slotKeys.length===54&&assembly.fixture.excludedSlotKeys.length===6,"HOLD exact selected scope drift");
 scopeText.textContent="54 selected, original plain beanbag and greenhouse seating, scoped portal opening and authored fast exhaust; held "+assembly.fixture.excludedSlotKeys.join(", ")+"; static compact qualification outside monitor/CRT supports only; no full-world or physical FPS qualification.";
 runtime=createNativeWorldRuntime({...assembly,viewAuthority:authority,privatePortalOpening:true,request:diagnosticRequest,cancel:diagnosticCancel,
  registryFactory:o=>createNativeAssetRegistry({...o,stageRoot:stageRoot.href,manifestURL:manifestURL.href,mailboxRoot:new URL("test/mail-glyphs/",stageRoot).href,privateProjectionBorrow:true,privatePackedSkyRuntime:true,privatePuppyRuntime:true,measureBoot:profileEnabled}),
  backendFactory({images,sizes,map,assets,hidden,onLost,deferTextureUploads=false,verifiedProjectionBorrow,retainTexture,persistentScreenSource,typedGestureProvider,initialView,privatePackedSkyRuntime=false,puppyRasterProvider=null,privatePortalOpeningPort=null}){
   need(privatePackedSkyRuntime&&Object.keys(images).length===54&&assets.rawSkySnapshot().rawBytes===4064256&&!deferTextureUploads&&persistentScreenSource?.owns&&typedGestureProvider?.owns,"HOLD exact eager typed source");
   const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>identity(),hidden,onLost,retainTexture,persistentScreenSource,typedGestureProvider,puppyRasterProvider,privatePortalOpeningPort,privatePageRunProbe:true,privateDualAtlasPages:true,privateDualBatchDiagnostic:true,maxCommands:assembly.maxCommands,maxPixels:20_000_000,denseImmutableAtlas:true,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,boundedLibraryStencilMarks:true,batchedNativeStrokes:true,analyticSingleSpriteClips:true,shapeFactory:(gl,n)=>createLibraryShapeGpuProgram(gl,n,{allowExhaust:true}),maxMeshVertices:2048,enableStencilScopes:true,enableNativeSpriteShadows:true,nativeTargets:{[MONITOR_TARGET]:{width:514,height:191,stencil:false,raster:true}},depthData:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes")),privatePackedSkySource:{token:verifiedProjectionBorrow},privateResponsiveProjection:{token:verifiedProjectionBorrow,map,measurement:initialView.authority,manifestBytes:referenceBytes,fetchBytes:async p=>{
    const row=rows.get(p);need(row,"Foreign projected source request");return verified(by(p),row.sha256,lifetime.signal);
   }}});
   backend=gpu;if(!gpu.ok)return gpu;
   const a=gpu.snapshot();rawSkyRetired=assets.rawSkySnapshot();
   if(a.pages!==2||a.allocatedPixels!==17777160||a.uploads!==55||a.privateBootProjection.acceptedRawBytes!==4064256||rawSkyRetired.rawBytes!==0||!rawSkyRetired.consumed||!a.strokeBatch?.enabled||a.strokeBatch.bufferBytes!==13312||!a.analyticSingleSpriteClip.enabled||!a.persistentScreens||!a.typedGestures||!a.sharedActorTransaction||!a.nativePuppy||!a.privatePortalOpening||a.projectedTargets!==undefined||!gpu.capabilities.includes("native-private-packed-sky-source")||!assembly.capabilities.every(c=>gpu.capabilities.includes(c))){gpu.dispose();throw Error("HOLD exact dense packed sky atlas/capability inventory drift");}
   const draw=gpu.draw;return {...gpu,draw(...args){const ok=draw(...args);if(ok){submittedPlayer=observed;if(freezeRequest){const r=freezeRequest;freezeRequest=null;paused=true;frozenArgs=args;freezeRevision=runtime.snapshot().revision;r.resolve(freezeRevision);}}return ok;}};
  },readView:()=>{throw Error("Legacy mutable view invoked");},projectPointer:(e,v)=>({point:[(e.clientX-v.left)/v.unit,(e.clientY-v.top)/v.unit],unit:v.unit}),
  reduced:()=>matchMedia("(prefers-reduced-motion: reduce)").matches,uiFactory:opts=>{hostPort=createNativeUiRuntimePort({...opts,privateMountedHost:true,continuousPointerPresentation:true,resolveAsset:n=>new URL("assets/"+n,stageRoot).href});return hostPort;},profile:profileEnabled,eventProfile:profileEnabled,...(tabCohort?{tabProfile:tabCohort.transition}:{}),onError
 });
 for(const type of ["pointermove","pointerdown","pointerup","pointercancel","pointerleave","click"])canvas.addEventListener(type,e=>{if(type==="pointerleave"&&e.relatedTarget&&document.querySelector("#world-ui-stage")?.contains(e.relatedTarget))return;runtime.handlePointer(e,runtime.inputIngress.receive(e,"scene"));});
 await runtime.start();const first=runtime.snapshot(),host=hostPort.privateHostSnapshot();
 need(first.status==="ready"&&!first.viewAuthority.blocked&&!first.viewAuthority.inputLocked&&host.phase==="open"&&host.finalFloor===first.viewAuthority.ingressBoundary&&host.publications===first.viewAuthority.ingressEpoch,"HOLD original final guarded owner publication");
 status.textContent="Internal native packed sky/response candidate — 54 selected, 6 held. Opening only; full portal passage held. Not a full-world or physical-qualified release.";
 if(profileEnabled){
  entryBoot.submitted(first.profiler.firstSubmissionAtMs);
  const readProfile=()=>{
   const r=runtime.snapshot(),b=backend.snapshot(),v=currentView();
   return {schema:"realm-native-profile-v3",scope:"Scoped native normal route; monotonic CPU phases and successful CPU submission proxies, no GPU elapsed time, display presentation or physical FPS",
    sourceSeal:{rendererCommit:SOURCE,seatSourceCommit:SEAT_SOURCE,buildCommit:BUILD_COMMIT,buildTree:BUILD_TREE,entryRevision:ENTRY_REVISION,worldMapSHA256:MAP,artManifestSHA256:MANIFEST,packedSkySidecarSHA256:SIDECAR,packedSkyRawSHA256:RAW,scope:scopeText.textContent},fullWorld:r.fullWorld,releaseQualified:false,
    device:{userAgent:navigator.userAgent,gpuWitness:witness,devicePixelRatio:devicePixelRatio,visibility:document.visibilityState},
    entryBoot:entryBoot.snapshot(),profiler:r.profiler,eventProfile:r.eventProfile,scheduler:r.scheduler,tabCohort:tabCohort?.snapshot()??null,
    actions:{hitActions:r.hitActions,independentMonitorActions:r.independentMonitorActions,portalOpeningActions:r.portalOpeningActions,rejectedInput:r.rejectedInput,queuedInput:r.queuedInput,revision:r.revision},
    viewport:v?{cssWidth:v.w,cssHeight:v.h,backingWidth:v.width,backingHeight:v.height,unit:v.unit,projection:v.projection}:null,
    sourceCounters:{frames:b.frames,uploads:b.uploads,uploadedPixels:b.uploadedPixels,allocatedPixels:b.allocatedPixels,pages:b.pages,calls:b.calls,geometryBytes:b.geometryBytes,bootCount:r.bootCount,recoveryCount:r.recoveryCount,persistentScreens:b.persistentScreens??null,typedGestures:b.typedGestures??null,sharedActorTransaction:b.sharedActorTransaction??null,nativePuppy:b.nativePuppy??null,privatePortalOpening:b.privatePortalOpening??null,nativeSpriteShadows:b.nativeSpriteShadows??null,strokeBatch:b.strokeBatch??null,analyticSingleSpriteClip:b.analyticSingleSpriteClip??null,privateBootProjection:b.privateBootProjection??null,privateResponsiveAtlas:b.privateResponsiveAtlas??null,packedSky:b.packedSky??null,rawSkyRetired,assetRegistry:r.assetRegistry},
    authority:{status:r.status,blocked:r.viewAuthority.blocked,inputLocked:r.viewAuthority.inputLocked,committedEpoch:r.viewAuthority.ingressEpoch,finalFloor:r.viewAuthority.ingressBoundary,hostPhase:hostPort.privateHostSnapshot().phase,hostPublications:hostPort.privateHostSnapshot().publications},
    memoryEstimate:{scope:"nominal allocated source textures and RGBA drawing buffer; not measured VRAM, physical RAM, or total browser footprint",rgbaAtlasBytes:b.allocatedPixels*4,rgbaDrawingBufferBytes:canvas.width*canvas.height*4,depthAlphaPixels:b.depth?.allocatedAlphaPixels??null,avatarScratchPixels:b.depth?.avatarScratchPixels??null,strokeBufferBytes:b.strokeBatch?.bufferBytes??null,persistentScreenRgbaBytes:(b.persistentScreens?.allocatedPixels??0)*4,typedGestureRgbaBytes:(b.typedGestures?.residentPixels??0)*4,retainedBitmapRgbaBytes:(r.assetRegistry?.retainedBitmapPixels??0)*4,portalOpeningRgbaBytes:b.privatePortalOpening?.allocatedBytes??null,portalOpeningScratchPixels:b.privatePortalOpening?.scratchPixels??null,authoredExhaustParticleCap:120}};
  };
  Object.defineProperty(window,"__nativeWorldProfile",{value:readProfile});disposeProfileExport=mountNativeProfileExport(document,readProfile,tabCohort?{beforeRead:()=>tabCohort.census()}:{});
 }
 window.__BATCH=Object.freeze({snapshot:()=>({runtime:runtime.snapshot(),backend:backend.snapshot(),view:currentView(),witness,player:submittedPlayer,glCalls:{...glCalls},paused,reservedViolations}),freeze:()=>{need(!paused&&!freezeRequest,"Already frozen");return new Promise((resolve,reject)=>{freezeRequest={resolve,reject};});},replay:replayDual,resume,residentWitness,lose:()=>{need(!paused,"Recover only while ordinary scheduler running");window.__loss=glRef.getExtension("WEBGL_lose_context");need(window.__loss,"Actual context loss extension");window.__loss.loseContext();},restore:()=>window.__loss.restoreContext()});
 window.__NATIVE_READY=true;
}
main().catch(terminal);
