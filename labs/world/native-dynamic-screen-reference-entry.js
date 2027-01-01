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
import {mountStudyMonitorMotion,monitorInkDirtyRegions} from "../../src/rooms/study/monitor-motion.js";
import {visualComposite} from "../../src/engine/render/visual-paint-signal.js";
import {createMonitorMotion,monitorBox,monitorRegions} from "./monitor-motion.js";
import {registerLoungeMedia} from "../../src/rooms/lounge/media.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
import {paintInBox} from "./painter-slots.js";
import {renderDailyDive} from "../../src/ui/daily-dive-view.js";
// Internal loopback-only actual responsive correctness fixture. No normal
// entry selection, deployment, or physical performance claim.
const MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630";
const qp=new URLSearchParams(location.search),software=qp.get("softwareCorrectness")==="1",packed=qp.get("packed")==="1",referenceOnly=qp.get("referenceOnly")==="1";
const observed=new Map(),observations=new Map();
let rawSkyRetired=null;
if(!["127.0.0.1","localhost","::1","[::1]"].includes(location.hostname)||qp.get("diagnostic")!=="1")throw Error("Private loopback actual responsive witness only");
const need=(ok,m)=>{if(!ok)throw Error(m);};
const canvas=document.querySelector("canvas"),status=document.querySelector("#status"),scopeText=document.querySelector("#scope"),lifetime=new AbortController();
let runtime,backend,hostPort,witness,heldClock,firstCapture=null,lastCapture=null,lastDrawCommands=null,pendingCapture=false,referenceManifest,referenceMap,referenceBytes,stopped=false,diagnosticFrames=0,targets=null,delayArmed=false,delayRelease=null,delayHit=false,loseAtDraw=false,glContext=null,lossExt=null,backendGenerations=0,errors=[];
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
 const assembly=extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{observe:(id,s,c)=>{if(["desk-monitor","lounge-media","player-room"].includes(id)){observed.set(id,{snapshot:s,clock:structuredClone(c)});observations.set(id,(observations.get(id)??0)+1);}},includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:true}),map),map);
 need(assembly.fixture.slotKeys.length===53,"Exact scoped 53 slot inventory");
 scopeText.textContent="53 selected; held "+assembly.fixture.excludedSlotKeys.join(", ")+"; private actual responsive correctness only.";
 runtime=createNativeWorldRuntime({...assembly,viewAuthority:authority,
  registryFactory:o=>createNativeAssetRegistry({...o,stageRoot:stageRoot.href,manifestURL:manifestURL.href,mailboxRoot:new URL("test/mail-glyphs/",stageRoot).href,privateProjectionBorrow:true,privatePackedSkyRuntime:packed,measureBoot:true}),
  backendFactory({images,sizes,map,assets,hidden,onLost,deferTextureUploads=false,verifiedProjectionBorrow,retainTexture,persistentScreenSource,typedGestureProvider,initialView,privatePackedSkyRuntime=false}){
   need(!deferTextureUploads&&persistentScreenSource?.owns&&typedGestureProvider?.owns,"Exact eager typed media source");
   need(privatePackedSkyRuntime===packed,"Exact selected private packed source mode");if(packed)need(Object.keys(images).length===54&&assets.rawSkySnapshot().rawBytes===4064256,"Real full54 bitmap plus raw lease");
   targets??={mailbox:findMailbox(map,assets),journal:[590.5,292.5]};
   const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>identity(),hidden,onLost,retainTexture,persistentScreenSource,typedGestureProvider,maxCommands:assembly.maxCommands,maxPixels:20_000_000,denseImmutableAtlas:true,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,boundedLibraryStencilMarks:true,batchedNativeStrokes:true,analyticSingleSpriteClips:true,shapeFactory:createLibraryShapeGpuProgram,maxMeshVertices:2048,enableStencilScopes:true,enableNativeSpriteShadows:true,nativeTargets:{[MONITOR_TARGET]:{width:514,height:191,stencil:false,raster:true}},depthData:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes")),...(packed?{privatePackedSkySource:{token:verifiedProjectionBorrow}}:{}),privateResponsiveProjection:{token:verifiedProjectionBorrow,map,measurement:initialView.authority,manifestBytes:referenceBytes,fetchBytes:async p=>{
    const row=rows.get(p);need(row,"Foreign projected source request");
    if(delayArmed&&!delayHit){delayHit=true;await new Promise(r=>{delayRelease=r;});delayArmed=false;delayRelease=null;}
    return verified(by(p),row.sha256,lifetime.signal);
   }}});
   backend=gpu;backendGenerations++;if(!gpu.ok)return gpu;const a=gpu.snapshot();
   if(a.pages!==2||a.allocatedPixels!==17777160||a.uploads!==55||!a.strokeBatch?.enabled||a.strokeBatch.bufferBytes!==13312||!a.analyticSingleSpriteClip.enabled||!assembly.capabilities.every(c=>gpu.capabilities.includes(c))){gpu.dispose();throw Error("Exact 53 atlas/capability inventory drift");}
   if(packed){rawSkyRetired=assets.rawSkySnapshot();need(rawSkyRetired.rawBytes===0&&rawSkyRetired.consumed&&a.privateBootProjection.acceptedRawBytes===4064256&&gpu.capabilities.includes("native-private-packed-sky-source"),"Exact retired raw lease");}
   return {...gpu,draw(cmds,projection,rects){
    const ok=gpu.draw(cmds,projection,rects);if(ok&&loseAtDraw){loseAtDraw=false;need(lossExt,"No actual loss extension");lossExt.loseContext();}
    if(ok&&!glContext.isContextLost()&&(!firstCapture||pendingCapture)){const cap=captureFrame(cmds);lastDrawCommands=cmds.slice();lastCapture=cap;if(!firstCapture)firstCapture=cap;pendingCapture=false;}
    return ok;
   }};
  },readView:()=>{throw Error("Legacy mutable view invoked");},projectPointer:(e,v)=>({point:[(e.clientX-v.left)/v.unit,(e.clientY-v.top)/v.unit],unit:v.unit}),
  request:heldClock.request,cancel:heldClock.cancel,reduced:()=>matchMedia("(prefers-reduced-motion: reduce)").matches,uiFactory:opts=>{hostPort=createNativeUiRuntimePort({...opts,privateMountedHost:true,resolveAsset:n=>new URL("assets/"+n,stageRoot).href});return hostPort;},debugTrace:true,debugInputQueue:true,profile:false,onError:error
 });
 for(const type of ["pointermove","pointerdown","pointerup","pointercancel","pointerleave","click"])canvas.addEventListener(type,e=>runtime.handlePointer(e,runtime.inputIngress.receive(e,"scene")));
 await runtime.start();need(runtime.snapshot().status==="ready"&&runtime.snapshot().submitted===1&&firstCapture,"Exact first real guarded compose");
 status.textContent="Private actual responsive diagnostic; no physical timing or release claim.";
 window.__PRIVATE_DIAG=Object.freeze({snapshot,first:()=>firstCapture,step:n=>heldClock.permit(n),capture:async()=>{pendingCapture=true;await heldClock.permit(1);need(!pendingCapture,"No actual captured draw");return lastCapture;},staticWitness,referenceStatic,screenPhase,domWitness,targets:()=>targets,armDelay(){need(!delayArmed&&!delayRelease,"Delay already owned");delayArmed=true;delayHit=false;},releaseDelay(){need(delayRelease,"No pending delay");delayRelease();},lose(){need(lossExt,"No real WEBGL_lose_context");lossExt.loseContext();},restore(){need(lossExt,"No real WEBGL_lose_context");lossExt.restoreContext();},loseNextDraw(){need(lossExt,"No actual loss extension");loseAtDraw=true;}});
 window.__NATIVE_READY=true;
}
function snapshot(){return {view:currentView(),runtime:runtime.snapshot(),backend:backend.snapshot(),host:hostPort.privateHostSnapshot(),witness,packed,rawSkyRetired,sourceManifest:MANIFEST,diagnosticFrames,heldClock:heldClock.snapshot(),backendGenerations,delayed:delayHit&&!!delayRelease,errors,fullWorld:false,releaseQualified:false};}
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



