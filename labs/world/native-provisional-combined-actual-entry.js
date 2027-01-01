import {extendHeldPuppyRoomAssembly} from "./native-held-puppy-room.js";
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
import {spriteHit} from "./sprite-hit.js";
const mugReceipts=[],mugCaptures=new Map(); let exhaustSubmitted=0,exhaustCelFrames=new Set(),exhaustLastFlame=0; const combinedRooms={}; let combinedTargets=null, combinedFailure=null;
function combinedError(e){return {message:String(e?.message??e),stack:String(e?.stack??''),cause:e?.cause?combinedError(e.cause):null};}
function combinedPick(map,assets){
 const hit=(id,p)=>{const m=id==="cat"?{size:map.catSprite.size,box:map.boxes.cat}:map.mediaMasks[id];return spriteHit(assets.bytes(id+"Hit"),m.size,m.box,p,.5);};
 const [x,y,w,h]=map.boxes.cat;
 function find(side,cat){let best=null,score=Infinity;
  for(let v=cat?y+.5:379.5;v<(cat?y+h:409);v++)for(let u=cat?x+.5:406.5;u<(cat?x+w:507);u++){
   if((u<(cat?x+w/2:455))!==(side==="left"))continue;
   const p=[u,v];if(cat?!hit("cat",p):(!hit("sofa",p)||hit("cat",p)||hit("coffee-table",p)||hit("lounge-books",p)))continue;
   const q=(u-(cat?x+w*(side==="left"?.30:.70):side==="left"?412:494))**2+(v-(cat?y+h*.55:side==="left"?402:385))**2;
   if(q<score){score=q;best=p;}
  }if(!best)throw Error("P0 exact target not found "+side+" "+cat);return best;
 }
 return {catLeft:find("left",true),catRight:find("right",true),sofaLeft:find("left",false),sofaRight:find("right",false),leave:[355,304],far:[660,570]};
}

