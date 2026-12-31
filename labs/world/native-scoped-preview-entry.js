// Normal-only scoped native preview. No test oracle, manual scheduler, diagnostic readback,
// or software-renderer bypass. The exact coherent engine owns one real RAF, one player,
// the original UI island and bounded source-authored projected cat hand targets.
import {createMultiRegionAssembly} from "./native-multi-region.js";
import {createNativeUiRuntimePort} from "./native-ui-runtime-port.js";
import {createNativeEntryBootClock,mountNativeProfileExport} from "./native-entry-profile.js";
import {createProjectedCatSpecs} from "./native-projected-cat.js";
import {PROJECTED_TARGET_LIMITS} from "./native-projected-actor-owner.js";
import {runVisiblePreflight} from "./native-visible-preflight.js";
import {createNativeWorldRuntime} from "./native-world-runtime.js";
import {createNativeAssetRegistry} from "./native-asset-registry.js";
import {createOrderedGpuBackend} from "./gpu-packed-backend.js";
import {prepareDepthOcclusion} from "./depth-occlusion.js";
const MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630";
const profileEnabled=new URLSearchParams(location.search).get("profile")==="1";
const entryBoot=profileEnabled?createNativeEntryBootClock(document):null;
const canvas=document.querySelector("canvas"),status=document.querySelector("#status"),scopeText=document.querySelector("#scope");
let runtime,view,backend,witness,disposeProfileExport=null;
const stageRoot=new URL("./",location.href),manifestURL=new URL("frozen-art-manifest.json",stageRoot);
const by=p=>new URL(p,stageRoot);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
async function verified(url,hash,signal){
 const r=await fetch(url,{cache:"force-cache",credentials:"same-origin",redirect:"error",signal});
 if(!r.ok)throw Error("Asset "+r.status+" "+url);const b=await r.arrayBuffer();
 if(await sha(b)!==hash)throw Error("Unpinned "+url);return b;
}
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
 if(why)throw Error("HOLD: "+why);
 witness=Object.freeze({physicalCandidate:true,correctnessOnly:false,renderer,vendor,reason:null});
 return {ok:true,gl,renderer};
}
function fail(e){
 entryBoot?.dispose();status.dataset.state="held";status.textContent=String(e);console.error(e);
}
const preflightLifetime=new AbortController();
window.addEventListener("pagehide",()=>{preflightLifetime.abort();entryBoot?.dispose();disposeProfileExport?.();},{once:true});
async function main(){
 const {map,manifest}=await runVisiblePreflight(document,async({signal,gate})=>{
  gate();size();identity(); // strict actual GPU identification BEFORE art loading or runtime creation
  gate();const map=JSON.parse(new TextDecoder().decode(await verified(by("test/world.json"),MAP,signal)));
  gate();const manifest=JSON.parse(new TextDecoder().decode(await verified(manifestURL,MANIFEST,signal)));
  gate();return {map,manifest};
 },{signal:preflightLifetime.signal});
 // Fixed coherent scoped source, no alternate platform renderer and no missing-slot substitution.
 const assembly=createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true});
 if(assembly.fixture.slotKeys.length!==37||assembly.fixture.excludedSlotKeys.length!==23)throw Error("HOLD: exact scoped source inventory changed");
 scopeText.textContent="Held 23 source slots: "+assembly.fixture.excludedSlotKeys.join(", ");
 runtime=createNativeWorldRuntime({...assembly,
  registryFactory:o=>createNativeAssetRegistry({...o,stageRoot:stageRoot.href,manifestURL:manifestURL.href,mailboxRoot:new URL("test/mail-glyphs/",stageRoot).href}),
  backendFactory({images,sizes,map,assets,hidden,onLost}){
   const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>identity(),hidden,onLost,maxCommands:assembly.maxCommands,maxPixels:18_000_000,projectedTargets:createProjectedCatSpecs(),projectedTargetLimits:PROJECTED_TARGET_LIMITS,depthData:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes"))});
   backend=gpu;return gpu;
  },
  readView:size,projectPointer:(e,v)=>({point:[(e.clientX-v.left)/v.unit,(e.clientY-v.top)/v.unit],unit:v.unit}),
  reduced:()=>matchMedia("(prefers-reduced-motion: reduce)").matches,
  uiFactory:opts=>createNativeUiRuntimePort({...opts,resolveAsset:n=>new URL("assets/"+n,stageRoot).href}),
  profile:profileEnabled,onError:fail
 });
 for(const type of ["pointermove","pointerdown","pointerup","pointercancel","pointerleave","click"])canvas.addEventListener(type,e=>runtime.handlePointer(e));
 window.addEventListener("resize",()=>runtime.invalidateView());canvas.addEventListener("webglcontextrestored",e=>runtime.restoreContext(e));window.addEventListener("pagehide",()=>runtime.dispose(),{once:true});
 await runtime.start();
 status.dataset.state="ready";status.textContent="Experimental native preview — 37/60 original source slots";
 if(profileEnabled){
  const first=runtime.snapshot().profiler;entryBoot.submitted(first.firstSubmissionAtMs);
  const readProfile=()=>{
   const r=runtime.snapshot(),b=backend.snapshot(),v=view;
   return {schema:"realm-native-profile-v2",scope:"Scoped native normal route, JavaScript/CPU successful submissions only; no physical scanout or GPU duration",
    sourceSeal:{worldMapSHA256:MAP,artManifestSHA256:MANIFEST,sourceScope:scopeText.textContent,selectedSlots:37,heldSlots:23},fullWorld:false,releaseQualified:false,
    device:{userAgent:navigator.userAgent,gpuWitness:witness,devicePixelRatio:devicePixelRatio,visibility:document.visibilityState},
    entryBoot:entryBoot.snapshot(),profiler:r.profiler,scheduler:r.scheduler,
    actions:{hitActions:r.hitActions,rejectedInput:r.rejectedInput,queuedInput:r.queuedInput,revision:r.revision},
    viewport:{cssWidth:v.w,cssHeight:v.h,backingWidth:v.width,backingHeight:v.height,unit:v.unit,projection:v.projection},
    sourceCounters:{frames:b.frames,uploads:b.uploads,uploadedPixels:b.uploadedPixels,allocatedPixels:b.allocatedPixels,pages:b.pages,calls:b.calls,geometryBytes:b.geometryBytes,bootCount:r.bootCount,recoveryCount:r.recoveryCount,nativeTargets:b.nativeTargets??null,projectedTargets:b.projectedTargets??null},
    memoryEstimate:{scope:"nominal allocated source textures and RGBA drawing buffer; not measured VRAM, physical RAM, or total browser footprint",rgbaAtlasBytes:b.allocatedPixels*4,rgbaDrawingBufferBytes:v.width*v.height*4,depthAlphaPixels:b.depth?.allocatedAlphaPixels??null,avatarScratchPixels:b.depth?.avatarScratchPixels??null}};
  };
  Object.defineProperty(window,"__nativeWorldProfile",{value:readProfile});
  disposeProfileExport=mountNativeProfileExport(document,readProfile);
 }
}
main().catch(fail);
