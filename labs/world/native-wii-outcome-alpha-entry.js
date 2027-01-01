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
import {NATIVE_ASSET_ALIASES} from "./native-asset-contract.js";
import {createPrivateResponsiveViewAuthority} from "./native-private-responsive-view-adapter.js";
import {planPersistentCRT} from "./native-persistent-screen-batch.js";
import {MONITOR_TARGET} from "./native-monitor-provider.js";
import {createMonitorMotion,monitorRegions,monitorHit} from "./monitor-motion.js";
import {registerLoungeMedia} from "../../src/rooms/lounge/media.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
import {originalWiiPropState} from "./native-typed-wii-props-source.js";
import {spriteHit} from "./sprite-hit.js";
// Internal loopback-only actual responsive correctness fixture. No normal
// entry selection, deployment, or physical performance claim.
const MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630";
const qp=new URLSearchParams(location.search),software=qp.get("softwareCorrectness")==="1",packed=qp.get("packed")==="1";
let rawSkyRetired=null;
const observed=new Map();let drawWitness=null,drawSerial=0,lastAcceptedDraw=null,screenTexture=null,monitorUpload=null,crtUpload=null,monitorUploads=0,crtUploads=0,instrumentedGL=null,latestCRTCanvas=null,sourceReadDraws=new Set();
const pristineRandom=Math.random,rngCalls=[];let mediaConstructing=false,mediaConstructions=0,firstBowling=null;
function recordedShotRandom(){const value=pristineRandom();rngCalls.push({value,construction:mediaConstructing,draw:drawWitness?{serial:drawWitness.serial,revision:drawWitness.clock.revision,time:drawWitness.media.state.sourceTime,mediaRevision:drawWitness.media.state.revision,mediaSerial:drawWitness.media.state.serial,wiiStartedAt:drawWitness.player.state.wii?.readyAt??null}:null});return value;}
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
 instrumentScreenUploads(gl);glContext=gl;lossExt=gl.getExtension("WEBGL_lose_context");witness={physicalCandidate:!software,correctnessOnly:software,renderer,vendor,performanceMeasured:false};return {ok:true,gl,renderer};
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
 const {map,manifest,b}=await runVisiblePreflight(document,async({signal,gate})=>{
  gate();identity();gate();const map=JSON.parse(new TextDecoder().decode(await verified(by("test/world.json"),MAP,signal)));gate();
  const b=await verified(manifestURL,MANIFEST,signal);gate();return {map,manifest:JSON.parse(new TextDecoder().decode(b)),b};
 },{signal:lifetime.signal});
 referenceManifest=manifest;referenceMap=map;referenceBytes=new Uint8Array(b);heldClock=heldDiagnosticRaf();
 const rows=new Map(manifest.files.map(r=>[r.destination,r]));
 const assembly=extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{observe:(id,s,c)=>{if(["desk-monitor","lounge-media","player-room"].includes(id))observed.set(id,{snapshot:s,clock:structuredClone(c)});},includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:true}),map),map);
 need(assembly.fixture.slotKeys.length===53,"Exact scoped 53 slot inventory");
 scopeText.textContent="53 selected; held "+assembly.fixture.excludedSlotKeys.join(", ")+"; private actual responsive correctness only.";
 const mediaFactory=assembly.owners["lounge-media"];need(mediaFactory?.create&&Math.random===pristineRandom,"Original media construction authority");
 const originalOwners=Object.freeze({...assembly.owners,"lounge-media":Object.freeze({...mediaFactory,create(setup){need(Math.random===pristineRandom&&!mediaConstructing,"Scoped original RNG capture");mediaConstructing=true;mediaConstructions++;Math.random=recordedShotRandom;try{return mediaFactory.create(setup);}finally{Math.random=pristineRandom;mediaConstructing=false;need(Math.random===pristineRandom,"Pristine RNG restore");}}})});
 runtime=createNativeWorldRuntime({...assembly,owners:originalOwners,viewAuthority:authority,
  registryFactory:o=>createNativeAssetRegistry({...o,stageRoot:stageRoot.href,manifestURL:manifestURL.href,mailboxRoot:new URL("test/mail-glyphs/",stageRoot).href,privateProjectionBorrow:true,privatePackedSkyRuntime:packed,measureBoot:true}),
  backendFactory({images,sizes,map,assets,hidden,onLost,deferTextureUploads=false,verifiedProjectionBorrow,retainTexture,persistentScreenSource,typedGestureProvider,initialView,privatePackedSkyRuntime=false}){
   need(!deferTextureUploads&&persistentScreenSource?.owns&&typedGestureProvider?.owns,"Exact eager typed media source");
   need(privatePackedSkyRuntime===packed,"Exact selected private packed source mode");if(packed)need(Object.keys(images).length===54&&assets.rawSkySnapshot().rawBytes===4064256,"Real full54 bitmap plus raw lease");
   targets??={monitor:[995,332],wii:[272.5,457.5]};const mm=map.mediaMasks["lounge-wii-console"];need(monitorHit(...targets.monitor)&&spriteHit(assets.bytes("lounge-wii-consoleHit"),mm.size,mm.box,targets.wii,initialView.unit),"Exact compact authored target masks");
   const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>identity(),hidden,onLost,retainTexture,persistentScreenSource,typedGestureProvider,maxCommands:assembly.maxCommands,maxPixels:20_000_000,denseImmutableAtlas:true,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,boundedLibraryStencilMarks:true,batchedNativeStrokes:true,analyticSingleSpriteClips:true,shapeFactory:createLibraryShapeGpuProgram,maxMeshVertices:2048,enableStencilScopes:true,enableNativeSpriteShadows:true,nativeTargets:{[MONITOR_TARGET]:{width:514,height:191,stencil:false,raster:true}},depthData:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes")),...(packed?{privatePackedSkySource:{token:verifiedProjectionBorrow}}:{}),privateResponsiveProjection:{token:verifiedProjectionBorrow,map,measurement:initialView.authority,manifestBytes:referenceBytes,fetchBytes:async p=>{
    const row=rows.get(p);need(row,"Foreign projected source request");
    if(delayArmed&&!delayHit){delayHit=true;await new Promise(r=>{delayRelease=r;});delayArmed=false;delayRelease=null;}
    return verified(by(p),row.sha256,lifetime.signal);
   }}});
   backend=gpu;backendGenerations++;if(!gpu.ok)return gpu;const a=gpu.snapshot();
   if(a.pages!==2||a.allocatedPixels!==17777160||a.uploads!==55||!a.strokeBatch?.enabled||a.strokeBatch.bufferBytes!==13312||!a.analyticSingleSpriteClip.enabled||!assembly.capabilities.every(c=>gpu.capabilities.includes(c))){gpu.dispose();throw Error("Exact 53 atlas/capability inventory drift");}
   if(packed){rawSkyRetired=assets.rawSkySnapshot();need(rawSkyRetired.rawBytes===0&&rawSkyRetired.consumed&&a.privateBootProjection.acceptedRawBytes===4064256&&gpu.capabilities.includes("native-private-packed-sky-source"),"Exact retired raw lease");}
   return {...gpu,draw(cmds,projection,rects){
    const m=observed.get("desk-monitor"),l=observed.get("lounge-media"),p=observed.get("player-room");need(m&&l&&p&&m.clock.revision===l.clock.revision&&l.clock.revision===p.clock.revision&&Math.random===pristineRandom&&!mediaConstructing,"Actual same-clock draw source");
    drawWitness={serial:++drawSerial,clock:l.clock,monitor:m.snapshot,media:l.snapshot,player:p.snapshot,projection,viewSize:[canvas.width,canvas.height]};let ok;const n=rngCalls.length,priorScreen=gpu.snapshot().persistentScreens;try{ok=gpu.draw(cmds,projection,rects);if(ok){const diff=rngCalls.slice(n);lastAcceptedDraw=drawWitness;lastDrawCommands=cmds.slice();if(drawWitness.media.state.revision.startsWith("bowling:")&&!firstBowling)firstBowling={draw:drawWitness.serial,clock:drawWitness.clock,media:drawWitness.media.state,wii:drawWitness.player.state.wii,calls:diff,screen:gpu.snapshot().persistentScreens,priorScreen,crtUpload:structuredClone(crtUpload)};}}finally{drawWitness=null;}if(ok&&loseAtDraw){loseAtDraw=false;need(lossExt,"No actual loss extension");lossExt.loseContext();}
    if(ok&&!glContext.isContextLost()){if(!firstCapture)firstCapture={revision:runtime.snapshot().revision};if(pendingCapture){lastCapture=captureFrame(cmds);pendingCapture=false;}}
    return ok;
   }};
  },readView:()=>{throw Error("Legacy mutable view invoked");},projectPointer:(e,v)=>({point:[(e.clientX-v.left)/v.unit,(e.clientY-v.top)/v.unit],unit:v.unit}),
  request:heldClock.request,cancel:heldClock.cancel,reduced:()=>matchMedia("(prefers-reduced-motion: reduce)").matches,uiFactory:opts=>{hostPort=createNativeUiRuntimePort({...opts,privateMountedHost:true,resolveAsset:n=>new URL("assets/"+n,stageRoot).href});return hostPort;},debugTrace:true,debugInputQueue:true,profile:false,onError:error
 });
 for(const type of ["pointermove","pointerdown","pointerup","pointercancel","pointerleave","click"])canvas.addEventListener(type,e=>runtime.handlePointer(e,runtime.inputIngress.receive(e,"scene")));
 await runtime.start();need(runtime.snapshot().status==="ready"&&runtime.snapshot().submitted===1&&firstCapture,"Exact first real guarded compose");
 status.textContent="Private actual responsive diagnostic; no physical timing or release claim.";
 window.__PRIVATE_DIAG=Object.freeze({snapshot,step:n=>heldClock.permit(n),capture:async()=>{pendingCapture=true;await heldClock.permit(1);need(!pendingCapture,"No actual captured draw");return lastCapture;},activeState,localActive,targets:()=>targets});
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

