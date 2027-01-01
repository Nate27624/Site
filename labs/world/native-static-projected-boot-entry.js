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
import {createViewportPlateCache} from "./viewport-plate-cache.js";
import {NATIVE_PLATES,NATIVE_ASSET_ALIASES} from "./native-asset-contract.js";
import {measurePrivateBootView,createPrivateBootViewGuard} from "./native-static-projected-boot.js";
const MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630";
const qp=new URLSearchParams(location.search),mode=qp.get("mode"),software=qp.get("softwareCorrectness")==="1";
if(!["127.0.0.1","localhost","::1","[::1]"].includes(location.hostname)||qp.get("diagnostic")!=="1"||!["projected","linear"].includes(mode))throw Error("Loopback private boot diagnostic only");
let runtime,backend,witness,stopped=false,firstCapture=null,pendingCapture=null,lastCapture=null,lastDrawCommands=null,referenceManifest=null,referenceMap=null,bootStarted=performance.now(),readyAt=null,diagnosticFrames=0;
const canvas=document.querySelector("canvas"),status=document.querySelector("#status"),scopeText=document.querySelector("#scope"),lifetime=new AbortController();
let heldClock=null;
function stop(error){
 if(stopped)return;stopped=true;lifetime.abort();runtime?.dispose();heldClock?.stop();document.documentElement.classList.remove("realm-mouse");window.__NATIVE_READY=false;window.__NATIVE_ERROR=String(error);status.textContent=String(error);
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
window.addEventListener("pagehide",()=>{lifetime.abort();runtime?.dispose();heldClock?.stop();},{once:true});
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
// Actual browser RAF submissions, explicitly held between diagnostic captures.
// The original scheduler still owns simulation/visibility and cancels its
// pending callback on park; only diagnostic permit count and timestamp
// sequence are controlled. This cannot be interpreted as hardware FPS.
function heldDiagnosticRaf(){
 let pending=null,next=0,scheduled=null,budget=1,logical=performance.now(),callbacks=0,permitResolve=null,stoppedClock=false;
 function finish(){if(permitResolve&&(budget===0||(!pending&&scheduled===null)||document.hidden||stoppedClock)){const r=permitResolve;permitResolve=null;budget=0;r({callbacks,pending:!!pending,scheduled:scheduled!==null});}}
 function arm(){
  if(stoppedClock||document.hidden||scheduled!==null||!pending||budget<=0){finish();return;}
  const p=pending;
  scheduled=requestAnimationFrame(()=>{
   scheduled=null;if(stoppedClock||document.hidden||pending!==p){finish();return;}
   pending=null;budget--;logical+=1000/60+.001;callbacks++;
   p.fn(logical);arm();finish();
  });
 }
 return Object.freeze({request(fn){need(!pending,"duplicate controlled pending callback");const id=++next;pending={fn,id};arm();return id;},
  cancel(id){if(pending?.id!==id)return;pending=null;if(scheduled!==null){cancelAnimationFrame(scheduled);scheduled=null;}if(document.hidden||stoppedClock)budget=0;finish();},
  permit(n){need(!stoppedClock&&!document.hidden&&Number.isSafeInteger(n)&&n>=1&&n<=20&&!permitResolve&&budget===0,"invalid controlled frame permit");
   return new Promise(resolve=>{permitResolve=resolve;budget=n;arm();finish();});
  },
  stop(){stoppedClock=true;budget=0;pending=null;if(scheduled!==null){cancelAnimationFrame(scheduled);scheduled=null;}finish();},
  snapshot:()=>({callbacks,pending:!!pending,nativeScheduled:scheduled!==null,budget,stopped:stoppedClock,controlledDiagnostic:true})});
}

async function main(){
 const {map,manifest}=await runVisiblePreflight(document,async({signal,gate})=>{
  gate();guard.read();identity();gate();
  const map=JSON.parse(new TextDecoder().decode(await verified(by("test/world.json"),MAP,signal)));
  gate();guard.read();const manifest=JSON.parse(new TextDecoder().decode(await verified(manifestURL,MANIFEST,signal)));gate();guard.read();return {map,manifest};
 },{signal:lifetime.signal});
 referenceManifest=manifest;referenceMap=map;heldClock=heldDiagnosticRaf();
 const assembly=extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true}),map),map);
 scopeText.textContent=assembly.fixture.effects.join(", ")+"; held "+assembly.fixture.excludedSlotKeys.join(", ")+"; private initial-layout visual diagnostic only. Resize requires reload.";
 runtime=createNativeWorldRuntime({...assembly,
  registryFactory:o=>createNativeAssetRegistry({...o,stageRoot:stageRoot.href,manifestURL:manifestURL.href,mailboxRoot:new URL("test/mail-glyphs/",stageRoot).href,privateProjectionBorrow:mode==="projected",measureBoot:true}),
  backendFactory({images,sizes,map,assets,hidden,onLost,deferTextureUploads=false,verifiedProjectionBorrow}){
   guard.read();need(!deferTextureUploads,"private eager source borrow only");
   const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>identity(),hidden,onLost,deferTextureUploads,maxCommands:assembly.maxCommands,maxPixels:20_000_000,denseImmutableAtlas:true,denseImmutableBlossom:true,boundedLibraryStencilMarks:true,batchedNativeStrokes:true,shapeFactory:createLibraryShapeGpuProgram,maxMeshVertices:2048,enableStencilScopes:true,enableNativeSpriteShadows:true,projectedTargets:createCombinedProjectedLoungeSpecs(),projectedTargetLimits:COMBINED_PROJECTED_LOUNGE_LIMITS,depthData:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes")),...(mode==="projected"?{privateBootProjection:{token:verifiedProjectionBorrow,map,view}}:{})});
   backend=gpu;if(!gpu.ok)return gpu;const a=gpu.snapshot();
   if(a.pages!==2||a.allocatedPixels!==17777160||a.uploads!==54||a.strokeBatch?.enabled!==true||a.strokeBatch.bufferBytes!==13312||!assembly.capabilities.every(c=>gpu.capabilities.includes(c))||(mode==="projected"?(!a.privateBootProjection?.complete||a.privateBootProjection.firstComposeAccepted):a.uploadedPixels!==16476022||a.privateBootProjection)){
      gpu.dispose();throw Error("Private exact native inventory drift");
   }
   return {...gpu,draw(cmds,projection,rects){
    guard.read();const ok=gpu.draw(cmds,projection,rects);
    if(ok&&(!firstCapture||pendingCapture)){
      const cap=captureFrame(cmds);lastDrawCommands=cmds.slice();lastCapture=cap;if(!firstCapture)firstCapture=cap;
      if(pendingCapture){const p=pendingCapture;pendingCapture=null;queueMicrotask(()=>p(cap));}
    }
    return ok;
   }};
  },readView:()=>guard.read(),projectPointer:(e,v)=>({point:[(e.clientX-v.left)/v.unit,(e.clientY-v.top)/v.unit],unit:v.unit}),
  request:heldClock.request,cancel:heldClock.cancel,reduced:()=>matchMedia("(prefers-reduced-motion: reduce)").matches,uiFactory:opts=>createNativeUiRuntimePort({...opts,resolveAsset:n=>new URL("assets/"+n,stageRoot).href}),debugTrace:true,profile:false,
  onError:e=>stop(e)
 });
 for(const type of ["pointermove","pointerdown","pointerup","pointercancel","pointerleave","click"])canvas.addEventListener(type,e=>{if(guard.allowInput()&&!stopped)runtime.handlePointer(e);});
 await runtime.start();guard.read();need(!stopped&&runtime.snapshot().status==="ready"&&runtime.snapshot().submitted>0&&backend.snapshot().frames>0,"first real full compose not accepted");
 if(mode==="projected")need(backend.snapshot().privateBootProjection.firstComposeAccepted,"projected first compose not accepted");
 readyAt=performance.now();
 status.textContent="Private scoped initial-layout diagnostic: "+mode+". Resize requires reload. Not a responsive release.";
 window.__NATIVE_BOOT_DIAG=Object.freeze({snapshot,first:()=>firstCapture,capture:()=>new Promise((resolve,reject)=>{
   if(stopped||document.hidden||pendingCapture){reject(Error("capture unavailable"));return;}
   const timer=setTimeout(()=>{pendingCapture=null;reject(Error("capture timed out"));},5000);
   pendingCapture=cap=>{clearTimeout(timer);resolve(cap);};runtime.invalidateView();heldClock.permit(1).catch(reject);
 }),step:n=>heldClock.permit(n),staticWitness,referenceStatic});
 window.__NATIVE_READY=true;
}
const need=(ok,m)=>{if(!ok)throw Error(m);};
function snapshot(){return {mode,view,viewGuard:guard.snapshot(),runtime:runtime.snapshot(),backend:backend.snapshot(),witness,sourceManifest:MANIFEST,bootCpuWitness:{entryToFirstReadyMs:readyAt===null?null:readyAt-bootStarted},diagnosticFrames,heldClock:heldClock.snapshot(),fullWorld:false,releaseQualified:false};}
function encodeRaw(data,w,h){
 const c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d",{alpha:false}).putImageData(new ImageData(data,w,h),0,0);return c.toDataURL("image/png").split(",")[1];
}
function rawPNG(){
 const gl=canvas.getContext("webgl2"),w=canvas.width,h=canvas.height,bytes=new Uint8Array(w*h*4),out=new Uint8ClampedArray(bytes.length);
 gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"actual full-frame GPU read/error guard");
 for(let y=0;y<h;y++)out.set(bytes.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);return encodeRaw(out,w,h);
}
function captureFrame(cmds){return {raw:rawPNG(),commands:structuredClone(cmds),revision:runtime.snapshot().revision,hitActions:runtime.snapshot().hitActions,trace:runtime.snapshot().trace,gpuErrorFree:true};}
const plateKeys=new Set(["sky",...NATIVE_PLATES]);
function roots(){
 need(lastCapture&&runtime.snapshot().revision===lastCapture.revision,"static witness requires stable exact full pose");
 const root=lastDrawCommands.filter(c=>plateKeys.has(c.key));need(root.length===10&&new Set(root.map(x=>x.key)).size===10&&root[0].key==="sky","exact real root plate sequence");
 return root;
}
function staticWitness(){
 guard.read();need(!document.hidden&&!stopped,"static witness not visible");
 const root=roots(),before=snapshot();
 need(backend.draw(root,view.projection,view.rects),"static witness submission rejected");diagnosticFrames++;const raw=rawPNG();
 need(backend.draw(lastDrawCommands,view.projection,view.rects),"restore actual full scene rejected");diagnosticFrames++;
 const restored=rawPNG();need(runtime.snapshot().revision===lastCapture.revision,"source state moved during static witness");
 return {raw,restored,commands:root,before,after:snapshot(),sourceOnly:false,gpuErrorFree:true};
}
async function referenceStatic(){
 guard.read();need(mode==="linear"&&!document.hidden&&!stopped,"independent reference only on linear diagnostic");
 const root=roots(),rows=new Map(referenceManifest.files.map(r=>[r.destination,r])),images={};
 // Separate independent oracle fetch/decode. Runtime accounting is captured
 // before this operation, so references never masquerade as runtime work.
 for(const c of root){
  guard.read();const path=NATIVE_ASSET_ALIASES[c.key].path,r=rows.get(path),b=await verified(by(path),r.sha256,lifetime.signal);need(b.byteLength===r.bytes,"reference source byte drift");guard.read();
  const im=new Image(),u=URL.createObjectURL(new Blob([b],{type:"image/webp"}));
  try{im.src=u;await im.decode();guard.read();need(im.naturalWidth===r.dimensions[0]&&im.naturalHeight===r.dimensions[1],"reference source size");images[c.key]=im;}finally{URL.revokeObjectURL(u);}
 }
 const cache=createViewportPlateCache({enabled:true}),originalCopyStats={};
 const result=(useCache)=>{
  const c=document.createElement("canvas");c.width=view.width;c.height=view.height;const g=c.getContext("2d",{alpha:false});g.fillStyle="#101829";g.fillRect(0,0,c.width,c.height);
  g.setTransform(view.projection[0],0,0,view.projection[1],view.projection[2],view.projection[3]);
  for(const cmd of root){
   const [x,y,r,,,,,bottom]=cmd.quad,rect=[x,y,r-x,bottom-y],im=images[cmd.key];
   need(cmd.source.every((v,i)=>v===[0,0,im.naturalWidth,im.naturalHeight][i])&&cmd.alpha===1,"foreign root plate source");
   if(useCache){const q=cache.draw(g,im,rect,view.projection,[view.width,view.height],null,cmd.key==="sky"?undefined:referenceMap.alphaSupport?.[cmd.key]);need(q,"reference default cache did not admit");originalCopyStats[cmd.key]=q;}
   else g.drawImage(im,...rect);
  }
  return encodeRaw(g.getImageData(0,0,c.width,c.height).data,c.width,c.height);
 };
 try{const direct=result(false),production=result(true),cacheStats=cache.snapshot();need(cacheStats.count===10&&cacheStats.pixels===2111337,"exact reference original cache inventory");return {direct,production,cacheStats,originalCopyStats,commands:root};}finally{cache.reset();}
}

main().catch(stop);