function screenPhase(){
 const v=currentView(),r=runtime.snapshot(),m=observed.get("desk-monitor"),l=observed.get("lounge-media"),p=observed.get("player-room");
 need(m&&l&&p&&r.revision===0&&r.submitted===1&&r.hitActions===0&&[m,l,p].every(q=>q.clock.revision===0&&q.clock.t===0&&q.clock.reduced===false&&q.clock.visible===true),"Initial immutable owner clock");
 const mon=m.snapshot.slots["effect:desk-monitors"].commands,crt=l.snapshot.slots["effect:mountain-screen"].commands,full=lastDrawCommands;
 need(mon.length===3&&m.snapshot.revision===1&&m.snapshot.activation===-10&&!m.snapshot.still&&mon.every((c,i)=>JSON.stringify(c)===JSON.stringify(full.filter(x=>x.key===MONITOR_TARGET)[i])&&c.revision===1&&c.rasterPose.t===0&&c.rasterPose.activation===-10&&c.alpha===1),"Exact accepted three monitor crop witness");
 need(crt.length===1&&JSON.stringify(crt[0])===JSON.stringify(full.find(x=>x.key==="wii-crt"))&&l.snapshot.state.power==="on"&&l.snapshot.state.serial===1&&l.snapshot.state.sourceTime===0&&l.snapshot.state.actions===0&&l.snapshot.state.revision.startsWith("fire:")&&!p.snapshot.state.wii,"Exact accepted idle fire source, no Wii shot");
 const b=backend.snapshot().persistentScreens;need(b.monitorRevision===1&&b.crtSerial===1&&b.monitorPaints===1&&b.crtPaints===1,"Actual one initial source paint");
 return {view:v,clock:m.clock,monitor:m.snapshot,media:l.snapshot,player:{wii:p.snapshot.state.wii??null,t:p.snapshot.state.t,avatarPresented:p.snapshot.avatarPresented},observations:Object.fromEntries(observations),backend:b,commands:roots(),fullRootOrder:full.map(c=>c.key??c.kind)};
}
function domWitness(){
 const stage=document.getElementById("world-ui-stage"),host=document.getElementById("daily-deep-dive"),sh=host.shadowRoot,trigger=sh.querySelector(".trigger"),span=trigger.querySelector("span"),menu=sh.querySelector("dialog");
 const box=x=>{const r=x.getBoundingClientRect();return [r.left,r.top,r.width,r.height]};
 const c=getComputedStyle(span);
 return {stage:box(stage),trigger:box(trigger),span:box(span),open:menu.open,ariaExpanded:trigger.getAttribute("aria-expanded"),opacity:c.opacity,font:c.font,shadow:c.textShadow,transform:c.transform,text:span.textContent.trim()};
}
async function originalImg(path,row,signal){
 const b=await verified(by(path),row.sha256,signal);need(b.byteLength===row.bytes,"Pinned original bytes");
 const blob=new Blob([b],{type:path.endsWith(".webp")?"image/webp":"image/png"}),im=new Image(),u=URL.createObjectURL(blob);
 try{im.src=u;await im.decode();need(im.naturalWidth===row.dimensions[0]&&im.naturalHeight===row.dimensions[1],"Pinned original image dimensions");return {im,blob}}finally{URL.revokeObjectURL(u);}
}
const makeCanvas=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c;};
const rawCanvas=c=>c.toDataURL("image/png").split(",")[1];
function installReference(){
 need(referenceOnly&&qp.get("batch")==="scene-v2-sharp-gpu-static-balanced","Exact independent original monitor patch profile");
 let used=false;
 window.__DYNAMIC_REFERENCE=Object.freeze({paint:async(w)=>{
  need(!used&&w.clock.t===0&&!w.clock.reduced&&w.media.state.power==="on"&&w.media.state.revision.startsWith("fire:")&&!w.player.wii,"Exact initial independent source witness");used=true;
  const manifest=JSON.parse(new TextDecoder().decode(await verified(manifestURL,MANIFEST,lifetime.signal))),map=JSON.parse(new TextDecoder().decode(await verified(by("test/world.json"),MAP,lifetime.signal))),rows=new Map(manifest.files.map(r=>[r.destination,r]));
  const images={};for(const c of w.commands){const path=NATIVE_ASSET_ALIASES[c.key].path;images[c.key]=(await originalImg(path,rows.get(path),lifetime.signal)).im;}
  const mp=NATIVE_ASSET_ALIASES.deskMonitors.path,row=rows.get(mp);need(row.sha256==="37bb7fcfc6e94d6186592321972b5a2440eab5ae8fb34829a6590c00b2ecea82","Original monitor pin");
  const {im,blob}=await originalImg(mp,row,lifetime.signal),stage=document.createElement("div"),toggle=document.createElement("input");toggle.type="checkbox";toggle.checked=true;
  stage.style.cssText="position:absolute;visibility:hidden;pointer-events:none";im.id="layered-desk-monitors";stage.append(im,toggle);document.body.append(stage);
  mountStudyMonitorMotion({stage,lookup:n=>n==="layered-desk-monitors"?im:n==="layered-monitor-motion"?toggle:null,reducedMotion:matchMedia("(prefers-reduced-motion: reduce)")});
  const overlay=stage.querySelector("#layered-desk-monitor-ink"),provider=visualComposite(overlay);need(overlay&&!overlay.hidden&&overlay.width===514&&overlay.height===191&&provider,"Genuine original three-patch owner");
  // mount sync paints sessionTime=0, no await between mount and capture.
  const parts=provider.parts();need(parts.length===3&&parts.every((p,i)=>p.source.width===monitorInkDirtyRegions[i][2]&&p.source.height===monitorInkDirtyRegions[i][3]),"Exact original independent patch canvases");
  const patchSource=makeCanvas(514,191),patchPen=patchSource.getContext("2d",{alpha:true});for(let i=0;i<3;i++)patchPen.drawImage(parts[i].source,monitorInkDirtyRegions[i][0],monitorInkDirtyRegions[i][1]);
  const legacyFull=rawCanvas(overlay),legacyPatches=rawCanvas(patchSource),patchStats=overlay.monitorPatchStats();
  const patchQuads=parts.map(p=>p.quad());toggle.checked=false;toggle.dispatchEvent(new Event("input"));stage.remove();
  let source=null;const literal=createMonitorMotion(im,{makeCanvas(w,h){source=makeCanvas(w,h);return source;}});literal.update(w.clock.t,false);need(source&&literal.snapshot().revision===1,"Exact original literal monitor paint");
  const literalFull=rawCanvas(source);
  const bitmap=await createImageBitmap(blob,{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});let bitmapSource=null;const bitmapOracle=createMonitorMotion(bitmap,{makeCanvas(w,h){bitmapSource=makeCanvas(w,h);return bitmapSource;}});bitmapOracle.update(0,false);const bitmapFull=rawCanvas(bitmapSource);bitmapOracle.release();bitmap.close();
  function crt(g){
   const state={dataset:{loungeTv:w.media.state.power,loungeWii:"idle"},wiiBootAt:null,wiiStartedAt:null};let paint;
   const noop=()=>{};registerLoungeMedia({registerSprite(id,label,box,cb){if(id==="mountain-screen"){need(JSON.stringify(box)===JSON.stringify([239,386,55,50]),"Original CRT box");paint=cb;}},registerAddition:noop,getContext:()=>g,stage:state,motion:{checked:true},reduce:{matches:false},clockNow:()=>w.clock.t*1000,shotRandom(){throw Error("Unexpected original Wii RNG")},contact:noop,groundStain:noop,halo:(...a)=>paintRadialHalo(g,...a),...worldPaintHelpers(g)});
   need(paint,"Original literal CRT registration");paintInBox(g,map.boxes["mountain-screen"],55,50,()=>{g.lineJoin=g.lineCap="round";paint(w.clock.t);});
  }
  const result=(mode,useCache)=>{
   const c=makeCanvas(w.view.width,w.view.height),g=c.getContext("2d",{alpha:false}),cache=createViewportPlateCache({enabled:true}),P=w.view.projection;
   g.fillStyle="#101829";g.fillRect(0,0,c.width,c.height);g.setTransform(P[0],0,0,P[1],P[2],P[3]);
   try{for(const cmd of w.commands){const [x,y,r,,,,,bottom]=cmd.quad,rect=[x,y,r-x,bottom-y],image=images[cmd.key];need(cmd.alpha===1,"Original root opacity");
     if(useCache)need(cache.draw(g,image,rect,P,[c.width,c.height],null,cmd.key==="sky"?undefined:map.alphaSupport?.[cmd.key]),"Original cache admission");else g.drawImage(image,...rect);
     if(cmd.key==="base-consolidated-0"){
      if(mode==="literal")literal.paint(g,null);
      else for(let i=0;i<3;i++){const [sx,sy,sw,sh]=monitorRegions[i],dst=[monitorBox[0]+sx*monitorBox[2]/514,monitorBox[1]+sy*monitorBox[3]/191,sw*monitorBox[2]/514,sh*monitorBox[3]/191];g.drawImage(parts[i].source,...dst);}
     }
     if(cmd.key==="table-consolidated-2")crt(g);
    }return {png:rawCanvas(c),cache:cache.snapshot()};}finally{cache.reset();}
  };
  const out={literalDirect:result("literal",false),literalProduction:result("literal",true),patchDirect:result("patch",false),patchProduction:result("patch",true),legacyFull,legacyPatches,literalFull,bitmapFull,patchQuads,patchStats,sourceClock:w.clock,media:w.media.state,monitorRevision:w.monitor.revision};
  literal.release();return out;
 },dom:async(w,raw)=>{
   need(used,"Independent reference source missing");const im=new Image();im.src="data:image/png;base64,"+raw;await im.decode();
   canvas.width=w.view.width;canvas.height=w.view.height;const g=canvas.getContext("2d",{alpha:false});g.drawImage(im,0,0);
   const backdrop=rawCanvas(canvas),stage=document.createElement("div");stage.id="world-ui-stage";stage.style.cssText="position:absolute;pointer-events:none;z-index:2";Object.assign(stage.style,{left:w.view.left+"px",top:w.view.top+"px",width:1344*w.view.unit+"px",height:756*w.view.unit+"px"});
   const host=document.createElement("div");host.id="daily-deep-dive";host.style.cssText="position:absolute;inset:0;z-index:2147483647;pointer-events:none";stage.append(host);document.body.append(stage);
   const sh=host.attachShadow({mode:"open"});renderDailyDive(sh,n=>new URL("assets/"+n,stageRoot).href);await document.fonts.ready;document.querySelector("aside").style.visibility="hidden";
   return {backdrop,dom:domWitness()};
 }});
 window.__REFERENCE_READY=true;
}

if(referenceOnly)installReference();else main().catch(stop);