function instrumentScreenUploads(gl){
 if(instrumentedGL===gl)return;need(!instrumentedGL,"Unexpected second GL generation in bounded active diagnostic");instrumentedGL=gl;
 const upload=gl.texSubImage2D.bind(gl);
 gl.texSubImage2D=function(...args){
  const d=drawWitness,im=args.at(-1),candidate=!!d&&args.length===7&&im instanceof OffscreenCanvas,mon=candidate&&args[2]===0&&args[3]===0&&im.width===514&&im.height===191,plan=candidate?planPersistentCRT(d.projection):null,crt=candidate&&args[2]===plan.upload[0]&&args[3]===plan.upload[1]&&im.width===plan.rect[2]&&im.height===plan.rect[3];
  if(mon||crt){need(args[0]===gl.TEXTURE_2D&&args[1]===0&&args[4]===gl.RGBA&&args[5]===gl.UNSIGNED_BYTE,"Exact actual screen transfer ABI");const tex=gl.getParameter(gl.TEXTURE_BINDING_2D);need(tex,"Original screen texture binding");const result=upload(...args);if(mon){need(!screenTexture||screenTexture===tex,"Unexpected monitor texture generation");screenTexture=tex;monitorUploads++;monitorUpload={draw:d.serial,revision:d.monitor.revision,pose:d.monitor.slots["effect:desk-monitors"].commands[0].rasterPose};}else{need(screenTexture&&tex===screenTexture,"Exact current shared CRT texture");crtUploads++;latestCRTCanvas=im;crtUpload={draw:d.serial,serial:d.media.state.serial,revision:d.media.state.revision,rect:plan.rect,atlas:plan.atlas};}return result;}
  return upload(...args);
 };
}
function activeState(){
 const r=runtime.snapshot(),b=backend.snapshot(),d=lastAcceptedDraw;need(r.status==="ready"&&d?.clock.revision===r.revision&&Math.random===pristineRandom&&!mediaConstructing&&mediaConstructions===1,"Exact accepted current active frame");
 const mon=lastDrawCommands.filter(c=>c.key===MONITOR_TARGET),crt=lastDrawCommands.filter(c=>c.key==="wii-crt"),wii=lastDrawCommands.filter(c=>c.kind==="projected-authored-gesture"&&c.gesture==="wii");
 need(mon.length===3&&crt.length===1&&JSON.stringify(mon)===JSON.stringify(d.monitor.slots["effect:desk-monitors"].commands)&&JSON.stringify(crt)===JSON.stringify(d.media.slots["effect:mountain-screen"].commands),"Exact original screen source emission");
 need(b.persistentScreens.textureCount===1&&b.persistentScreens.monitorRevision===d.monitor.revision&&b.persistentScreens.crtSerial===d.media.state.serial&&monitorUpload?.revision===d.monitor.revision&&crtUpload?.serial===d.media.state.serial&&b.persistentScreens.monitorUploads===monitorUploads&&b.persistentScreens.crtUploads===crtUploads&&screenTexture,"Exact current actual texture and owner metadata");
 let wiiOrder=null;if(wii.length){need(wii.length===1&&d.player.state.petPose?.wii&&JSON.stringify(wii[0].state)===JSON.stringify(originalWiiPropState(d.player.state.petPose,d.clock.t,d.clock.reduced)),"Actual exact original Wii prop state");const i=lastDrawCommands.indexOf(wii[0]);need(lastDrawCommands[i-1]?.key==="playerCompact","Exact same-band immediately following body");wiiOrder={index:i,previous:lastDrawCommands[i-1].key,descriptor:wii[0]};}
 return {clock:d.clock,monitor:d.monitor,media:d.media,player:d.player.state,wiiOrder,view:currentView(),runtime:r,backend:b,draw:d.serial,monitorUpload,crtUpload,rng:{constructionCalls:rngCalls.filter(x=>x.construction).length,total:rngCalls.length,calls:structuredClone(rngCalls),firstBowling,mediaConstructions,pristineRestored:Math.random===pristineRandom},typedPropsLocalNotQualified:true};
}
function rawB64(a){let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);}
function readSharedScreen(){
 const gl=glContext,priorRead=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),priorDraw=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING),priorBuffer=gl.getParameter(gl.READ_BUFFER),priorPBO=gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING),stores=[gl.PACK_ALIGNMENT,gl.PACK_ROW_LENGTH,gl.PACK_SKIP_PIXELS,gl.PACK_SKIP_ROWS].map(k=>[k,gl.getParameter(k)]);
 need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"Actual pre-read GL guard");const f=gl.createFramebuffer();need(f,"Actual forensic framebuffer");const raw=new Uint8Array(514*191*4),top=new Uint8Array(raw.length);
 try{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,f);gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,screenTexture,0);need(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"Actual current private screen texture FBO");gl.readBuffer(gl.COLOR_ATTACHMENT0);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);gl.pixelStorei(gl.PACK_ALIGNMENT,1);for(const [k] of stores.slice(1))gl.pixelStorei(k,0);gl.readPixels(0,0,514,191,gl.RGBA,gl.UNSIGNED_BYTE,raw);need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"Actual private screen readback guard");}finally{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,priorRead);gl.readBuffer(priorBuffer);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,priorPBO);for(const [k,v] of stores)gl.pixelStorei(k,v);gl.deleteFramebuffer(f);}
 need(gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)===priorRead&&gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)===priorDraw&&gl.getParameter(gl.READ_BUFFER)===priorBuffer&&gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING)===priorPBO&&stores.every(([k,v])=>gl.getParameter(k)===v)&&!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"Actual GL read state restored");
 for(let y=0;y<191;y++)top.set(raw.subarray((190-y)*514*4,(191-y)*514*4),y*514*4);return top;
}
async function localActive(kind){
 const before=activeState();need(lastCapture?.revision===before.clock.revision&&!document.hidden,"Capture full current frame before local readback");const top=readSharedScreen(),monitor=before.monitor.slots["effect:desk-monitors"].commands[0],m=before.media.state;
 let local,details,actualSource=null;
 if(kind==="monitor"){
  need(monitor.rasterPose.activation>=0&&monitor.rasterPose.t-monitor.rasterPose.activation>=.12&&monitor.rasterPose.t-monitor.rasterPose.activation<=.30,"Actual active original monitor response phase");
  const path=NATIVE_ASSET_ALIASES.deskMonitors.path,row=referenceManifest.files.find(x=>x.destination===path);need(row.sha256==="37bb7fcfc6e94d6186592321972b5a2440eab5ae8fb34829a6590c00b2ecea82","Original monitor source pin");const raw=await verified(by(path),row.sha256,lifetime.signal),im=new Image(),u=URL.createObjectURL(new Blob([raw],{type:"image/webp"}));
  try{im.src=u;await im.decode();need(im.naturalWidth===771&&im.naturalHeight===287,"Original monitor image dimensions");let source=null;const original=createMonitorMotion(im,{makeCanvas(w,h){source=new OffscreenCanvas(w,h);return source;}});original.activate(monitor.rasterPose.activation);original.update(monitor.rasterPose.t,false);local=new Uint8Array(source.getContext("2d").getImageData(0,0,514,191).data);details={pose:monitor.rasterPose,regions:monitorRegions,dimensions:[514,191],sourcePin:row.sha256};original.release();}finally{URL.revokeObjectURL(u);}
 }else{
  need(kind==="crt"&&m.revision.startsWith("bowling:")&&before.player.wii?.playing&&before.player.petPose?.wii?.phase==="bowling"&&before.wiiOrder&&firstBowling,"Actual original bowling source and props");
  const calls=before.rng.calls,first=firstBowling;need(before.rng.constructionCalls===0&&calls.length===3&&first.calls.length===3&&first.screen.crtPaints===first.priorScreen.crtPaints+1&&first.crtUpload.draw===first.draw&&first.crtUpload.serial===first.media.serial&&calls.every(c=>!c.construction&&c.draw?.serial===first.draw&&c.draw?.mediaRevision.startsWith("bowling:")&&c.draw?.wiiStartedAt===before.player.wii.readyAt)&&first.wii.readyAt===before.player.wii.readyAt,"Exactly three real original RNG calls on first actual bowling draw; no later RNG");
  const plan=planPersistentCRT(before.view.projection),[x,y,w,h]=plan.rect,[ax,ay]=plan.atlas;
  need(latestCRTCanvas instanceof OffscreenCanvas&&latestCRTCanvas.width===w&&latestCRTCanvas.height===h&&before.crtUpload.draw===before.draw&&before.crtUpload.serial===m.serial&&!sourceReadDraws.has(before.draw),"Exact current actual CRT scratch after accepted original upload; once per selected draw");
  const existing=latestCRTCanvas.getContext("2d");need(existing&&existing.canvas===latestCRTCanvas,"Existing current genuine OffscreenCanvas context");
  actualSource=new Uint8Array(existing.getImageData(0,0,w,h).data);sourceReadDraws.add(before.draw);
  const source=new OffscreenCanvas(w,h),g=source.getContext("2d",{alpha:true,colorSpace:"srgb"}),state={dataset:{loungeTv:m.power,loungeWii:"playing"},wiiBootAt:before.player.wii.bootAt*1000,wiiStartedAt:before.player.wii.readyAt*1000};let paint,ix=0;
  const noop=()=>{};const {wiiShot}=registerLoungeMedia({registerSprite(id,label,box,fn){if(id==="mountain-screen"){need(JSON.stringify(box)===JSON.stringify([239,386,55,50]),"Original CRT box");paint=fn;}},registerAddition:noop,getContext:()=>g,stage:state,motion:{checked:true},reduce:{matches:false},clockNow:()=>m.sourceTime*1000,shotRandom(){need(ix<3,"Unexpected new original literal shot plan");return calls[ix++].value;},contact:noop,groundStain:noop,halo:(...a)=>paintRadialHalo(g,...a),...worldPaintHelpers(g)});
  need(paint,"Original literal CRT source");g.reset();g.setTransform(plan.local[0],0,0,plan.local[1],plan.local[2],plan.local[3]);g.save();g.translate(239,386);g.lineJoin=g.lineCap="round";paint(m.sourceTime);g.restore();const shot=wiiShot(m.sourceTime*1000);need(ix===3,"Original literal actual RNG replay consumed exactly three values");
  local=new Uint8Array(g.getImageData(0,0,w,h).data);details={plan,shot,dimensions:[w,h],replayCount:ix,actualMediaSerial:m.serial};
 }
 const after=activeState();need(before.draw===after.draw&&before.clock.revision===after.clock.revision&&before.monitor.revision===after.monitor.revision&&before.media.state.serial===after.media.state.serial&&before.rng.total===after.rng.total,"No extra actual source advance/paint during independent reference");
 return {before,details,atlasTopPremult:rawB64(top),referenceStraight:rawB64(local),actualSourceStraight:actualSource?rawB64(actualSource):null,sourceReadDraws:[...sourceReadDraws],frameGuard:true,rendererChanged:false,contextHeld:true};
}

main().catch(stop);
