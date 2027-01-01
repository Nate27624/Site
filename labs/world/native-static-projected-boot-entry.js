import {extendNativeOriginalAmbientAssembly} from "./native-original-ambient.js";
import {extendNativePondAssembly} from "./native-pond-assembly.js";
import {createMultiRegionAssembly} from "./native-multi-region.js";
import {createNativeUiRuntimePort} from "./native-ui-runtime-port.js";
import {createCombinedProjectedLoungeSpecs,COMBINED_PROJECTED_LOUNGE_LIMITS} from "./native-projected-lounge-catalog.js";
import {runVisiblePreflight} from "./native-visible-preflight.js";
import {createNativeWorldRuntime} from "./native-world-runtime.js";
import {createNativeAssetRegistry} from "./native-asset-registry.js";
import {createLibraryShapeGpuProgram} from "./gpu-library-provider.js";
import {createOrderedGpuBackend} from "./gpu-packed-backend.js";
import {prepareDepthOcclusion} from "./depth-occlusion.js";
import {measurePrivateBootView,createPrivateBootViewGuard} from "./native-static-projected-boot.js";
const MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630";
const qp=new URLSearchParams(location.search),mode=qp.get("mode"),software=qp.get("softwareCorrectness")==="1";
if(!["127.0.0.1","localhost","::1","[::1]"].includes(location.hostname)||qp.get("diagnostic")!=="1"||!["projected","linear"].includes(mode))throw Error("Loopback private boot diagnostic only");
let runtime,backend,witness,stopped=false;
const canvas=document.querySelector("canvas"),status=document.querySelector("#status"),scopeText=document.querySelector("#scope"),lifetime=new AbortController();
function stop(error){
 if(stopped)return;stopped=true;lifetime.abort();runtime?.dispose();document.documentElement.classList.remove("realm-mouse");window.__NATIVE_READY=false;window.__NATIVE_ERROR=String(error);status.textContent=String(error);
}
function measure(){
 const q=window.visualViewport,visual=q?[q.width,q.height,q.scale,q.offsetLeft,q.offsetTop]:[innerWidth,innerHeight,1,0,0];
 return measurePrivateBootView({w:innerWidth,h:innerHeight,dpr:devicePixelRatio,visual});
}
// Pin measured layout before source fetch/decode or any room owner exists.
const guard=createPrivateBootViewGuard({measure,stop}),view=guard.initial.view;
canvas.width=view.width;canvas.height=view.height;
const recheck=()=>guard.check();
window.addEventListener("resize",recheck,{capture:true});window.addEventListener("orientationchange",recheck,{capture:true});window.visualViewport?.addEventListener("resize",recheck,{capture:true});window.visualViewport?.addEventListener("scroll",recheck,{capture:true});
matchMedia("(resolution: "+guard.initial.dpr+"dppx)").addEventListener("change",recheck,{capture:true});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)recheck();},{capture:true});
canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();stop(Error("Private boot context lost; reload required"));},{capture:true});
for(const type of ["pointerdown","pointerup","pointermove","pointercancel","click","keydown","keyup","touchstart","touchend"])
 document.addEventListener(type,e=>{if(!guard.allowInput()||stopped){e.preventDefault();e.stopImmediatePropagation();}},{capture:true,passive:false});
