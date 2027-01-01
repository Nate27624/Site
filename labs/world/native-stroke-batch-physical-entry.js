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
const MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630";
const SOURCE="a29d574c1340358e03da06d98ae3efa1ff2ace76",ENTRY_REVISION="dense53-typed-wii-screens-stroke-analytic-clip-normal-2027-01-01";
const qp=new URLSearchParams(location.search),profileEnabled=qp.get("profile")==="1",entryBoot=profileEnabled?createNativeEntryBootClock(document):null;
let disposeProfileExport=null,runtime,view,backend,witness,adoptedGL,fullDrawChecks=0,fullDrawErrors=[];
const canvas=document.querySelector("canvas"),status=document.querySelector("#status"),scopeText=document.querySelector("#scope");
const stageRoot=new URL("../",location.href),manifestURL=new URL("frozen-art-manifest.json",stageRoot);
const by=(p)=>new URL(p,stageRoot);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
async function verified(url,hash,signal){const r=await fetch(url,{cache:"force-cache",credentials:"same-origin",redirect:"error",signal});if(!r.ok)throw Error("Asset "+r.status+" "+url);const b=await r.arrayBuffer();if(await sha(b)!==hash)throw Error("Unpinned "+url);return b;}
function size(){
 const w=innerWidth,h=innerHeight,density=Math.min(devicePixelRatio,Math.sqrt(2100000/Math.max(1,w*h))),width=Math.max(1,Math.floor(w*density)),height=Math.max(1,Math.floor(h*density)),unit=Math.min((w-2*Math.min(26,Math.max(8,w*.012)))/1344,h/862),left=(w-1344*unit)/2,top=(h-756*unit)/2;
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
 view={w,h,width,height,unit,left,top,skyScale:Math.max(w/1344,h/756)/unit,projection:[width/w*unit,height/h*unit,width/w*left,height/h*top],rects:[[0,0,width,height]]};return view;
}
function identity(){
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:true});
 let why=null,renderer=null,vendor=null;
 if(!gl||gl.isContextLost())why="no live WebGL2 context";
 else{const e=gl.getExtension("WEBGL_debug_renderer_info");if(!e)why="GPU identity unavailable";else{
  renderer=String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL));vendor=String(gl.getParameter(e.UNMASKED_VENDOR_WEBGL));const s=renderer+" "+vendor;
  if(/(^|\W)(warp|swiftshader|llvmpipe|softpipe|software|basic render driver|virtualbox|svga3d|virgl)(\W|$)/i.test(s))why="software or virtual renderer: "+renderer;
  else if(!/(intel|nvidia|amd|radeon|apple|adreno|mali|powervr|tegra|qualcomm|arc|geforce)/i.test(s))why="unrecognized GPU: "+renderer;
 }}
 if(!why&&(gl.getParameter(gl.MAX_VERTEX_ATTRIBS)<13||gl.getParameter(gl.MAX_VARYING_VECTORS)<12))why="ordered stroke batch hardware capability unavailable";
 if(why)throw Error("HOLD: "+why);
 adoptedGL=gl;witness={physicalCandidate:true,correctnessOnly:false,renderer,vendor,reason:why};
 return {ok:true,gl,renderer:renderer??"unknown"};
}
const preflightLifetime=new AbortController();
window.addEventListener("pagehide",()=>{preflightLifetime.abort();entryBoot?.dispose();disposeProfileExport?.();},{once:true});
async function main(){
 const {map,manifest}=await runVisiblePreflight(document,async({signal,gate})=>{
   gate();size();identity(); // reject software, unknown or unavailable hardware before any art fetch or decode
   gate();const map=JSON.parse(new TextDecoder().decode(await verified(by("test/world.json"),MAP,signal)));
   gate();const manifest=JSON.parse(new TextDecoder().decode(await verified(manifestURL,MANIFEST,signal)));
   gate();return {map,manifest};
 },{signal:preflightLifetime.signal});
 const assembly=extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:true}),map),map);
 if(assembly.fixture.slotKeys.length!==53||assembly.fixture.excludedSlotKeys.length!==7)throw Error("HOLD exact selected scope drift");
 scopeText.textContent=assembly.fixture.effects.join(", ")+"; held "+assembly.fixture.excludedSlotKeys.join(", ")+"; original static tree locator/depth restored, ordered stroke batches, analytic sprite clip leaf scopes and original typed TV/Wii and monitor source enabled; strict monitor contextual visual sampling remains held; native cursor fallback at unresolved other locator/depth overlap, dynamic lab-bench depth, or outside map.";
 runtime=createNativeWorldRuntime({...assembly,registryFactory:o=>createNativeAssetRegistry({...o,stageRoot:stageRoot.href,manifestURL:manifestURL.href,mailboxRoot:new URL("test/mail-glyphs/",stageRoot).href}),
  backendFactory({images,sizes,map,assets,hidden,onLost,deferTextureUploads=false,retainTexture,persistentScreenSource,typedGestureProvider}){
   const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>identity(),hidden,onLost,deferTextureUploads,retainTexture,persistentScreenSource,typedGestureProvider,maxCommands:assembly.maxCommands,maxPixels:20_000_000,denseImmutableAtlas:true,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,nativeTargets:{"desk-monitors-target":{width:514,height:191,raster:true,stencil:false}},boundedLibraryStencilMarks:true,batchedNativeStrokes:true,analyticSingleSpriteClips:true,shapeFactory:createLibraryShapeGpuProgram,maxMeshVertices:2048,enableStencilScopes:true,enableNativeSpriteShadows:true,depthData:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes"))});backend=gpu;
   if(gpu.ok){const a=gpu.snapshot();if(a.pages!==2||a.allocatedPixels!==17777160||a.uploads!==55||a.uploadedPixels!==16697299||!a.persistentScreens||!a.typedGestures||!a.sharedActorTransaction||a.projectedTargets!==undefined||a.strokeBatch?.enabled!==true||a.strokeBatch.bufferBytes!==13312||a.analyticSingleSpriteClip?.enabled!==true){gpu.dispose();throw Error("HOLD exact dense immutable atlas, stroke or analytic clip ABI");}}
   if(!gpu.ok)return gpu;
   if(!assembly.capabilities.every(c=>gpu.capabilities.includes(c))){gpu.dispose();throw Error("Missing native backend capability");}
   // The optional backend may use the stock program if trial compilation or
   // uniform ABI admission fails. A normal analytic candidate refuses that
   // downgrade before a frame. Atlas allocation preceded trial compilation;
   // only the early hardware identity HOLD is guaranteed zero artwork work.
   // A queued GL error at final backend initialization is always fatal.
   const gl=adoptedGL;
   return {...gpu,draw(commands,projection,rects){const ok=gpu.draw(commands,projection,rects);if(ok){const error=gl.getError(),lost=gl.isContextLost();fullDrawChecks++;if(error!==gl.NO_ERROR||lost){fullDrawErrors.push({error,lost});throw Error("HOLD full authoritative draw GL failure");}}return ok;}};
  },readView:size,projectPointer:(e,v)=>({point:[(e.clientX-v.left)/v.unit,(e.clientY-v.top)/v.unit],unit:v.unit}),
  reduced:()=>matchMedia("(prefers-reduced-motion: reduce)").matches,
  uiFactory:opts=>createNativeUiRuntimePort({...opts,resolveAsset:n=>new URL("assets/"+n,stageRoot).href}),profile:profileEnabled,
  onError:e=>{status.textContent=String(e);window.__NATIVE_READY=false;window.__NATIVE_ERROR=String(e);disposeProfileExport?.();}
 });
 for(const type of ["pointermove","pointerdown","pointerup","pointercancel","pointerleave","click"])canvas.addEventListener(type,e=>runtime.handlePointer(e));
 window.addEventListener("resize",()=>runtime.invalidateView());canvas.addEventListener("webglcontextrestored",e=>runtime.restoreContext(e));window.addEventListener("pagehide",()=>runtime.dispose(),{once:true});
 await runtime.start();status.textContent="Internal native candidate — 53 supported slots; 7 held. Not a full-world or visual-qualified release.";
 if(profileEnabled){
  const first=runtime.snapshot().profiler;entryBoot.submitted(first.firstSubmissionAtMs);
  const readProfile=()=>{
   const r=runtime.snapshot(),b=backend.snapshot(),v=view;
   return {schema:"realm-native-profile-v2",scope:"Scoped native normal route, JavaScript/CPU successful submissions only; no physical scanout or GPU duration",
    sourceSeal:{rendererCommit:SOURCE,entryRevision:ENTRY_REVISION,worldMapSHA256:MAP,artManifestSHA256:MANIFEST,scope:scopeText.textContent},fullWorld:r.fullWorld,releaseQualified:false,
    device:{userAgent:navigator.userAgent,gpuWitness:witness,devicePixelRatio:devicePixelRatio,visibility:document.visibilityState},
    entryBoot:entryBoot.snapshot(),profiler:r.profiler,scheduler:r.scheduler,
    actions:{hitActions:r.hitActions,independentMonitorActions:r.independentMonitorActions,rejectedInput:r.rejectedInput,queuedInput:r.queuedInput,revision:r.revision},
    viewport:{cssWidth:v.w,cssHeight:v.h,backingWidth:v.width,backingHeight:v.height,unit:v.unit,projection:v.projection},
    sourceCounters:{frames:b.frames,uploads:b.uploads,uploadedPixels:b.uploadedPixels,allocatedPixels:b.allocatedPixels,pages:b.pages,calls:b.calls,geometryBytes:b.geometryBytes,bootCount:r.bootCount,recoveryCount:r.recoveryCount,persistentScreens:b.persistentScreens??null,typedGestures:b.typedGestures??null,sharedActorTransaction:b.sharedActorTransaction??null,nativeSpriteShadows:b.nativeSpriteShadows??null,strokeBatch:b.strokeBatch??null,analyticSingleSpriteClip:b.analyticSingleSpriteClip??null,fullDrawChecks,fullDrawErrors:fullDrawErrors.slice()},
    memoryEstimate:{scope:"nominal allocated source textures and RGBA drawing buffer; not measured VRAM, physical RAM, or total browser footprint",rgbaAtlasBytes:b.allocatedPixels*4,rgbaDrawingBufferBytes:v.width*v.height*4,depthAlphaPixels:b.depth?.allocatedAlphaPixels??null,avatarScratchPixels:b.depth?.avatarScratchPixels??null,strokeBufferBytes:b.strokeBatch?.bufferBytes??null,persistentScreenRgbaBytes:(b.persistentScreens?.allocatedPixels??0)*4,typedGestureRgbaBytes:(b.typedGestures?.residentPixels??0)*4,retainedMonitorBitmapRgbaBytes:(r.assetRegistry?.retainedBitmapPixels??0)*4}};
  };
  Object.defineProperty(window,"__nativeWorldProfile",{value:readProfile});
  disposeProfileExport=mountNativeProfileExport(document,readProfile);
 }

window.__NATIVE_READY=true;
}
main().catch(e=>{entryBoot?.dispose();status.textContent=String(e);window.__NATIVE_ERROR=String(e);console.error(e);});