const SOURCE="__ACTUAL_COMBINED_COMMIT__",ENTRY_REVISION="private-provisional-cat-dog-cursor-combined-2027-01-01";
const MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630";
const SIDECAR="4aa0955c27a62cfa57c84e757817df393da9989c73270ac3c7003ac070d2dc7a",RAW="f93164eb5ae3aafa61bd492afa0527fb92bf7f4fe57f895de54d64567a203ac2";
const qp=new URLSearchParams(location.search),dog=qp.get("dog")!=="0",soft=qp.get("softwareCorrectness")==="1",profileEnabled=true,entryBoot=createNativeEntryBootClock(document);
if(!["127.0.0.1","localhost","[::1]"].includes(location.hostname)||!soft)throw Error("Private loopback SwiftShader actual fixture only");
const canvas=document.querySelector("canvas"),status=document.querySelector("#status"),scopeText=document.querySelector("#scope"),lifetime=new AbortController();
let runtime,backend,hostPort,witness,referenceBytes,rawSkyRetired,disposeProfileExport,stopped=false,sourceFrame=null,sourceState=null,glRef=null,rgbaTexture=null,depthTexture=null,latestAlpha=null,lastGroup=null,actualCommands=null,rawCapture=null,rgbaWrites=0,r8Writes=0;
const instr=new WeakSet();
function instrument(gl){if(instr.has(gl))return;instr.add(gl);const tex=gl.texSubImage2D.bind(gl);gl.texSubImage2D=(...a)=>{const r=tex(...a);if(a.length===7&&a[2]===1364&&a[3]===2505&&a[6]?.width===64&&a[6]?.height===48){rgbaTexture=gl.getParameter(gl.TEXTURE_BINDING_2D);rgbaWrites++;}if(a.length===9&&a[2]===260&&a[3]===0&&a[4]===64&&a[5]===48&&a[6]===gl.RED){depthTexture=gl.getParameter(gl.TEXTURE_BINDING_2D);latestAlpha=Array.from(a[8]);r8Writes++;}return r;};}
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
 if(!gl||gl.isContextLost()||!/swiftshader/i.test(renderer??""))throw Error("HOLD: explicit software-diagnostic renderer only: "+why);
 glRef=gl;instrument(gl);witness={physicalCandidate:!soft,correctnessOnly:soft,renderer,vendor,reason:why};return {ok:true,gl,renderer};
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
 const base=extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{observe:(id,state,clock)=>{combinedRooms[id]={state,clock};},includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:true,includeLabPuppy:dog,continuousCustomPointer:true,includePlayerExhaust:true}),map),map);
 const assembly=dog?extendHeldPuppyRoomAssembly(base,map,{observe(s,e){sourceFrame=s;sourceState=e;}}):base;
 need(assembly.fixture.slotKeys.length===53+Number(dog)&&assembly.fixture.excludedSlotKeys.length===7-Number(dog),"HOLD exact selected scope drift");
 scopeText.textContent=(53+Number(dog))+" selected; held "+assembly.fixture.excludedSlotKeys.join(", ")+"; static compact qualification outside monitor/CRT supports only; no full-world or physical FPS qualification.";
 runtime=createNativeWorldRuntime({...assembly,viewAuthority:authority,privatePortalOpening:true,
  registryFactory:o=>createNativeAssetRegistry({...o,stageRoot:stageRoot.href,manifestURL:manifestURL.href,mailboxRoot:new URL("test/mail-glyphs/",stageRoot).href,privateProjectionBorrow:true,privatePackedSkyRuntime:true,privatePuppyRuntime:dog,measureBoot:profileEnabled}),
  backendFactory({images,sizes,map,assets,hidden,onLost,deferTextureUploads=false,verifiedProjectionBorrow,retainTexture,persistentScreenSource,typedGestureProvider,initialView,privatePackedSkyRuntime=false,puppyRasterProvider=null,privatePortalOpeningPort=null}){
   need(privatePackedSkyRuntime&&Object.keys(images).length===54&&assets.rawSkySnapshot().rawBytes===4064256&&!deferTextureUploads&&persistentScreenSource?.owns&&typedGestureProvider?.owns,"HOLD exact eager typed source");
   combinedTargets??=combinedPick(map,assets);
   const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>identity(),hidden,onLost,retainTexture,persistentScreenSource,typedGestureProvider,puppyRasterProvider,privatePortalOpeningPort,maxCommands:assembly.maxCommands,maxPixels:20_000_000,denseImmutableAtlas:true,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,boundedLibraryStencilMarks:true,batchedNativeStrokes:true,analyticSingleSpriteClips:true,shapeFactory:(gl,n)=>createLibraryShapeGpuProgram(gl,n,{allowExhaust:true}),maxMeshVertices:2048,enableStencilScopes:true,enableNativeSpriteShadows:true,nativeTargets:{[MONITOR_TARGET]:{width:514,height:191,stencil:false,raster:true}},depthData:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes")),privatePackedSkySource:{token:verifiedProjectionBorrow},privateResponsiveProjection:{token:verifiedProjectionBorrow,map,measurement:initialView.authority,manifestBytes:referenceBytes,fetchBytes:async p=>{
    const row=rows.get(p);need(row,"Foreign projected source request");return verified(by(p),row.sha256,lifetime.signal);
   }}});
   backend=gpu;if(!gpu.ok)return gpu;
   const a=gpu.snapshot();rawSkyRetired=assets.rawSkySnapshot();
   if(a.pages!==2||a.allocatedPixels!==17777160||a.uploads!==55||a.privateBootProjection.acceptedRawBytes!==4064256||rawSkyRetired.rawBytes!==0||!rawSkyRetired.consumed||!a.strokeBatch?.enabled||a.strokeBatch.bufferBytes!==13312||!a.analyticSingleSpriteClip.enabled||!a.persistentScreens||!a.typedGestures||!a.sharedActorTransaction||a.projectedTargets!==undefined||!gpu.capabilities.includes("native-private-packed-sky-source")||!assembly.capabilities.every(c=>gpu.capabilities.includes(c))){gpu.dispose();throw Error("HOLD exact dense packed sky atlas/capability inventory drift");}
   return {...gpu,draw(commands,projection,rects,portalOpeningFrame=null){let ok;try{ok=gpu.draw(commands,projection,rects,portalOpeningFrame);}catch(e){combinedFailure=combinedError(e);throw e;}if(ok){actualCommands=commands.slice();const sip=combinedRooms['player-room']?.state?.state?.sipPose,parts=commands.filter(c=>c.kind==='projected-authored-gesture'&&c.gesture==='mug').map(c=>c.part);if(sip&&parts.length){const revision=combinedRooms['player-room'].state.state.revision;if(mugReceipts.at(-1)?.revision!==revision){mugReceipts.push({revision,name:sip.name,parts,source:sip});if(mugReceipts.length>256)mugReceipts.shift();}if(sip.holding&&sip.contact>.7&&parts.includes("arm")&&parts.includes("glove")&&!mugCaptures.has(sip.name)){const [sx,sy,tx,ty]=projection,[px,py]=sip.point,x0=Math.max(0,Math.floor((px-45)*sx+tx)),x1=Math.min(canvas.width,Math.ceil((px+45)*sx+tx)),top=Math.max(0,Math.floor((py-58)*sy+ty)),bottom=Math.min(canvas.height,Math.ceil((py+28)*sy+ty)),w=x1-x0,h=bottom-top;if(w>0&&h>0){const rgba=new Uint8Array(w*h*4);glRef.readPixels(x0,canvas.height-bottom,w,h,glRef.RGBA,glRef.UNSIGNED_BYTE,rgba);let bytes="";for(let i=0;i<rgba.length;i+=4096)bytes+=String.fromCharCode(...rgba.subarray(i,i+4096));mugCaptures.set(sip.name,{revision,name:sip.name,parts,source:sip,w,h,rgba:btoa(bytes)});}}}const flames=commands.filter(c=>c.kind==='shape'&&c.shape==='exhaust-cel'&&c.cel<4);exhaustLastFlame=flames.length;exhaustSubmitted+=flames.length;for(const c of flames)exhaustCelFrames.add(c.cel);lastGroup=commands.find(c=>c.kind==="avatar-depth")??null;if(rawCapture){const r=rawCapture;rawCapture=null;try{const rgba=new Uint8Array(canvas.width*canvas.height*4);glRef.readPixels(0,0,canvas.width,canvas.height,glRef.RGBA,glRef.UNSIGNED_BYTE,rgba);const local=new Uint8Array(64*48*4),fbo=glRef.createFramebuffer();if(rgbaTexture){try{glRef.bindFramebuffer(glRef.FRAMEBUFFER,fbo);glRef.framebufferTexture2D(glRef.FRAMEBUFFER,glRef.COLOR_ATTACHMENT0,glRef.TEXTURE_2D,rgbaTexture,0);need(glRef.checkFramebufferStatus(glRef.FRAMEBUFFER)===glRef.FRAMEBUFFER_COMPLETE,"Actual puppy rgba framebuffer");glRef.readPixels(1364,2505,64,48,glRef.RGBA,glRef.UNSIGNED_BYTE,local);}finally{glRef.bindFramebuffer(glRef.FRAMEBUFFER,null);glRef.deleteFramebuffer(fbo);}}else glRef.deleteFramebuffer(fbo);let readAlpha=null;if(depthTexture&&lastGroup?.flags?.labPuppy){const df=glRef.createFramebuffer();try{glRef.bindFramebuffer(glRef.FRAMEBUFFER,df);glRef.framebufferTexture2D(glRef.FRAMEBUFFER,glRef.COLOR_ATTACHMENT0,glRef.TEXTURE_2D,depthTexture,0);need(glRef.checkFramebufferStatus(glRef.FRAMEBUFFER)===glRef.FRAMEBUFFER_COMPLETE,"Actual puppy depth framebuffer");const format=glRef.getParameter(glRef.IMPLEMENTATION_COLOR_READ_FORMAT),type=glRef.getParameter(glRef.IMPLEMENTATION_COLOR_READ_TYPE),components=format===glRef.RED?1:format===glRef.RGBA?4:0;need(components>0&&type===glRef.UNSIGNED_BYTE,"Actual puppy R8 read format");const bytes=new Uint8Array(3072*components);glRef.readPixels(260,0,64,48,format,type,bytes);readAlpha=Array.from({length:3072},(_,i)=>bytes[i*components]);}finally{glRef.bindFramebuffer(glRef.FRAMEBUFFER,null);glRef.deleteFramebuffer(df);}}need(glRef.getError()===glRef.NO_ERROR,"Actual draw diagnostic GL error");const image=new ImageData(canvas.width,canvas.height);for(let y=0;y<canvas.height;y++)image.data.set(rgba.subarray((canvas.height-y-1)*canvas.width*4,(canvas.height-y)*canvas.width*4),y*canvas.width*4);const tmp=document.createElement("canvas");tmp.width=canvas.width;tmp.height=canvas.height;tmp.getContext("2d").putImageData(image,0,0);r.resolve({png:tmp.toDataURL("image/png"),local:Array.from(local),group:lastGroup,sourceState,sourceFrame,latestAlpha,readAlpha,rgbaWrites,r8Writes,backend:gpu.snapshot()});}catch(e){r.reject(e);}}}return ok;}};
  },readView:()=>{throw Error("Legacy mutable view invoked");},projectPointer:(e,v)=>({point:[(e.clientX-v.left)/v.unit,(e.clientY-v.top)/v.unit],unit:v.unit}),
  reduced:()=>matchMedia("(prefers-reduced-motion: reduce)").matches,uiFactory:opts=>{hostPort=createNativeUiRuntimePort({...opts,privateMountedHost:true,continuousPointerPresentation:true,resolveAsset:n=>new URL("assets/"+n,stageRoot).href});return hostPort;},profile:profileEnabled,eventProfile:profileEnabled,debugTrace:true,debugInputQueue:true,onError
 });
 for(const type of ["pointermove","pointerdown","pointerup","pointercancel","pointerleave","click"])canvas.addEventListener(type,e=>{if(type==="pointerleave"&&e.relatedTarget&&document.querySelector("#world-ui-stage")?.contains(e.relatedTarget))return;runtime.handlePointer(e,runtime.inputIngress.receive(e,"scene"));});
 window.__COMBINED=Object.freeze({mugCapture:name=>mugCaptures.get(name)??null,snapshot:()=>({runtime:runtime?.snapshot(),backend:backend?.snapshot(),host:hostPort?.privateHostSnapshot(),rooms:combinedRooms,targets:combinedTargets,mugReceipts:[...mugReceipts],exhaustEvidence:{submittedFlame:exhaustSubmitted,lastFlame:exhaustLastFlame,celFrames:[...exhaustCelFrames]},commands:actualCommands?.map(c=>({kind:c.kind,key:c.key,band:c.band,gesture:c.gesture,flags:c.flags,shape:c.shape,cel:c.cel,celScale:c.celScale}))??[],witness,sourceState,rgbaWrites,r8Writes,lastGroup,combinedFailure,hidden:document.hidden,view:currentView()}),lose:()=>{window.__combinedLoss=glRef.getExtension("WEBGL_lose_context");need(window.__combinedLoss,"Context-loss extension");window.__combinedLoss.loseContext();},restore:()=>window.__combinedLoss.restoreContext()});
 await runtime.start();const first=runtime.snapshot(),host=hostPort.privateHostSnapshot();
 need(first.status==="ready"&&!first.viewAuthority.blocked&&!first.viewAuthority.inputLocked&&host.phase==="open"&&host.finalFloor===first.viewAuthority.ingressBoundary&&host.publications===first.viewAuthority.ingressEpoch,"HOLD original final guarded owner publication");
 status.textContent="Private cat + puppy + continuous pointer combined correctness route; scoped portal opening only; full passage and UI latency held; original fast exhaust restored provisionally. No physical-qualified release.";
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
 window.__PUPPY=Object.freeze({evidence:()=>({dog,witness,sourceState,sourceFrame,rgbaWrites,r8Writes,latestAlpha,lastGroup,runtime:runtime.snapshot(),backend:backend.snapshot(),view:currentView(),currentCommands:actualCommands?.length??0}),capture:()=>{if(rawCapture||document.hidden)throw Error("Capture unavailable");return new Promise((resolve,reject)=>{rawCapture={resolve,reject};setTimeout(()=>{if(rawCapture?.resolve===resolve){rawCapture=null;reject(Error("Actual capture timeout"));}},10000);});}});
 window.__NATIVE_READY=true;
}
main().catch(terminal);