window.addEventListener("pagehide",()=>{lifetime.abort();runtime?.dispose();},{once:true});
const stageRoot=new URL("../",location.href),manifestURL=new URL("frozen-art-manifest.json",stageRoot);
const by=p=>new URL(p,stageRoot),sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
async function verified(url,hash,signal){const r=await fetch(url,{cache:"force-cache",credentials:"same-origin",redirect:"error",signal});if(!r.ok)throw Error("Asset "+r.status+" "+url);const b=await r.arrayBuffer();if(await sha(b)!==hash)throw Error("Unpinned "+url);return b;}
function identity(){
 guard.read();const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:!software});
 let why=null,renderer=null,vendor=null;
 if(!gl||gl.isContextLost())why="no live WebGL2 context";
 else{const e=gl.getExtension("WEBGL_debug_renderer_info");if(!e)why="GPU identity unavailable";else{
  renderer=String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL));vendor=String(gl.getParameter(e.UNMASKED_VENDOR_WEBGL));const s=renderer+" "+vendor;
  const nonphysical=/(^|\W)(warp|swiftshader|llvmpipe|softpipe|software|basic render driver|virtualbox|svga3d|virgl)(\W|$)/i.test(s);
  if(nonphysical&&!software)why="software or virtual renderer: "+renderer;
  else if(!nonphysical&&!/(intel|nvidia|amd|radeon|apple|adreno|mali|powervr|tegra|qualcomm|arc|geforce)/i.test(s))why="unrecognized GPU: "+renderer;
 }}
 if(!why&&(gl.getParameter(gl.MAX_VERTEX_ATTRIBS)<13||gl.getParameter(gl.MAX_VARYING_VECTORS)<12))why="ordered stroke batch accelerator unavailable";
 if(why)throw Error("HOLD: "+why);
 witness={physicalCandidate:!software,correctnessOnly:software,renderer,vendor};
 return {ok:true,gl,renderer};
}
async function main(){
 const {map,manifest}=await runVisiblePreflight(document,async({signal,gate})=>{
  gate();guard.read();identity();gate();
  const map=JSON.parse(new TextDecoder().decode(await verified(by("test/world.json"),MAP,signal)));
  gate();guard.read();const manifest=JSON.parse(new TextDecoder().decode(await verified(manifestURL,MANIFEST,signal)));gate();guard.read();return {map,manifest};
 },{signal:lifetime.signal});
 const assembly=extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true}),map),map);
 scopeText.textContent=assembly.fixture.effects.join(", ")+"; held "+assembly.fixture.excludedSlotKeys.join(", ")+"; private initial-layout visual diagnostic only. Resize requires reload.";
 runtime=createNativeWorldRuntime({...assembly,
  registryFactory:o=>createNativeAssetRegistry({...o,stageRoot:stageRoot.href,manifestURL:manifestURL.href,mailboxRoot:new URL("test/mail-glyphs/",stageRoot).href,privateProjectionBorrow:mode==="projected"}),
  backendFactory({images,sizes,map,assets,hidden,onLost,deferTextureUploads=false,verifiedProjectionBorrow}){
   guard.read();need(!deferTextureUploads,"private eager source borrow only");
   const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>identity(),hidden,onLost,deferTextureUploads,maxCommands:assembly.maxCommands,maxPixels:20_000_000,denseImmutableAtlas:true,denseImmutableBlossom:true,boundedLibraryStencilMarks:true,batchedNativeStrokes:true,shapeFactory:createLibraryShapeGpuProgram,maxMeshVertices:2048,enableStencilScopes:true,enableNativeSpriteShadows:true,projectedTargets:createCombinedProjectedLoungeSpecs(),projectedTargetLimits:COMBINED_PROJECTED_LOUNGE_LIMITS,depthData:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes")),...(mode==="projected"?{privateBootProjection:{token:verifiedProjectionBorrow,map,view}}:{})});
   backend=gpu;if(!gpu.ok)return gpu;const a=gpu.snapshot();
   if(a.pages!==2||a.allocatedPixels!==17777160||a.uploads!==54||a.strokeBatch?.enabled!==true||a.strokeBatch.bufferBytes!==13312||!assembly.capabilities.every(c=>gpu.capabilities.includes(c))||(mode==="projected"?(!a.privateBootProjection?.complete||a.privateBootProjection.firstComposeAccepted):a.uploadedPixels!==16476022||a.privateBootProjection)){
      gpu.dispose();throw Error("Private exact native inventory drift");
   }
   return {...gpu,draw(cmds,projection,rects){guard.read();return gpu.draw(cmds,projection,rects);}};
  },readView:()=>guard.read(),projectPointer:(e,v)=>({point:[(e.clientX-v.left)/v.unit,(e.clientY-v.top)/v.unit],unit:v.unit}),
  reduced:()=>matchMedia("(prefers-reduced-motion: reduce)").matches,uiFactory:opts=>createNativeUiRuntimePort({...opts,resolveAsset:n=>new URL("assets/"+n,stageRoot).href}),debugTrace:true,profile:false,
  onError:e=>stop(e)
 });
 for(const type of ["pointermove","pointerdown","pointerup","pointercancel","pointerleave","click"])canvas.addEventListener(type,e=>{if(guard.allowInput()&&!stopped)runtime.handlePointer(e);});
 await runtime.start();guard.read();need(!stopped&&runtime.snapshot().status==="ready"&&runtime.snapshot().submitted>0&&backend.snapshot().frames>0,"first real full compose not accepted");
 if(mode==="projected")need(backend.snapshot().privateBootProjection.firstComposeAccepted,"projected first compose not accepted");
 status.textContent="Private scoped initial-layout diagnostic: "+mode+". Resize requires reload. Not a responsive release.";
 window.__NATIVE_BOOT_DIAG=Object.freeze({snapshot:()=>({mode,view,viewGuard:guard.snapshot(),runtime:runtime.snapshot(),backend:backend.snapshot(),witness,sourceManifest:MANIFEST,fullWorld:false,releaseQualified:false})});
 window.__NATIVE_READY=true;
}
const need=(ok,m)=>{if(!ok)throw Error(m);};
main().catch(stop);
