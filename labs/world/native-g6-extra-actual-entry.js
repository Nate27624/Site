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
import {createSharedSeatResolver,SHARED_PLAYER_MASKS} from "./native-shared-player-room.js";
import {spriteHit} from "./sprite-hit.js";
import {createKitchenActors} from "./kitchen-actors.js";
import {createPondNativeProvider} from "./pond-native-provider.js";
const SOURCE="4912ce6da2e8f4c931facf7c3e6b469d33fa7a5e",BUILD_COMMIT=__G6_BUILD_COMMIT__,BUILD_TREE=__G6_BUILD_TREE__,ENTRY_REVISION="private-normal-full54-packed-sky-restored-regressions-cursor-ui-tab-cohort-2027-01-01";
const MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630";
const SIDECAR="4aa0955c27a62cfa57c84e757817df393da9989c73270ac3c7003ac070d2dc7a",RAW="f93164eb5ae3aafa61bd492afa0527fb92bf7f4fe57f895de54d64567a203ac2";
const qp=new URLSearchParams(location.search),profileEnabled=qp.get("profile")==="1",entryBoot=profileEnabled?createNativeEntryBootClock(document):null;
if(!["localhost","127.0.0.1","[::1]"].includes(location.hostname)||qp.get("softwareCorrectness")!=="1")throw Error("Private loopback actual correctness diagnostic only");
let observed={},submittedRooms={},targetSet=null,recording=false,history=[],sampleRequest=null,lastSample=null;
const observeExtra=(id,s,c)=>{const state=s.state;
 if(id==="player-room"){observed[id]={revision:state.revision,t:state.t,player:state.player,visiblePlayer:state.visiblePlayer,deskPose:state.deskPose,deskAngle:state.deskAngle,deskCoasting:state.deskCoasting,petPose:state.petPose,bagScale:state.bagScale,wii:state.wii,wiiWake:state.wiiWake,stools:state.stools,riders:state.riders,ordinary:state.ordinary,avatarPresented:s.avatarPresented,slots:signature(s.slots,["effect:desk-chair-model","hook:occluded-desk-front","effect:beanbag","effect:stool-0","effect:stool-1","effect:stool-2"])};}
 else if(id==="pond")observed[id]={...state,slotCounts:Object.fromEntries(Object.entries(s.slots).map(([k,v])=>[k,v.commands.length]))};
 else if(id==="kitchen"||id==="decorative-ambient")observed[id]={...state,slots:signature(s.slots,Object.keys(s.slots))};
};
function signature(slots,keys){return Object.fromEntries(keys.filter(k=>slots[k]).map(k=>[k,JSON.stringify(slots[k].commands)]));}
function pickExtra(map,assets){
 const masks=Object.fromEntries(SHARED_PLAYER_MASKS.map(k=>[k,assets.bytes(k+"Hit")]));const seat=createSharedSeatResolver(map,masks),kitchen=createKitchenActors(map.kitchenActors),pond=createPondNativeProvider(map,assets.bytes("pondWaterHit"),assets.json("pondMap").mask.bankBox);
 const find=(box,center,ok)=>{let p=null,dist=Infinity;for(let x=Math.floor(box[0])+.5;x<box[0]+box[2];x++)for(let y=Math.floor(box[1])+.5;y<box[1]+box[3];y++){const q=[x,y],z=(x-center[0])**2+(y-center[1])**2;if(z<dist&&ok(q)){p=q;dist=z;}}if(!p)throw Error("No exact extra interaction point "+center);return p;};
 const seatP=(box,center,id)=>find(box,center,p=>[.3,.6,1].every(u=>seat.seat(p,u)?.id===id));
 const deskBox=map.boxes["desk-chair-model"],desk=find(deskBox,[987,429],p=>[.3,.6,1].every(u=>spriteHit(assets.bytes("deskHit"),[159,161],deskBox,p,u)));
 const pan=map.boxes["kitchen-pan-0"],fridge=map.boxes["kitchen-fridge"];
 const b=map.mediaMasks["lounge-beanbag"].box,g=map.mediaMasks["reading-chair"].box,st=map.boxes["stool-0"],water=map.boxes["pond-surface"];
 return {desk,deskBox,stool:seatP(st,[276.86834,332.87138],"stool-0"),stoolBox:st,beanbag:seatP(b,[328,466],"beanbag"),beanbagBox:b,greenhouse:seatP(g,[1137,224],"greenhouse"),greenhouseBox:g,pan:find(pan,[251,215],p=>kitchen.hit(...p,0,false)==="kitchen-pan-0"),panBox:pan,fridge:find(fridge,[363,247],p=>kitchen.hit(...p,0,false)==="kitchen-fridge"),fridgeBox:fridge,pond:find(water,[240,584],p=>pond.ownerAt(p)==="pond"),pondBox:water,rocketBox:map.boxes["rocket-thruster"],leave:[560,340]};
}
function recordRow(){const a=submittedRooms["player-room"],k=submittedRooms.kitchen,p=submittedRooms.pond,r=submittedRooms["decorative-ambient"];return {revision:a?.revision,t:a?.t,player:a?.player,deskPose:a?.deskPose,deskAngle:a?.deskAngle,deskCoasting:a?.deskCoasting,petPose:a?.petPose,bagScale:a?.bagScale,wiiWake:a?.wiiWake,wii:a?.wii,stools:a?.stools,riders:a?.riders,ordinary:a?.ordinary,kitchen:k?.kitchen,kitchenEvents:k?.events,kitchenTarget:k?.lastTarget,pond:p?.pond,pondEvents:p?.events,fish:p?.sourcePoses,rocket:r?.slots?.["effect:rocket-thruster"]};}
function captureRegion(gl,projection,box){const [sx,sy,ox,oy]=projection,[x,y,w,h]=box,l=Math.max(0,Math.floor(x*sx+ox)),t=Math.max(0,Math.floor(y*sy+oy)),rr=Math.min(canvas.width,Math.ceil((x+w)*sx+ox)),bb=Math.min(canvas.height,Math.ceil((y+h)*sy+oy)),W=rr-l,H=bb-t;need(W>0&&H>0,"Visible target crop");const bytes=new Uint8Array(W*H*4);gl.readPixels(l,canvas.height-bb,W,H,gl.RGBA,gl.UNSIGNED_BYTE,bytes);need(gl.getError()===gl.NO_ERROR,"Actual visible crop read");const tmp=document.createElement("canvas");tmp.width=W;tmp.height=H;const img=new ImageData(W,H);for(let j=0;j<H;j++)img.data.set(bytes.subarray((H-j-1)*W*4,(H-j)*W*4),j*W*4);tmp.getContext("2d").putImageData(img,0,0);return {png:tmp.toDataURL("image/png"),state:recordRow(),w:W,h:H};}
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
  if(!/swiftshader/i.test(s))why="not the exact private software correctness renderer: "+renderer;
 }}
 if(!why){const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision;if(gl.getParameter(gl.MAX_VERTEX_ATTRIBS)<13||gl.getParameter(gl.MAX_VARYING_VECTORS)<12||gl.getParameter(gl.MAX_TEXTURE_SIZE)<3695||!Number.isFinite(precision)||precision<23||!gl.getContextAttributes()?.stencil)why="exact ordered packed sky hardware capability unavailable";}
 if(why)throw Error("HOLD: "+why);
 witness={physicalCandidate:false,correctnessOnly:true,renderer,vendor,reason:why};return {ok:true,gl,renderer};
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
 const base=extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{observe:observeExtra,includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:true,includeLabPuppy:true,continuousCustomPointer:true,includePlayerExhaust:true,includeOriginalSeatActions:true}),map,{observe:observeExtra}),map);
 const assembly=extendHeldPuppyRoomAssembly(base,map);
 need(assembly.fixture.slotKeys.length===54&&assembly.fixture.excludedSlotKeys.length===6,"HOLD exact selected scope drift");
 scopeText.textContent="54 selected, scoped original portal opening and authored fast exhaust; held "+assembly.fixture.excludedSlotKeys.join(", ")+"; static compact qualification outside monitor/CRT supports only; no full-world or physical FPS qualification.";
 runtime=createNativeWorldRuntime({...assembly,viewAuthority:authority,privatePortalOpening:true,
  registryFactory:o=>createNativeAssetRegistry({...o,stageRoot:stageRoot.href,manifestURL:manifestURL.href,mailboxRoot:new URL("test/mail-glyphs/",stageRoot).href,privateProjectionBorrow:true,privatePackedSkyRuntime:true,privatePuppyRuntime:true,measureBoot:profileEnabled}),
  backendFactory({images,sizes,map,assets,hidden,onLost,deferTextureUploads=false,verifiedProjectionBorrow,retainTexture,persistentScreenSource,typedGestureProvider,initialView,privatePackedSkyRuntime=false,puppyRasterProvider=null,privatePortalOpeningPort=null}){
   need(privatePackedSkyRuntime&&Object.keys(images).length===54&&assets.rawSkySnapshot().rawBytes===4064256&&!deferTextureUploads&&persistentScreenSource?.owns&&typedGestureProvider?.owns,"HOLD exact eager typed source");
   const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>identity(),hidden,onLost,retainTexture,persistentScreenSource,typedGestureProvider,puppyRasterProvider,privatePortalOpeningPort,maxCommands:assembly.maxCommands,maxPixels:20_000_000,denseImmutableAtlas:true,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,boundedLibraryStencilMarks:true,batchedNativeStrokes:true,analyticSingleSpriteClips:true,shapeFactory:(gl,n)=>createLibraryShapeGpuProgram(gl,n,{allowExhaust:true}),maxMeshVertices:2048,enableStencilScopes:true,enableNativeSpriteShadows:true,nativeTargets:{[MONITOR_TARGET]:{width:514,height:191,stencil:false,raster:true}},depthData:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes")),privatePackedSkySource:{token:verifiedProjectionBorrow},privateResponsiveProjection:{token:verifiedProjectionBorrow,map,measurement:initialView.authority,manifestBytes:referenceBytes,fetchBytes:async p=>{
    const row=rows.get(p);need(row,"Foreign projected source request");return verified(by(p),row.sha256,lifetime.signal);
   }}});
   backend=gpu;if(!gpu.ok)return gpu;targetSet??=pickExtra(map,assets);
   const a=gpu.snapshot();rawSkyRetired=assets.rawSkySnapshot();
   if(a.pages!==2||a.allocatedPixels!==17777160||a.uploads!==55||a.privateBootProjection.acceptedRawBytes!==4064256||rawSkyRetired.rawBytes!==0||!rawSkyRetired.consumed||!a.strokeBatch?.enabled||a.strokeBatch.bufferBytes!==13312||!a.analyticSingleSpriteClip.enabled||!a.persistentScreens||!a.typedGestures||!a.sharedActorTransaction||!a.nativePuppy||!a.privatePortalOpening||a.projectedTargets!==undefined||!gpu.capabilities.includes("native-private-packed-sky-source")||!assembly.capabilities.every(c=>gpu.capabilities.includes(c))){gpu.dispose();throw Error("HOLD exact dense packed sky atlas/capability inventory drift");}
   const draw=gpu.draw,gl=canvas.getContext("webgl2");return {...gpu,draw(...args){const ok=draw(...args);if(ok){submittedRooms={...observed};if(recording&&history.length<600)history.push(recordRow());if(sampleRequest){const r=sampleRequest;sampleRequest=null;try{lastSample=captureRegion(gl,args[1],r.box);r.resolve(lastSample);}catch(e){r.reject(e);}}}return ok;}};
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
    sourceSeal:{rendererCommit:SOURCE,buildCommit:BUILD_COMMIT,buildTree:BUILD_TREE,entryRevision:ENTRY_REVISION,worldMapSHA256:MAP,artManifestSHA256:MANIFEST,packedSkySidecarSHA256:SIDECAR,packedSkyRawSHA256:RAW,scope:scopeText.textContent},fullWorld:r.fullWorld,releaseQualified:false,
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
 window.__EXTRA=Object.freeze({snapshot:()=>({runtime:runtime.snapshot(),backend:backend.snapshot(),view:currentView(),witness,targets:targetSet,rooms:submittedRooms,scope:assembly.fixture.slotKeys,held:assembly.fixture.excludedSlotKeys}),start:()=>{history=[];recording=true;},finish:()=>{recording=false;return history;},capture:box=>{if(sampleRequest)throw Error("Pending crop");return new Promise((resolve,reject)=>{sampleRequest={box,resolve,reject};});}});
 window.__NATIVE_READY=true;
}
main().catch(terminal);
