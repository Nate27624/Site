import {extendNativeOriginalAmbientAssembly} from "./native-original-ambient.js";
import {extendNativePondAssembly} from "./native-pond-assembly.js";
import {createMultiRegionAssembly} from "./native-multi-region.js";
import {createNativeUiRuntimePort} from "./native-ui-runtime-port.js";
import {runVisiblePreflight} from "./native-visible-preflight.js";
import {createNativeWorldRuntime} from "./native-world-runtime.js";
import {createNativeAssetRegistry} from "./native-asset-registry.js";
import {createLibraryShapeGpuProgram} from "./gpu-library-provider.js";
import {createOrderedGpuBackend} from "./gpu-packed-backend.js";
import {prepareDepthOcclusion} from "./depth-occlusion.js";
import {createViewportPlateCache} from "./viewport-plate-cache.js";
import {NATIVE_PLATES,NATIVE_ASSET_ALIASES} from "./native-asset-contract.js";
import {createPrivateResponsiveViewAuthority} from "./native-private-responsive-view-adapter.js";
import {planPersistentCRT} from "./native-persistent-screen-batch.js";
import {MONITOR_TARGET} from "./native-monitor-provider.js";
import {createNativeMailboxHit,MAIL_MASKS} from "./native-mailbox-provider.js";
// Internal loopback-only actual responsive correctness fixture. No normal
// entry selection, deployment, or physical performance claim.
const MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630";
const qp=new URLSearchParams(location.search),software=qp.get("softwareCorrectness")==="1";
if(!["127.0.0.1","localhost","::1","[::1]"].includes(location.hostname)||qp.get("diagnostic")!=="1")throw Error("Private loopback actual responsive witness only");
const need=(ok,m)=>{if(!ok)throw Error(m);};
const canvas=document.querySelector("canvas"),status=document.querySelector("#status"),scopeText=document.querySelector("#scope"),lifetime=new AbortController();
let runtime,backend,hostPort,witness,heldClock,firstCapture=null,lastCapture=null,lastDrawCommands=null,pendingCapture=false,referenceManifest,referenceMap,referenceBytes,stopped=false,diagnosticFrames=0,targets=null,delayArmed=false,delayRelease=null,delayHit=false,loseAtDraw=false,glContext=null,lossExt=null,backendGenerations=0,errors=[];
const timing=[];
function mark(kind,extra={}){timing.push({kind,stamp:performance.now(),lost:glContext?.isContextLost()??null,...extra});}
canvas.addEventListener("webglcontextlost",e=>mark("native-contextlost",{trusted:e.isTrusted,eventStamp:e.timeStamp}),{capture:true});
for(const type of ["pointerdown","beforeinput","keydown","click"])document.addEventListener(type,e=>{if(timing.some(x=>x.kind==="loss-request-return"))mark("native-input",{trusted:e.isTrusted,eventType:e.type,eventStamp:e.timeStamp});},{capture:true});
function measure(){const q=window.visualViewport;return {w:innerWidth,h:innerHeight,dpr:devicePixelRatio,visual:q?[q.width,q.height,q.scale,q.offsetLeft,q.offsetTop]:[innerWidth,innerHeight,1,0,0]};}
const authority=createPrivateResponsiveViewAuthority({measure,applyBacking(v){if(canvas.width!==v.width)canvas.width=v.width;if(canvas.height!==v.height)canvas.height=v.height;return canvas.width===v.width&&canvas.height===v.height;}});
const currentView=()=>runtime.snapshot().viewAuthority.committed;
function stop(error){if(stopped)return;stopped=true;lifetime.abort();runtime?.dispose();heldClock?.stop();document.documentElement.classList.remove("realm-mouse");window.__NATIVE_READY=false;window.__NATIVE_ERROR=String(error);status.textContent=String(error);}
function error(e){errors.push(String(e));status.textContent=String(e);if(!runtime||runtime.snapshot().status==="failed")stop(e);}
const recheck=()=>{if(runtime&&!stopped)runtime.invalidateView();};
window.addEventListener("resize",recheck,{capture:true});window.addEventListener("orientationchange",recheck,{capture:true});window.visualViewport?.addEventListener("resize",recheck,{capture:true});window.visualViewport?.addEventListener("scroll",recheck,{capture:true});
matchMedia("(resolution: "+devicePixelRatio+"dppx)").addEventListener("change",recheck,{capture:true});
canvas.addEventListener("webglcontextlost",e=>e.preventDefault(),{capture:true});canvas.addEventListener("webglcontextrestored",e=>runtime?.restoreContext(e));
window.addEventListener("pagehide",()=>{lifetime.abort();runtime?.dispose();heldClock?.stop();},{once:true});
const stageRoot=new URL("../",location.href),manifestURL=new URL("frozen-art-manifest.json",stageRoot);
const by=p=>new URL(p,stageRoot),sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
async function verified(url,hash,signal){const r=await fetch(url,{cache:"force-cache",credentials:"same-origin",redirect:"error",signal});if(!r.ok)throw Error("Asset "+r.status+" "+url);const b=await r.arrayBuffer();if(await sha(b)!==hash)throw Error("Unpinned "+url);return b;}
function identity(){
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:!software});
 let why=null,renderer=null,vendor=null;
 if(!gl||gl.isContextLost())why="no live WebGL2 context";
 else{const ext=gl.getExtension("WEBGL_debug_renderer_info");if(!ext)why="GPU identity unavailable";else{
  renderer=String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));vendor=String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));const s=renderer+" "+vendor;
  const nonphysical=/(^|\W)(warp|swiftshader|llvmpipe|softpipe|software|basic render driver|virtualbox|svga3d|virgl)(\W|$)/i.test(s);
  if(software&&!/swiftshader/i.test(s))why="explicit SwiftShader arm requires SwiftShader";
  else if(nonphysical&&!software)why="software or virtual renderer: "+renderer;
  else if(!nonphysical&&!/(intel|nvidia|amd|radeon|apple|adreno|mali|powervr|tegra|qualcomm|arc|geforce)/i.test(s))why="unrecognized GPU: "+renderer;
 }}
 if(!why&&(gl.getParameter(gl.MAX_VERTEX_ATTRIBS)<13||gl.getParameter(gl.MAX_VARYING_VECTORS)<12))why="ordered stroke batch accelerator unavailable";
 if(why)throw Error("HOLD: "+why);
 glContext=gl;lossExt=gl.getExtension("WEBGL_lose_context");witness={physicalCandidate:!software,correctnessOnly:software,renderer,vendor,performanceMeasured:false};return {ok:true,gl,renderer};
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


