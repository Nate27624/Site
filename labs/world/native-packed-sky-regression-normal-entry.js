import {GEAR_CAP,GEAR_MAP_ROW,GEAR_PLATE_ROW,GEAR_CELS_ROW,verifyGearMapPair,makeRuntimeGearMap,reverseRuntimeGearMap,extendNativeGearAssembly} from "./native-original-lab-gear.js";
import {THRESHOLD_CEL_ASSETS} from "./native-portal-threshold-cels.js";
import {extendNativeCabinetAssembly,withCabinetDrawerMap,CABINET_ASSET,CABINET_HIT} from "./native-cabinet-drawers.js";
import {extendHeldPuppyRoomAssembly} from "./native-held-puppy-room.js";
import {extendNativePrinterRasterAssembly} from "./native-printer-raster.js";
import {extendNativeCatDreamRasterAssembly} from "./native-cat-dream-raster.js";
import {extendNativeServerRackAssembly} from "./native-server-rack-room.js";
import {extendRoofAssembly,makeRoofMap,reverseRoofMap,ROOF_ASSET} from "./native-observatory-roof-motion.js";
import {extendNativeStarDialAssembly,makeStarDialMap,reverseStarDialMap,DIAL_CLEAN,DIAL_ASSET} from "./native-star-dial-room.js";
import {extendNativeStarProjectorAssembly,makeStarProjectorMap,PROJECTOR_CHART,PROJECTOR_DEST,PROJECTOR_CLEAN} from "./native-star-projector-room.js";
import {extendNativeStarBeamAssembly,makeStarBeamMap,BEAM_DEST,BEAM_CLEAN} from "./native-star-beam-room.js";
import {verifyRackMapPair} from "./native-server-rack-source.js";
import {extendNativeStudyVaultAssembly} from "./native-study-vault-room.js";
import {extendNativeDishAssembly,DISH_ASSET} from "./native-original-dish-cels.js";
import {makeVaultDishMap,VAULT_PATCH} from "./native-vault-dish-map.js";
import {extendNativeStudyBooksAssembly,makeStudyBooksMap} from "./native-study-books-room.js";
import {extendNativeWorkshopDisplayScopeAssembly,verifyWorkshopMapPair,workshopPostRows} from "./native-workshop-display-scope-room.js";
import {extendNativeCoffeeTableLightAssembly} from "./native-coffee-table-light.js";
import {COFFEE_COMPOSED_TABLE_MAP_ROW,COFFEE_COMPOSED_TABLE_PLATE_ROW,COFFEE_COMPOSED_RECEIPT,verifyCoffeeComposedTableMapPair} from "./native-coffee-table-composed-source.js";
import {COMPOSED_STUDY_SOURCE_ROW} from "./native-study-workshop-table.js";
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
const SOURCE="4912ce6da2e8f4c931facf7c3e6b469d33fa7a5e",SEAT_SOURCE="98c9ec90f6bf28e844e3f964dfa006e5f1da17c2",BUILD_COMMIT=__G6_BUILD_COMMIT__,BUILD_TREE=__G6_BUILD_TREE__,ENTRY_REVISION="private-normal-full73-g8-observatory-roof-star-dial-cross-platform-budget-profile-beam-projector-coffee-vault-dish-cabinet-gear-passage-threshold-recovery-2027-01-02";
const MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630";
const SIDECAR="4aa0955c27a62cfa57c84e757817df393da9989c73270ac3c7003ac070d2dc7a",RAW="f93164eb5ae3aafa61bd492afa0527fb92bf7f4fe57f895de54d64567a203ac2";
const qp=new URLSearchParams(location.search),profileEnabled=qp.get("profile")==="1",entryBoot=profileEnabled?createNativeEntryBootClock(document):null;
const canvas=document.querySelector("canvas"),status=document.querySelector("#status"),scopeText=document.querySelector("#scope"),bootStatus=document.querySelector("#boot-status"),lifetime=new AbortController();
let runtime,backend,hostPort,witness,referenceBytes,rawSkyRetired,disposeProfileExport,studySource,projectorChart,stopped=false,tabCohort=null,tabCohortError=null,thresholdImages=[];
const need=(ok,m)=>{if(!ok)throw Error(m);};
function measure(){const q=window.visualViewport;return {w:innerWidth,h:innerHeight,dpr:devicePixelRatio,visual:q?[q.width,q.height,q.scale,q.offsetLeft,q.offsetTop]:[innerWidth,innerHeight,1,0,0]};}
const authority=createPrivateResponsiveViewAuthority({measure,applyBacking(v){if(canvas.width!==v.width)canvas.width=v.width;if(canvas.height!==v.height)canvas.height=v.height;return canvas.width===v.width&&canvas.height===v.height;}});
const currentView=()=>runtime.snapshot().viewAuthority.committed;
const recheck=()=>{if(runtime&&!stopped)runtime.invalidateView();};
window.addEventListener("resize",recheck,{capture:true});window.addEventListener("orientationchange",recheck,{capture:true});window.visualViewport?.addEventListener("resize",recheck,{capture:true});window.visualViewport?.addEventListener("scroll",recheck,{capture:true});
matchMedia("(resolution: "+devicePixelRatio+"dppx)").addEventListener("change",recheck,{capture:true});
canvas.addEventListener("webglcontextlost",e=>e.preventDefault(),{capture:true});canvas.addEventListener("webglcontextrestored",e=>runtime?.restoreContext(e));
// A persisted pagehide freezes this document, not its lifetime. Real
// visibilitychange parks transient targets, input and RAF before freezing.
window.addEventListener("pagehide",event=>{
 if(event.persisted===true||stopped)return;
 stopped=true;lifetime.abort();tabCohort?.dispose();runtime?.dispose();studySource?.close();studySource=null;projectorChart?.close();projectorChart=null;for(const im of thresholdImages)im.close();thresholdImages=[];entryBoot?.dispose();disposeProfileExport?.();
});
const stageRoot=new URL("../",location.href),manifestURL=new URL("frozen-art-manifest.json",stageRoot);
const by=p=>new URL(p,stageRoot),sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
async function verified(url,hash,signal){const r=await fetch(url,{cache:"force-cache",credentials:"same-origin",redirect:"error",signal});if(!r.ok)throw Error("Asset "+r.status+" "+url);const b=await r.arrayBuffer();if(await sha(b)!==hash)throw Error("Unpinned "+url);return b;}
function identity(){
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:true});
 let why=null,renderer=null,vendor=null;
 if(!gl||gl.isContextLost())why="no live WebGL2 context";
 else{const ext=gl.getExtension("WEBGL_debug_renderer_info");if(!ext)why="GPU identity unavailable";else{
  renderer=String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));vendor=String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));const s=renderer+" "+vendor;
  if(/(^|\W)(warp|swiftshader|llvmpipe|softpipe|software|basic render driver|virtualbox|svga3d|virgl)(\W|$)/i.test(s))why="software or virtual renderer: "+renderer;
  else if(!/(intel|nvidia|amd|radeon|apple|adreno|mali|powervr|tegra|qualcomm|arc|geforce)/i.test(s))why="unrecognized GPU: "+renderer;
 }}
 if(!why){const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision;if(gl.getParameter(gl.MAX_VERTEX_ATTRIBS)<13||gl.getParameter(gl.MAX_VARYING_VECTORS)<12||gl.getParameter(gl.MAX_TEXTURE_SIZE)<3695||!Number.isFinite(precision)||precision<23||!gl.getContextAttributes()?.stencil)why="exact ordered packed sky hardware capability unavailable";}
 if(why)throw Error("HOLD: "+why);
 witness={physicalCandidate:true,correctnessOnly:false,renderer,vendor,reason:why};return {ok:true,gl,renderer};
}
function terminal(e){if(stopped)return;stopped=true;lifetime.abort();tabCohort?.dispose();runtime?.dispose();studySource?.close();studySource=null;projectorChart?.close();projectorChart=null;for(const im of thresholdImages)im.close();thresholdImages=[];entryBoot?.dispose();disposeProfileExport?.();document.documentElement.classList.remove("realm-mouse");window.__NATIVE_READY=false;window.__NATIVE_ERROR=String(e);bootStatus.hidden=false;status.textContent="Unable to load the world: "+String(e);}
function onError(e){bootStatus.hidden=false;status.textContent="World rendering paused: "+String(e);window.__NATIVE_ERROR=String(e);if(runtime?.snapshot().status==="failed")terminal(e);}
async function main(){
 const {map,manifest,b,source}=await runVisiblePreflight(document,async({signal,gate})=>{
  gate();identity();gate();
  const canonical=JSON.parse(new TextDecoder().decode(await verified(by("test/world.json"),MAP,signal)));gate();
  const rack=JSON.parse(new TextDecoder().decode(await verified(by("test/rack-variant/world.json"),"47f0def69892a18a932815cbc95a3f87143fb358b96663e7fad74ce8a80bb879",signal)));gate();verifyRackMapPair(canonical,rack);
  const mapBytes=await verified(by(COFFEE_COMPOSED_TABLE_MAP_ROW.destination),COFFEE_COMPOSED_TABLE_MAP_ROW.sha256,signal);gate();need(mapBytes.byteLength===COFFEE_COMPOSED_TABLE_MAP_ROW.bytes,"Exact composed table map size");
  const rawCoffee=JSON.parse(new TextDecoder().decode(mapBytes)),gearBytes=await verified(by(GEAR_MAP_ROW.destination),GEAR_MAP_ROW.sha256,signal);gate();need(gearBytes.byteLength===GEAR_MAP_ROW.bytes,"Exact gear map size");const gearMap=JSON.parse(new TextDecoder().decode(gearBytes));verifyGearMapPair(rawCoffee,gearMap);const composed=verifyCoffeeComposedTableMapPair(rack,rawCoffee,COFFEE_COMPOSED_RECEIPT,{makeStudyBooksMap,verifyWorkshopMapPair});gate();const map=makeStarBeamMap(composed);
  const b=await verified(manifestURL,MANIFEST,signal);gate();
  const pixels=await verified(by(COMPOSED_STUDY_SOURCE_ROW.destination),COMPOSED_STUDY_SOURCE_ROW.sha256,signal);gate();need(pixels.byteLength===COMPOSED_STUDY_SOURCE_ROW.bytes,"Exact original study concept crop bytes");
  const source=await createImageBitmap(new Blob([pixels],{type:"image/png"}),{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});
  try{const chartRaw=await verified(by(PROJECTOR_CHART.destination),PROJECTOR_CHART.sha256,signal);gate();need(chartRaw.byteLength===PROJECTOR_CHART.bytes,"Exact original projector chart bytes");projectorChart=await createImageBitmap(new Blob([chartRaw],{type:"image/png"}),{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});gate();need(projectorChart.width===114&&projectorChart.height===54,"Exact original projector chart dimensions");const ownedChart=projectorChart;signal.addEventListener("abort",()=>{ownedChart.close();if(projectorChart===ownedChart)projectorChart=null;},{once:true});}catch(e){projectorChart?.close();projectorChart=null;source.close();throw e;}
  const decoded=await Promise.allSettled(THRESHOLD_CEL_ASSETS.map(async a=>{const raw=await verified(by("test/threshold-cels/"+a.name),a.sha256,signal);gate();need(raw.byteLength===a.bytes,"Exact original threshold bytes");const im=await createImageBitmap(new Blob([raw],{type:"image/webp"}),{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});try{gate();need(im.width===a.dimensions[0]&&im.height===a.dimensions[1],"Exact original threshold dimensions");return im;}catch(e){im.close();throw e;}}));
  try{gate();const failure=decoded.find(x=>x.status!=="fulfilled");if(failure)throw failure.reason;thresholdImages=decoded.map(x=>x.value);const owned=thresholdImages;signal.addEventListener("abort",()=>{for(const im of owned)im.close();if(thresholdImages===owned)thresholdImages=[];},{once:true});gate();need(source.width===137&&source.height===83,"Original study concept crop");return {map:makeRoofMap(makeStarDialMap(makeRuntimeGearMap(withCabinetDrawerMap(makeStarProjectorMap(makeVaultDishMap(map))),gearMap))),manifest:JSON.parse(new TextDecoder().decode(b)),b,source};}catch(e){source.close();for(const x of decoded)if(x.status==="fulfilled")x.value.close();throw e;}
 },{signal:lifetime.signal});
 if(profileEnabled)try{tabCohort=createNativeTabCohortProfile({doc:document,win:window,buildKey:BUILD_COMMIT+'-'+BUILD_TREE+'-'+MANIFEST,read:()=>runtime?.tabDiagnosticSnapshot?.()??null});}catch(e){tabCohortError=String(e);/* Opt-in diagnostics unavailable; preserve normal world boot, report error in export. */}
 studySource=source;referenceBytes=new Uint8Array(b);const rows=new Map(manifest.files.map(r=>[r.destination,r]));
 const roofParentMap=reverseRoofMap(map),dialParentMap=reverseStarDialMap(roofParentMap),parentMap=reverseRuntimeGearMap(dialParentMap);
 const base=extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(parentMap,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:true,includeLabPuppy:true,continuousCustomPointer:true,includePlayerExhaust:true,includeOriginalSeatActions:true,deferLibraryPaint:true,includeOriginalSpeakers:true}),parentMap,{includeShore:true}),parentMap);
 const rackAssembly=extendNativeServerRackAssembly(extendNativeCatDreamRasterAssembly(extendNativePrinterRasterAssembly(extendHeldPuppyRoomAssembly(base,parentMap),parentMap),parentMap),parentMap);
 const studyAssembly=extendNativeStudyBooksAssembly(rackAssembly,parentMap,studySource);
 const coffeeAssembly=extendNativeCoffeeTableLightAssembly(extendNativeStarBeamAssembly(extendNativeWorkshopDisplayScopeAssembly(studyAssembly,parentMap),parentMap),parentMap);
 const assembly=extendRoofAssembly(extendNativeStarDialAssembly(extendNativeGearAssembly(extendNativeCabinetAssembly(extendNativeStarProjectorAssembly(extendNativeDishAssembly(extendNativeStudyVaultAssembly(coffeeAssembly,parentMap),parentMap),parentMap,projectorChart),parentMap),dialParentMap),roofParentMap),map);
 need(assembly.fixture.slotKeys.length===73&&assembly.fixture.excludedSlotKeys.length===0,"HOLD exact selected scope drift");
 scopeText.textContent="73 selected in frozen painter scope including original dome and rail illumination, star dial and copper flywheel plus original study books, workshop display/scope, observatory starlight beam and two-plane projector, coffee constellation/steam, original vault, dish and cabinet drawers: frog/turtle, printer, cat dreams, rack, speakers, library motion, plain seating, portal opening and fast exhaust. Original passage and threshold candidates; other original props remain held; no full-world or physical FPS qualification.";
 runtime=createNativeWorldRuntime({...assembly,viewAuthority:authority,privatePortalOpening:true,privatePortalPassage:true,privatePortalThreshold:true,coalesceVisualCapture:true,
  registryFactory:o=>createNativeAssetRegistry({...o,stageRoot:stageRoot.href,manifestURL:manifestURL.href,mailboxRoot:new URL("test/mail-glyphs/",stageRoot).href,privateProjectionBorrow:true,privatePackedSkyRuntime:true,privatePuppyRuntime:true,privateParallelVerifiedFetch:true,privateRackVariant:true,privateShoreRaster:true,privateSelectedRackPlate:true,privateStudyBooksVariant:true,privateWorkshopVariant:true,privateStarBeam:true,privateTableLightVariant:true,privateStudyVaultVariant:true,privateDishCels:true,privateStarProjector:true,privateCabinetDrawers:true,privateGearVariant:true,privateStarDial:true,privateRoofMotion:true,measureBoot:profileEnabled}),
  backendFactory({images,sizes,map,assets,hidden,onLost,deferTextureUploads=false,verifiedProjectionBorrow,retainTexture,retainShoreSource,persistentScreenSource,typedGestureProvider,initialView,privatePackedSkyRuntime=false,puppyRasterProvider=null,privatePortalOpeningPort=null}){
   need(privatePackedSkyRuntime&&Object.keys(images).length===54&&assets.rawSkySnapshot().rawBytes===4064256&&!deferTextureUploads&&persistentScreenSource?.owns&&typedGestureProvider?.owns,"HOLD exact eager typed source");
   const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>identity(),hidden,onLost,gpuElapsedProfile:profileEnabled,retainTexture,persistentScreenSource,typedGestureProvider,puppyRasterProvider,privatePortalOpeningPort,privateThresholdCelImages:thresholdImages,privateMonitorCropTransfers:true,privatePrinterRaster:true,privateCatDreamRaster:true,privateRackVariant:true,privateStudyBooksVariant:true,privateWorkshopVariant:true,privateStarBeam:true,privateTableLightVariant:true,privateStudyVaultVariant:true,privateStarProjector:true,privateDishAtlas:assets.takeDishAtlas(),privateStarDialAtlas:assets.takeDialAtlas(),privateRoofAtlas:assets.takeRoofAtlas(),privateGearImage:assets.takeGearAtlas(),privateVaultPatch:assets.takeVaultPatch(),privateCabinetAtlas:assets.takeCabinetAtlas(),workshopPostRows:workshopPostRows(assets,map),privateGpuResidentPortal:true,shoreSource:retainShoreSource(),maxCommands:assembly.maxCommands,maxPixels:20_000_000,denseImmutableAtlas:true,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,boundedLibraryStencilMarks:true,batchedNativeStrokes:true,analyticSingleSpriteClips:true,shapeFactory:(gl,n)=>createLibraryShapeGpuProgram(gl,n,{allowExhaust:true}),maxMeshVertices:2048,enableStencilScopes:true,enableNativeSpriteShadows:true,nativeTargets:{[MONITOR_TARGET]:{width:514,height:191,stencil:false,raster:true}},depthData:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes")),privatePackedSkySource:{token:verifiedProjectionBorrow},privateResponsiveProjection:{token:verifiedProjectionBorrow,map,measurement:initialView.authority,manifestBytes:referenceBytes,fetchBytes:async p=>{
    if(p===GEAR_PLATE_ROW.destination)return verified(by(p),GEAR_PLATE_ROW.sha256,lifetime.signal);
    if(p===COFFEE_COMPOSED_TABLE_PLATE_ROW.destination)return verified(by(p),COFFEE_COMPOSED_TABLE_PLATE_ROW.sha256,lifetime.signal);
    if(p===PROJECTOR_DEST)return verified(by(p),PROJECTOR_CLEAN,lifetime.signal);need(p!==BEAM_DEST&&p!=="test/house-3.webp","Only selected final beam/projector source may be reacquired");
    if(p===PROJECTOR_DEST)return verified(by(p),PROJECTOR_CLEAN,lifetime.signal);need(p!==BEAM_DEST&&p!=="test/house-3.webp","Only selected final beam/projector source may be reacquired");
    need(p!=="test/table-consolidated-2.webp"&&p!=="test/rack-variant/table-consolidated-2.webp","Only composed table source may be reacquired");
    if(p===DIAL_CLEAN.destination)return verified(by(p),DIAL_CLEAN.sha256,lifetime.signal);need(p!=="test/house-consolidated-1.webp","Only selected dial source may be reacquired");
    const row=rows.get(p);need(row,"Foreign projected source request");return verified(by(p),row.sha256,lifetime.signal);
   }}});
   backend=gpu;if(!gpu.ok)return gpu;
   const a=gpu.snapshot();rawSkyRetired=assets.rawSkySnapshot();
   if(a.pages!==2||a.allocatedPixels!==17777160||a.uploads!==55||a.privateBootProjection.acceptedRawBytes!==4064256||rawSkyRetired.rawBytes!==0||!rawSkyRetired.consumed||!a.strokeBatch?.enabled||a.strokeBatch.bufferBytes!==13312||!a.analyticSingleSpriteClip.enabled||!a.persistentScreens||!a.typedGestures||!a.sharedActorTransaction||!a.nativePuppy||!a.shoreRaster||!a.tableConstellation||a.cabinetCels?.uploads!==1||a.cabinetCels?.allocatedPixels!==CABINET_ASSET.dimensions[0]*CABINET_ASSET.dimensions[1]||!a.starBeamRaster||!a.starProjectorRaster||a.observatoryRoofMotion?.uploads!==1||a.observatoryRoofMotion?.allocatedPixels!==853*858||a.starDialRaster?.uploads!==1||a.starDialRaster?.atlasPixels!==512*256||!a.studyBooksRaster||!a.workshopDisplayScope||!a.studyVaultRaster||a.vaultCleanPatch?.uploads!==1||a.vaultCleanPatch?.allocatedPixels!==111*212||a.dishCels?.uploads!==1||a.dishCels?.allocatedPixels!==DISH_ASSET.dimensions[0]*DISH_ASSET.dimensions[1]||a.gearCels?.uploads!==1||a.gearCels?.allocatedPixels!==828*1116||!a.privatePortalOpening||a.privatePortalThreshold?.uploads!==2||a.projectedTargets!==undefined||!gpu.capabilities.includes("native-private-packed-sky-source")||!assembly.capabilities.every(c=>gpu.capabilities.includes(c))){gpu.dispose();throw Error("HOLD exact dense packed sky atlas/capability inventory drift");}
   return gpu;
  },readView:()=>{throw Error("Legacy mutable view invoked");},projectPointer:(e,v)=>({point:[(e.clientX-v.left)/v.unit,(e.clientY-v.top)/v.unit],unit:v.unit}),
  reduced:()=>matchMedia("(prefers-reduced-motion: reduce)").matches,uiFactory:opts=>{hostPort=createNativeUiRuntimePort({...opts,privateMountedHost:true,continuousPointerPresentation:true,resolveAsset:n=>new URL("assets/"+n,stageRoot).href});return hostPort;},profile:profileEnabled,eventProfile:profileEnabled,...(tabCohort?{tabProfile:tabCohort.transition}:{}),onError
 });
 for(const type of ["pointermove","pointerdown","pointerup","pointercancel","pointerleave","click"])canvas.addEventListener(type,e=>{if(type==="pointerleave"&&e.relatedTarget&&document.querySelector("#world-ui-stage")?.contains(e.relatedTarget))return;if(profileEnabled)runtime.observeInput("native-scene",e);runtime.handlePointer(e,runtime.inputIngress.receive(e,"scene"));});
 await runtime.start();const first=runtime.snapshot(),host=hostPort.privateHostSnapshot();
 need(first.status==="ready"&&!first.viewAuthority.blocked&&!first.viewAuthority.inputLocked&&host.phase==="open"&&host.finalFloor===first.viewAuthority.ingressBoundary&&host.publications===first.viewAuthority.ingressEpoch,"HOLD original final guarded owner publication");
 status.textContent="World ready";
 if(profileEnabled){
  entryBoot.submitted(first.profiler.firstSubmissionAtMs);
  const readProfile=()=>{
   const r=runtime.snapshot(),b=backend.snapshot(),v=currentView();
   return {schema:"realm-native-profile-v3",scope:"Scoped native normal route; CPU phases/submission proxies plus optional asynchronous WebGL GPU command-interval elapsed when supported; no display presentation, scanout or physical FPS",
    sourceSeal:{rendererCommit:SOURCE,seatSourceCommit:SEAT_SOURCE,buildCommit:BUILD_COMMIT,buildTree:BUILD_TREE,entryRevision:ENTRY_REVISION,worldMapSHA256:GEAR_MAP_ROW.sha256,canonicalWorldMapSHA256:MAP,beamPlateSHA256:BEAM_CLEAN,projectorPlateSHA256:PROJECTOR_CLEAN,selectedHouse3SHA256:PROJECTOR_CLEAN,projectorChartSHA256:PROJECTOR_CHART.sha256,starDialPlateSHA256:DIAL_CLEAN.sha256,starDialAtlasSHA256:DIAL_ASSET.sha256,observatoryRoofEndpointSHA256:ROOF_ASSET.sha256,rackPlateSHA256:"2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c",composedTableSHA256:GEAR_PLATE_ROW.sha256,gearCelsSHA256:GEAR_CELS_ROW.sha256,coffeeTableLightPlateSHA256:COFFEE_COMPOSED_TABLE_PLATE_ROW.sha256,cabinetAtlasSHA256:CABINET_ASSET.sha256,cabinetHitSHA256:CABINET_HIT.sha256,vaultCleanPatchSHA256:VAULT_PATCH.sha256,dishAtlasSHA256:DISH_ASSET.sha256,studySourceSHA256:COMPOSED_STUDY_SOURCE_ROW.sha256,artManifestSHA256:MANIFEST,packedSkySidecarSHA256:SIDECAR,packedSkyRawSHA256:RAW,scope:scopeText.textContent},fullWorld:r.fullWorld,releaseQualified:false,
    device:{userAgent:navigator.userAgent,gpuWitness:witness,devicePixelRatio:devicePixelRatio,visibility:document.visibilityState},
    entryBoot:entryBoot.snapshot(),profiler:r.profiler,ownerCpu:r.ownerCpu??null,gpuElapsed:b.gpuElapsed??null,eventProfile:r.eventProfile,scheduler:r.scheduler,tabCohort:tabCohort?.snapshot()??null,tabCohortError,
    visualCapture:{captures:r.visualCaptures,skippedUndrawn:r.coalescedVisualSteps,pending:r.pendingVisualCapture},
    portalState:r.portalOpening??null,actions:{hitActions:r.hitActions,independentMonitorActions:r.independentMonitorActions,portalOpeningActions:r.portalOpeningActions,rejectedInput:r.rejectedInput,queuedInput:r.queuedInput,revision:r.revision},
    viewport:v?{cssWidth:v.w,cssHeight:v.h,backingWidth:v.width,backingHeight:v.height,unit:v.unit,projection:v.projection}:null,
    sourceCounters:{frames:b.frames,uploads:b.uploads,uploadedPixels:b.uploadedPixels,allocatedPixels:b.allocatedPixels,pages:b.pages,calls:b.calls,geometryBytes:b.geometryBytes,bootCount:r.bootCount,recoveryCount:r.recoveryCount,persistentScreens:b.persistentScreens??null,typedGestures:b.typedGestures??null,sharedActorTransaction:b.sharedActorTransaction??null,nativePuppy:b.nativePuppy??null,privatePortalOpening:b.privatePortalOpening??null,privatePortalThreshold:b.privatePortalThreshold??null,printerRaster:b.printerRaster??null,catDreamRaster:b.catDreamRaster??null,shoreRaster:b.shoreRaster??null,tableConstellation:b.tableConstellation??null,cabinetCels:b.cabinetCels??null,starBeamRaster:b.starBeamRaster??null,starProjectorRaster:b.starProjectorRaster??null,starDialRaster:b.starDialRaster??null,observatoryRoofMotion:b.observatoryRoofMotion??null,studyBooksRaster:b.studyBooksRaster??null,workshopDisplayScope:b.workshopDisplayScope??null,studyVaultRaster:b.studyVaultRaster??null,vaultCleanPatch:b.vaultCleanPatch??null,dishCels:b.dishCels??null,gearCels:b.gearCels??null,nativeSpriteShadows:b.nativeSpriteShadows??null,strokeBatch:b.strokeBatch??null,analyticSingleSpriteClip:b.analyticSingleSpriteClip??null,privateBootProjection:b.privateBootProjection??null,privateResponsiveAtlas:b.privateResponsiveAtlas??null,packedSky:b.packedSky??null,rawSkyRetired,assetRegistry:r.assetRegistry},
    authority:{status:r.status,blocked:r.viewAuthority.blocked,inputLocked:r.viewAuthority.inputLocked,committedEpoch:r.viewAuthority.ingressEpoch,finalFloor:r.viewAuthority.ingressBoundary,hostPhase:hostPort.privateHostSnapshot().phase,hostPublications:hostPort.privateHostSnapshot().publications},
    memoryEstimate:{scope:"nominal allocated source textures and RGBA drawing buffer; not measured VRAM, physical RAM, or total browser footprint",rgbaAtlasBytes:b.allocatedPixels*4+((b.dishCels?.allocatedPixels??0)+(b.vaultCleanPatch?.allocatedPixels??0)+(b.gearCels?.allocatedPixels??0)+(b.cabinetCels?.allocatedPixels??0))*4,rgbaDrawingBufferBytes:canvas.width*canvas.height*4,depthAlphaPixels:b.depth?.allocatedAlphaPixels??null,avatarScratchPixels:b.depth?.avatarScratchPixels??null,strokeBufferBytes:b.strokeBatch?.bufferBytes??null,persistentScreenRgbaBytes:(b.persistentScreens?.allocatedPixels??0)*4,typedGestureRgbaBytes:(b.typedGestures?.residentPixels??0)*4,retainedBitmapRgbaBytes:(r.assetRegistry?.retainedBitmapPixels??0)*4,portalOpeningRgbaBytes:b.privatePortalOpening?.allocatedBytes??null,portalOpeningScratchPixels:b.privatePortalOpening?.scratchPixels??null,beamRgbaSourceBytes:(b.starBeamRaster?.allocatedPixels??0)*4,starDialAtlasBytes:(b.starDialRaster?.atlasPixels??0)*4,observatoryRoofAtlasBytes:(b.observatoryRoofMotion?.allocatedPixels??0)*4,starDialTransientGpuBytes:((b.starDialRaster?.targetPixels??0)+(b.starDialRaster?.waveTilePixels??0))*4,studySourceRgbaBytes:studySource?studySource.width*studySource.height*4:0,studyRasterRgbaBytes:((b.studyBooksRaster?.allocatedPixels??0)+(b.studyVaultRaster?.allocatedPixels??0))*4,workshopRgbaSourceBytes:((b.workshopDisplayScope?.allocatedPixels??0)+(b.workshopDisplayScope?.postPixels??0))*4,portalThresholdSheetRgbaBytes:(b.privatePortalThreshold?.sheetPixels??0)*4,portalThresholdSourceRgbaBytes:(b.privatePortalThreshold?.retainedCpuSourcePixels??0)*4,authoredExhaustParticleCap:120}};
  };
  Object.defineProperty(window,"__nativeWorldProfile",{value:readProfile});disposeProfileExport=mountNativeProfileExport(document,readProfile,tabCohort?{beforeRead:()=>tabCohort.census()}:{});
 }
 bootStatus.hidden=true;window.__NATIVE_READY=true;
}
main().catch(terminal);
