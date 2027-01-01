import {drawPondFrogFlight} from "../../src/rooms/pond/frog.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {extendNativeOriginalAmbientAssembly} from "./native-original-ambient.js";
import {extendNativePondAssembly} from "./native-pond-assembly.js";
import {createMultiRegionAssembly} from "./native-multi-region.js";
import {createNativeUiRuntimePort} from "./native-ui-runtime-port.js";
import {createNativeEntryBootClock,mountNativeProfileExport} from "./native-entry-profile.js";
import {runVisiblePreflight} from "./native-visible-preflight.js";
import {createNativeWorldRuntime} from "./native-world-runtime.js";
import {createNativeAssetRegistry} from "./native-asset-registry.js";
import {createLibraryShapeGpuProgram} from "./gpu-library-provider.js";
import {createOrderedGpuBackend} from "./gpu-packed-backend.js";
import {prepareDepthOcclusion} from "./depth-occlusion.js";
import {createPrivateResponsiveViewAuthority} from "./native-private-responsive-view-adapter.js";
import {MONITOR_TARGET} from "./native-monitor-provider.js";
const SOURCE="150b7f1cb3d68cb29a4930c6e39d352bfb4b5d34",ENTRY_REVISION="private-actual-frog-original-source-grid-jan1";
const MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630";
const SIDECAR="4aa0955c27a62cfa57c84e757817df393da9989c73270ac3c7003ac070d2dc7a",RAW="f93164eb5ae3aafa61bd492afa0527fb92bf7f4fe57f895de54d64567a203ac2";
const qp=new URLSearchParams(location.search),soft=qp.get("softwareCorrectness")==="1",profileEnabled=false,entryBoot=profileEnabled?createNativeEntryBootClock(document):null;
if(!["127.0.0.1","localhost","[::1]"].includes(location.hostname))throw Error("Private loopback correctness fixture only");
const canvas=document.querySelector("canvas"),status=document.querySelector("#status"),scopeText=document.querySelector("#scope"),lifetime=new AbortController();
let runtime,backend,hostPort,witness,referenceBytes,rawSkyRetired,disposeProfileExport,stopped=false;
let glRef,gridTexture,gridCanvas,lastCommands,lastProjection,lastRects,originalFrame,legacyCanvas=null;
const observed=new WeakSet();function instrument(gl){if(observed.has(gl))return;observed.add(gl);const tex=gl.texSubImage2D.bind(gl);gl.texSubImage2D=(...a)=>{const r=tex(...a);if(a.length===7&&a[2]===1500&&a[3]===2505&&a[6]?.width===220&&a[6]?.height===170){gridTexture=gl.getParameter(gl.TEXTURE_BINDING_2D);gridCanvas=a[6];}return r;};}
const need=(ok,m)=>{if(!ok)throw Error(m);};
function measure(){const q=window.visualViewport;return {w:innerWidth,h:innerHeight,dpr:devicePixelRatio,visual:q?[q.width,q.height,q.scale,q.offsetLeft,q.offsetTop]:[innerWidth,innerHeight,1,0,0]};}
const authority=createPrivateResponsiveViewAuthority({measure,applyBacking(v){if(canvas.width!==v.width)canvas.width=v.width;if(canvas.height!==v.height)canvas.height=v.height;return canvas.width===v.width&&canvas.height===v.height;}});
const currentView=()=>runtime.snapshot().viewAuthority.committed;
const recheck=()=>{if(runtime&&!stopped)runtime.invalidateView();};
window.addEventListener("resize",recheck,{capture:true});window.addEventListener("orientationchange",recheck,{capture:true});window.visualViewport?.addEventListener("resize",recheck,{capture:true});window.visualViewport?.addEventListener("scroll",recheck,{capture:true});
matchMedia("(resolution: "+devicePixelRatio+"dppx)").addEventListener("change",recheck,{capture:true});
canvas.addEventListener("webglcontextlost",e=>e.preventDefault(),{capture:true});canvas.addEventListener("webglcontextrestored",e=>runtime?.restoreContext(e));
window.addEventListener("pagehide",()=>{stopped=true;lifetime.abort();runtime?.dispose();entryBoot?.dispose();disposeProfileExport?.();},{once:true});
const stageRoot=new URL("../",location.href),manifestURL=new URL("frozen-art-manifest.json",stageRoot);
const by=p=>new URL(p,stageRoot),sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
async function verified(url,hash,signal){const r=await fetch(url,{cache:"force-cache",credentials:"same-origin",redirect:"error",signal});if(!r.ok)throw Error("Asset "+r.status+" "+url);const b=await r.arrayBuffer();if(await sha(b)!==hash)throw Error("Unpinned "+url);return b;}
function identity(){
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:!soft});
 let why=null,renderer=null,vendor=null;
 if(!gl||gl.isContextLost())why="no live WebGL2 context";
 else{const ext=gl.getExtension("WEBGL_debug_renderer_info");if(!ext)why="GPU identity unavailable";else{
  renderer=String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));vendor=String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));const s=renderer+" "+vendor;
  if(/(^|\W)(warp|swiftshader|llvmpipe|softpipe|software|basic render driver|virtualbox|svga3d|virgl)(\W|$)/i.test(s))why="software or virtual renderer: "+renderer;
  else if(!/(intel|nvidia|amd|radeon|apple|adreno|mali|powervr|tegra|qualcomm|arc|geforce)/i.test(s))why="unrecognized GPU: "+renderer;
 }}
 if(!why){const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision;if(gl.getParameter(gl.MAX_VERTEX_ATTRIBS)<13||gl.getParameter(gl.MAX_VARYING_VECTORS)<12||gl.getParameter(gl.MAX_TEXTURE_SIZE)<3695||!Number.isFinite(precision)||precision<23||!gl.getContextAttributes()?.stencil)why="exact ordered packed sky hardware capability unavailable";}
 if(why&&!(soft&&gl&&!gl.isContextLost()&&/swiftshader/i.test(renderer??"")))throw Error("HOLD: "+why);glRef=gl;instrument(gl);
 witness={physicalCandidate:!soft,correctnessOnly:soft,renderer,vendor,reason:why};return {ok:true,gl,renderer};
}
function terminal(e){if(stopped)return;stopped=true;lifetime.abort();runtime?.dispose();entryBoot?.dispose();disposeProfileExport?.();document.documentElement.classList.remove("realm-mouse");window.__NATIVE_READY=false;window.__NATIVE_ERROR=String(e);status.textContent=String(e);}
function onError(e){status.textContent=String(e);window.__NATIVE_ERROR=String(e);if(runtime?.snapshot().status==="failed")terminal(e);}
async function main(){
 const {map,manifest,b}=await runVisiblePreflight(document,async({signal,gate})=>{
  gate();identity();gate();
  const map=JSON.parse(new TextDecoder().decode(await verified(by("test/world.json"),MAP,signal)));gate();
  const b=await verified(manifestURL,MANIFEST,signal);gate();return {map,manifest:JSON.parse(new TextDecoder().decode(b)),b};
 },{signal:lifetime.signal});
 referenceBytes=new Uint8Array(b);const rows=new Map(manifest.files.map(r=>[r.destination,r]));
 const assembly=extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:true}),map,{includeFrogSource:true,observe:(_,f)=>originalFrame=f}),map);
 need(assembly.fixture.slotKeys.length===56&&assembly.fixture.excludedSlotKeys.length===4,"HOLD exact selected scope drift");
 scopeText.textContent="56 selected; held "+assembly.fixture.excludedSlotKeys.join(", ")+"; static compact qualification outside monitor/CRT supports only; no full-world or physical FPS qualification.";
 runtime=createNativeWorldRuntime({...assembly,viewAuthority:authority,
  registryFactory:o=>createNativeAssetRegistry({...o,stageRoot:stageRoot.href,manifestURL:manifestURL.href,mailboxRoot:new URL("test/mail-glyphs/",stageRoot).href,includeFrogSource:true,privateProjectionBorrow:true,privatePackedSkyRuntime:true,measureBoot:profileEnabled}),
  backendFactory({images,sizes,map,assets,hidden,onLost,deferTextureUploads=false,verifiedProjectionBorrow,retainTexture,persistentScreenSource,typedGestureProvider,frogGridPort,initialView,privatePackedSkyRuntime=false}){
   need(privatePackedSkyRuntime&&Object.keys(images).length===56&&assets.rawSkySnapshot().rawBytes===4064256&&!deferTextureUploads&&persistentScreenSource?.owns&&typedGestureProvider?.owns,"HOLD exact eager typed source");
   const gpu=createOrderedGpuBackend(canvas,images,sizes,{includeFrogSource:true,frogGridPort,preflight:()=>identity(),hidden,onLost,retainTexture,persistentScreenSource,typedGestureProvider,maxCommands:assembly.maxCommands,maxPixels:20_000_000,denseImmutableAtlas:true,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,boundedLibraryStencilMarks:true,batchedNativeStrokes:true,analyticSingleSpriteClips:true,shapeFactory:createLibraryShapeGpuProgram,maxMeshVertices:2048,enableStencilScopes:true,enableNativeSpriteShadows:true,nativeTargets:{[MONITOR_TARGET]:{width:514,height:191,stencil:false,raster:true}},depthData:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes")),privatePackedSkySource:{token:verifiedProjectionBorrow},privateResponsiveProjection:{token:verifiedProjectionBorrow,map,measurement:initialView.authority,manifestBytes:referenceBytes,fetchBytes:async p=>{
    const row=rows.get(p);need(row,"Foreign projected source request");return verified(by(p),row.sha256,lifetime.signal);
   }}});
   backend=gpu;if(!gpu.ok)return gpu;
   const a=gpu.snapshot();rawSkyRetired=assets.rawSkySnapshot();
   if(a.pages!==2||a.allocatedPixels!==17777160||a.uploads!==57||a.privateBootProjection.acceptedRawBytes!==4064256||rawSkyRetired.rawBytes!==0||!rawSkyRetired.consumed||!a.strokeBatch?.enabled||a.strokeBatch.bufferBytes!==13312||!a.analyticSingleSpriteClip.enabled||!a.persistentScreens||!a.typedGestures||!a.sharedActorTransaction||a.projectedTargets!==undefined||!gpu.capabilities.includes("native-private-packed-sky-source")||!assembly.capabilities.every(c=>gpu.capabilities.includes(c))){gpu.dispose();throw Error("HOLD exact dense packed sky atlas/capability inventory drift");}
   return {...gpu,draw(commands,projection,rects){const ok=gpu.draw(commands,projection,rects);if(ok){lastCommands=commands.slice();lastProjection=projection.slice();lastRects=rects;}return ok;}};
  },readView:()=>{throw Error("Legacy mutable view invoked");},projectPointer:(e,v)=>({point:[(e.clientX-v.left)/v.unit,(e.clientY-v.top)/v.unit],unit:v.unit}),
  reduced:()=>matchMedia("(prefers-reduced-motion: reduce)").matches,uiFactory:opts=>{hostPort=createNativeUiRuntimePort({...opts,privateMountedHost:true,resolveAsset:n=>new URL("assets/"+n,stageRoot).href});return hostPort;},profile:profileEnabled,eventProfile:profileEnabled,onError
 });
 for(const type of ["pointermove","pointerdown","pointerup","pointercancel","pointerleave","click"])canvas.addEventListener(type,e=>runtime.handlePointer(e,runtime.inputIngress.receive(e,"scene")));
 await runtime.start();const first=runtime.snapshot(),host=hostPort.privateHostSnapshot();
 need(first.status==="ready"&&!first.viewAuthority.blocked&&!first.viewAuthority.inputLocked&&host.phase==="open"&&host.finalFloor===first.viewAuthority.ingressBoundary&&host.publications===first.viewAuthority.ingressEpoch,"HOLD original final guarded owner publication");
 status.textContent="Internal native packed sky/response candidate — 56 selected, 4 held. Not a full-world or physical-qualified release.";
 if(profileEnabled){
  entryBoot.submitted(first.profiler.firstSubmissionAtMs);
  const readProfile=()=>{
   const r=runtime.snapshot(),b=backend.snapshot(),v=currentView();
   return {schema:"realm-native-profile-v3",scope:"Scoped native normal route; monotonic CPU phases and successful CPU submission proxies, no GPU elapsed time, display presentation or physical FPS",
    sourceSeal:{rendererCommit:SOURCE,entryRevision:ENTRY_REVISION,worldMapSHA256:MAP,artManifestSHA256:MANIFEST,packedSkySidecarSHA256:SIDECAR,packedSkyRawSHA256:RAW,scope:scopeText.textContent},fullWorld:r.fullWorld,releaseQualified:false,
    device:{userAgent:navigator.userAgent,gpuWitness:witness,devicePixelRatio:devicePixelRatio,visibility:document.visibilityState},
    entryBoot:entryBoot.snapshot(),profiler:r.profiler,eventProfile:r.eventProfile,scheduler:r.scheduler,
    actions:{hitActions:r.hitActions,independentMonitorActions:r.independentMonitorActions,rejectedInput:r.rejectedInput,queuedInput:r.queuedInput,revision:r.revision},
    viewport:v?{cssWidth:v.w,cssHeight:v.h,backingWidth:v.width,backingHeight:v.height,unit:v.unit,projection:v.projection}:null,
    sourceCounters:{frames:b.frames,uploads:b.uploads,uploadedPixels:b.uploadedPixels,allocatedPixels:b.allocatedPixels,pages:b.pages,calls:b.calls,geometryBytes:b.geometryBytes,bootCount:r.bootCount,recoveryCount:r.recoveryCount,persistentScreens:b.persistentScreens??null,typedGestures:b.typedGestures??null,sharedActorTransaction:b.sharedActorTransaction??null,nativeSpriteShadows:b.nativeSpriteShadows??null,strokeBatch:b.strokeBatch??null,analyticSingleSpriteClip:b.analyticSingleSpriteClip??null,privateBootProjection:b.privateBootProjection??null,privateResponsiveAtlas:b.privateResponsiveAtlas??null,packedSky:b.packedSky??null,rawSkyRetired,assetRegistry:r.assetRegistry},
    authority:{status:r.status,blocked:r.viewAuthority.blocked,inputLocked:r.viewAuthority.inputLocked,committedEpoch:r.viewAuthority.ingressEpoch,finalFloor:r.viewAuthority.ingressBoundary,hostPhase:hostPort.privateHostSnapshot().phase,hostPublications:hostPort.privateHostSnapshot().publications},
    memoryEstimate:{scope:"nominal allocated source textures and RGBA drawing buffer; not measured VRAM, physical RAM, or total browser footprint",rgbaAtlasBytes:b.allocatedPixels*4,rgbaDrawingBufferBytes:canvas.width*canvas.height*4,depthAlphaPixels:b.depth?.allocatedAlphaPixels??null,avatarScratchPixels:b.depth?.avatarScratchPixels??null,strokeBufferBytes:b.strokeBatch?.bufferBytes??null,persistentScreenRgbaBytes:(b.persistentScreens?.allocatedPixels??0)*4,typedGestureRgbaBytes:(b.typedGestures?.residentPixels??0)*4,retainedMonitorBitmapRgbaBytes:(r.assetRegistry?.retainedBitmapPixels??0)*4}};
  };
  Object.defineProperty(window,"__nativeWorldProfile",{value:readProfile});disposeProfileExport=mountNativeProfileExport(document,readProfile);
 }
 window.__FROG=Object.freeze({evidence:()=>({witness,runtime:runtime.snapshot(),backend:backend.snapshot(),view:currentView(),state:originalFrame?.state.animals.frog,phase:originalFrame?.state.time,flight:originalFrame?.slots["effect:frog-flight"].commands.length,splash:originalFrame?.slots["effect:frog-splash"].commands.length}),
  probe:()=>{
   need(soft&&!document.hidden&&originalFrame.state.animals.frog.active&&gridTexture&&gridCanvas?.width===220,"current active source grid");
   const actual=readGrid(),phase=originalFrame.state.animals.frog.phase;
   const oracle=document.createElement("canvas");oracle.width=220;oracle.height=170;const g=oracle.getContext("2d");g.setTransform(2,0,0,2,0,0);drawPondFrogFlight(g,phase,worldPaintHelpers(g));
   const previous=gridCanvas,tex=gridTexture;uploadGrid(oracle);const reference=readGrid();uploadGrid(previous);gridCanvas=previous;gridTexture=tex;
   let peak=0,alphaPeak=0,changed=0,opaque=0;for(let i=0;i<actual.length;i++){const d=Math.abs(actual[i]-reference[i]);peak=Math.max(peak,d);changed+=Number(d>0);if(i%4===3){alphaPeak=Math.max(alphaPeak,d);opaque+=Number(reference[i]>0);}}
   return {peak,alphaPeak,changed,visibleSourcePixels:opaque,phase};
  },
  background:()=>{need(soft&&originalFrame.state.animals.frog.active&&gridTexture,"diagnostic active frog only");uploadGrid(new Uint8Array(220*170*4));need(backend.draw(lastCommands,lastProjection,lastRects)===true,"exact matched same-frame no-frog background");},
  original:()=>{need(soft&&!legacyCanvas&&originalFrame.state.animals.frog.active,"diagnostic original CSS plane");const v=currentView(),c=document.createElement("canvas");c.width=220;c.height=170;c.id="original-frog";Object.assign(c.style,{display:"block",position:"fixed",pointerEvents:"none",zIndex:"500",left:(v.left+349*v.unit)+"px",top:(v.top+526*v.unit)+"px",width:(110*v.unit)+"px",height:(85*v.unit)+"px"});const g=c.getContext("2d");g.setTransform(2,0,0,2,0,0);drawPondFrogFlight(g,originalFrame.state.animals.frog.phase,worldPaintHelpers(g));document.body.append(c);legacyCanvas=c;},
  restore:()=>{need(soft&&gridCanvas?.width===220,"exact active originally uploaded grid");legacyCanvas?.remove();legacyCanvas=null;const original=gridCanvas;uploadGrid(original);need(backend.draw(lastCommands,lastProjection,lastRects)===true,"same-frame native frog restored");}
 });
 window.__NATIVE_READY=true;
}
function uploadGrid(source){const gl=glRef;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,gridTexture);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);if(source instanceof Uint8Array)gl.texSubImage2D(gl.TEXTURE_2D,0,1500,2505,220,170,gl.RGBA,gl.UNSIGNED_BYTE,source);else gl.texSubImage2D(gl.TEXTURE_2D,0,1500,2505,gl.RGBA,gl.UNSIGNED_BYTE,source);need(gl.getError()===gl.NO_ERROR,"diagnostic original grid upload");}
function readGrid(){const gl=glRef,a=new Uint8Array(220*170*4),f=gl.createFramebuffer();try{gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,gridTexture,0);need(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"actual source atlas framebuffer");gl.readPixels(1500,2505,220,170,gl.RGBA,gl.UNSIGNED_BYTE,a);need(gl.getError()===gl.NO_ERROR,"grid readback");return a;}finally{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(f);}}
main().catch(terminal);