function findMailbox(map,assets){
 const hit=createNativeMailboxHit(map,Object.fromEntries(Object.keys(MAIL_MASKS).map(k=>[k,assets.bytes(k+"Hit")]))),[x,y,w,h]=map.boxes.mailbox;
 let best=null,err=Infinity;for(let v=y+.5;v<y+h;v++)for(let u=x+.5;u<x+w;u++){const q=(u-x-w/2)**2+(v-y-h/2)**2;if(q<err&&[.27,1,1.3].every(z=>hit([u,v],z))){best=[u,v];err=q;}}
 need(best,"Exact original mailbox hit point");return best;
}
async function main(){
 const {map,manifest,b}=await runVisiblePreflight(document,async({signal,gate})=>{
  gate();identity();gate();const map=JSON.parse(new TextDecoder().decode(await verified(by("test/world.json"),MAP,signal)));gate();
  const b=await verified(manifestURL,MANIFEST,signal);gate();return {map,manifest:JSON.parse(new TextDecoder().decode(b)),b};
 },{signal:lifetime.signal});
 referenceManifest=manifest;referenceMap=map;referenceBytes=new Uint8Array(b);heldClock=heldDiagnosticRaf();
 const rows=new Map(manifest.files.map(r=>[r.destination,r]));
 const assembly=extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:true}),map),map);
 need(assembly.fixture.slotKeys.length===53,"Exact scoped 53 slot inventory");
 scopeText.textContent="53 selected; held "+assembly.fixture.excludedSlotKeys.join(", ")+"; private actual responsive correctness only.";
 runtime=createNativeWorldRuntime({...assembly,viewAuthority:authority,
  registryFactory:o=>createNativeAssetRegistry({...o,stageRoot:stageRoot.href,manifestURL:manifestURL.href,mailboxRoot:new URL("test/mail-glyphs/",stageRoot).href,privateProjectionBorrow:true,measureBoot:true}),
  backendFactory({images,sizes,map,assets,hidden,onLost,deferTextureUploads=false,verifiedProjectionBorrow,retainTexture,persistentScreenSource,typedGestureProvider,initialView}){
   need(!deferTextureUploads&&persistentScreenSource?.owns&&typedGestureProvider?.owns,"Exact eager typed media source");
   targets??={mailbox:findMailbox(map,assets),journal:[590.5,292.5]};
   const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>identity(),hidden,onLost,retainTexture,persistentScreenSource,typedGestureProvider,maxCommands:assembly.maxCommands,maxPixels:20_000_000,denseImmutableAtlas:true,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,boundedLibraryStencilMarks:true,batchedNativeStrokes:true,analyticSingleSpriteClips:true,shapeFactory:createLibraryShapeGpuProgram,maxMeshVertices:2048,enableStencilScopes:true,enableNativeSpriteShadows:true,nativeTargets:{[MONITOR_TARGET]:{width:514,height:191,stencil:false,raster:true}},depthData:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes")),privateResponsiveProjection:{token:verifiedProjectionBorrow,map,measurement:initialView.authority,manifestBytes:referenceBytes,fetchBytes:async p=>{
    const row=rows.get(p);need(row,"Foreign projected source request");
    if(delayArmed&&!delayHit){delayHit=true;await new Promise(r=>{delayRelease=r;});delayArmed=false;delayRelease=null;}
    return verified(by(p),row.sha256,lifetime.signal);
   }}});
   backend=gpu;backendGenerations++;if(!gpu.ok)return gpu;const a=gpu.snapshot();
   if(a.pages!==2||a.allocatedPixels!==17777160||a.uploads!==55||!a.strokeBatch?.enabled||a.strokeBatch.bufferBytes!==13312||!a.analyticSingleSpriteClip.enabled||!assembly.capabilities.every(c=>gpu.capabilities.includes(c))){gpu.dispose();throw Error("Exact 53 atlas/capability inventory drift");}
   return {...gpu,draw(cmds,projection,rects){
    const ok=gpu.draw(cmds,projection,rects);if(ok&&loseAtDraw){loseAtDraw=false;need(lossExt,"No actual loss extension");lossExt.loseContext();mark("loss-request-return");}
    if(ok&&!glContext.isContextLost()&&(!firstCapture||pendingCapture)){const cap=captureFrame(cmds);lastDrawCommands=cmds.slice();lastCapture=cap;if(!firstCapture)firstCapture=cap;pendingCapture=false;}
    return ok;
   }};
  },readView:()=>{throw Error("Legacy mutable view invoked");},projectPointer:(e,v)=>({point:[(e.clientX-v.left)/v.unit,(e.clientY-v.top)/v.unit],unit:v.unit}),
  request:heldClock.request,cancel:heldClock.cancel,reduced:()=>matchMedia("(prefers-reduced-motion: reduce)").matches,uiFactory:opts=>{const x=opts.privateHostRuntime;hostPort=createNativeUiRuntimePort({...opts,privateHostRuntime:{...x,acceptGuard(...a){mark("accept-before");const ok=x.acceptGuard(...a);mark("accept-after",{ok});return ok;},confirmGuard(...a){mark("confirm-before");const ok=x.confirmGuard(...a);mark("confirm-after",{ok});return ok;}},privateMountedHost:true,resolveAsset:n=>new URL("assets/"+n,stageRoot).href});return {...hostPort,finalPublicationFloor(){const floor=hostPort.finalPublicationFloor();mark("publication-floor",{floor});return floor;}};},debugTrace:true,debugInputQueue:true,profile:false,onError:error
 });
 for(const type of ["pointermove","pointerdown","pointerup","pointercancel","pointerleave","click"])canvas.addEventListener(type,e=>runtime.handlePointer(e,runtime.inputIngress.receive(e,"scene")));
 await runtime.start();need(runtime.snapshot().status==="ready"&&runtime.snapshot().submitted===1&&firstCapture,"Exact first real guarded compose");
 status.textContent="Private actual responsive diagnostic; no physical timing or release claim.";
 window.__PRIVATE_DIAG=Object.freeze({snapshot,timing:()=>timing.slice(),first:()=>firstCapture,step:n=>heldClock.permit(n),capture:async()=>{pendingCapture=true;await heldClock.permit(1);need(!pendingCapture,"No actual captured draw");return lastCapture;},staticWitness,referenceStatic,targets:()=>targets,armDelay(){need(!delayArmed&&!delayRelease,"Delay already owned");delayArmed=true;delayHit=false;},releaseDelay(){need(delayRelease,"No pending delay");delayRelease();},lose(){need(lossExt,"No real WEBGL_lose_context");lossExt.loseContext();},restore(){need(lossExt,"No real WEBGL_lose_context");lossExt.restoreContext();},loseNextDraw(){need(lossExt,"No actual loss extension");loseAtDraw=true;}});
 window.__NATIVE_READY=true;
}
function snapshot(){return {view:currentView(),runtime:runtime.snapshot(),backend:backend.snapshot(),host:hostPort.privateHostSnapshot(),witness,sourceManifest:MANIFEST,diagnosticFrames,heldClock:heldClock.snapshot(),backendGenerations,delayed:delayHit&&!!delayRelease,errors,fullWorld:false,releaseQualified:false};}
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
 need(!document.hidden&&!stopped,"static witness not visible");
 const root=roots(),before=snapshot(),v=currentView(),p=v.projection;
 // The actual typed backend requires the exact persistent CRT descriptor.
 // Retain the original monitor groups too to avoid actor-owner state churn.
 // Their explicit conservative projected supports are masked only in a
 // separate static-only statistic; unmasked metrics are also preserved.
 const mixed=lastDrawCommands.filter(c=>plateKeys.has(c.key)||c.kind==="native-target-group"||c.kind==="projected-authored-target"&&c.key==="wii-crt");
 const monitors=mixed.filter(c=>c.kind==="native-target-group"),crt=mixed.filter(c=>c.kind==="projected-authored-target"&&c.key==="wii-crt");
 need(monitors.length===3&&crt.length===1&&mixed.length===14,"Exact root plus mandatory screen groups");
 const bounds=monitors.map(c=>{const xs=c.quad.filter((_,i)=>i%2===0).map(x=>p[0]*x+p[2]),ys=c.quad.filter((_,i)=>i%2===1).map(y=>p[1]*y+p[3]);return [Math.floor(Math.min(...xs))-2,Math.floor(Math.min(...ys))-2,Math.ceil(Math.max(...xs))+2,Math.ceil(Math.max(...ys))+2];});
 const [x,y,w,h]=planPersistentCRT(p).rect;bounds.push([x-2,y-2,x+w+2,y+h+2]);
 need(backend.draw(mixed,p,v.rects),"Static plus mandatory exact screen witness rejected");diagnosticFrames++;const raw=rawPNG();
 need(backend.draw(lastDrawCommands,currentView().projection,currentView().rects),"restore actual full scene rejected");diagnosticFrames++;
 const restored=rawPNG();need(runtime.snapshot().revision===lastCapture.revision,"source state moved during static witness");
 return {raw,restored,commands:root,mandatoryScreenBounds:bounds,mixedCommands:mixed,before,after:snapshot(),sourceOnly:false,gpuErrorFree:true};
}
async function referenceStatic(){
 need(!document.hidden&&!stopped,"independent static reference only while visible");
 const root=roots(),rows=new Map(referenceManifest.files.map(r=>[r.destination,r])),images={};
 // Separate independent oracle fetch/decode. Runtime accounting is captured
 // before this operation, so references never masquerade as runtime work.
 for(const c of root){
  const path=NATIVE_ASSET_ALIASES[c.key].path,r=rows.get(path),b=await verified(by(path),r.sha256,lifetime.signal);need(b.byteLength===r.bytes,"reference source byte drift");
  const im=new Image(),u=URL.createObjectURL(new Blob([b],{type:"image/webp"}));
  try{im.src=u;await im.decode();need(im.naturalWidth===r.dimensions[0]&&im.naturalHeight===r.dimensions[1],"reference source size");images[c.key]=im;}finally{URL.revokeObjectURL(u);}
 }
 const cache=createViewportPlateCache({enabled:true}),originalCopyStats={};
 const result=(useCache)=>{
  const c=document.createElement("canvas");c.width=currentView().width;c.height=currentView().height;const g=c.getContext("2d",{alpha:false});g.fillStyle="#101829";g.fillRect(0,0,c.width,c.height);
  g.setTransform(currentView().projection[0],0,0,currentView().projection[1],currentView().projection[2],currentView().projection[3]);
  for(const cmd of root){
   const [x,y,r,,,,,bottom]=cmd.quad,rect=[x,y,r-x,bottom-y],im=images[cmd.key];
   need(cmd.source.every((v,i)=>v===[0,0,im.naturalWidth,im.naturalHeight][i])&&cmd.alpha===1,"foreign root plate source");
   if(useCache){const q=cache.draw(g,im,rect,currentView().projection,[currentView().width,currentView().height],null,cmd.key==="sky"?undefined:referenceMap.alphaSupport?.[cmd.key]);need(q,"reference default cache did not admit");originalCopyStats[cmd.key]=q;}
   else g.drawImage(im,...rect);
  }
  return encodeRaw(g.getImageData(0,0,c.width,c.height).data,c.width,c.height);
 };
 try{const direct=result(false),production=result(true),cacheStats=cache.snapshot();need(cacheStats.count===10&&cacheStats.pixels===2111337,"exact reference original cache inventory");return {direct,production,cacheStats,originalCopyStats,commands:root};}finally{cache.reset();}
}


main().catch(stop);
