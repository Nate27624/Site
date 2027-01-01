import {extendNativeOriginalAmbientAssembly} from "./native-original-ambient.js";
// Diagnostic-only projected cat shared-world entry: actual one-surface native runtime,
// with a detached Canvas oracle ONLY on explicit loopback fixture requests.
import {extendNativePondAssembly} from "./native-pond-assembly.js";
import {createWorldPondPainter} from "./pond-painter.js";
import {paintWaterfallCrest} from "../../src/rooms/pond/waterfall-visual.js";
import {createWorldPond} from "./pond-simulation.js";
import {WATER_FLOW_BOX} from "./waterfall-gpu.js";
import {createMultiRegionAssembly,MULTI_REGION_BOXES,MULTI_UI_REGION_BOXES,projectedMugTargets} from "./native-multi-region.js";
import {createNativeUiRuntimePort} from "./native-ui-runtime-port.js";
import {createNativeEntryBootClock,mountNativeProfileExport} from "./native-entry-profile.js";
import {createCombinedProjectedLoungeSpecs,COMBINED_PROJECTED_LOUNGE_LIMITS} from "./native-projected-lounge-catalog.js";
import {PROJECTED_TARGET_LIMITS} from "./native-projected-actor-owner.js";
import {paintPetArm,paintPetGlove} from "./lounge-cat.js";
import {paintCushionContact} from "./lounge-seats.js";
import {sleepBreath} from "../../src/rooms/lounge/cat-sleep.js";
import {createNativeMailboxHit,MAIL_IDS,MAIL_MASKS} from "./native-mailbox-provider.js";
import {registerMailbox} from "../../src/rooms/mailbox/mailbox.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {deskFrame,deskCompactDraw} from "./desk-atlas.js";
import {createSharedBandResolver,createSharedSeatResolver,SHARED_PLAYER_MASKS} from "./native-shared-player-room.js";
import {runVisiblePreflight} from "./native-visible-preflight.js";
import {createNativeWorldRuntime} from "./native-world-runtime.js";
import {createNativeAssetRegistry} from "./native-asset-registry.js";
import {createLibraryShapeGpuProgram} from "./gpu-library-provider.js";
import {createOrderedGpuBackend} from "./gpu-packed-backend.js";
import {prepareDepthOcclusion,createDepthPainter,activeDepth,depthScratchRect,fillDepthImage} from "./depth-occlusion.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {NATIVE_ASSET_ALIASES} from "./native-asset-contract.js";
import {createKitchenActors,kitchenActorIds,paintKitchenActor} from "./kitchen-actors.js";
import {drawTrimmed} from "./trimmed-atlas.js";
import {stoolCell} from "./stool-atlas.js";
import {drawHeading} from "./player-atlas.js";
import {createWorldDrive,createFloorClip,paintDriveShadow,paintDriveAvatar,avatarMaskOverlap} from "./player-drive.js";
import {createSceneGeometry} from "../../src/engine/scene/placement-data.js";
import {frontGap} from "../../src/engine/core/scene-space.js";
import {paintWindmillAtlas} from "./exterior-atlas.js";
import {paintOrreryAtlas} from "./orrery-atlas.js";
import {spriteHit} from "./sprite-hit.js";
const MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630";
const qp=new URLSearchParams(location.search),manual=false,realUi=true,diagnostic=false,lifecycle=qp.get("denseLifecycle")==="1",includeUi=true,loopback=["127.0.0.1","localhost","::1","[::1]"].includes(location.hostname),soft=lifecycle&&loopback&&qp.get("softwareCorrectness")==="1";
const denseAtlas=qp.get("denseAtlas")==="1";
if(!loopback||!lifecycle)throw Error("Exclusive expanded native diagnostic only on loopback");
const profileEnabled=false,stream=false,entryBoot=null;let disposeProfileExport=null;
const canvas=document.querySelector("canvas"),status=document.querySelector("#status"),scopeText=document.querySelector("#scope"),shots=Object.create(null);
let runtime,view,ctxGL,backend,ready=false,witness=null,latest=null,manualTime=0,rafId=0,callbacks=new Map(),captureNext=false,raw=null,oracle=null,targets=null,captureResolve=null,retainedFrame=null;
const stageRoot=new URL("../",location.href),manifestURL=new URL("frozen-art-manifest.json",stageRoot);
const by=(p)=>new URL(p,stageRoot);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
async function verified(url,hash,signal){const r=await fetch(url,{cache:"force-cache",credentials:"same-origin",redirect:"error",signal});if(!r.ok)throw Error("Asset "+r.status+" "+url);const b=await r.arrayBuffer();if(await sha(b)!==hash)throw Error("Unpinned "+url);return b;}
function size(){
 const w=innerWidth,h=innerHeight,density=Math.min(devicePixelRatio,Math.sqrt(2100000/Math.max(1,w*h))),width=Math.max(1,Math.floor(w*density)),height=Math.max(1,Math.floor(h*density)),unit=Math.min((w-2*Math.min(26,Math.max(8,w*.012)))/1344,h/862),left=(w-1344*unit)/2,top=(h-756*unit)/2;
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
 view={w,h,width,height,unit,left,top,skyScale:Math.max(w/1344,h/756)/unit,projection:[width/w*unit,height/h*unit,width/w*left,height/h*top],rects:[[0,0,width,height]]};return view;
}
let fullDrawChecks=0,fullDrawErrors=[];
function identity(){
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:!soft});ctxGL=gl;
 let why=null,renderer=null,vendor=null;
 if(!gl||gl.isContextLost())why="no live WebGL2 context";
 else{const e=gl.getExtension("WEBGL_debug_renderer_info");if(!e)why="GPU identity unavailable";else{
  renderer=String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL));vendor=String(gl.getParameter(e.UNMASKED_VENDOR_WEBGL));const s=renderer+" "+vendor;
  if(/(^|\W)(warp|swiftshader|llvmpipe|softpipe|software|basic render driver|virtualbox|svga3d|virgl)(\W|$)/i.test(s))why="software or virtual renderer: "+renderer;
  else if(!/(intel|nvidia|amd|radeon|apple|adreno|mali|powervr|tegra|qualcomm|arc|geforce)/i.test(s))why="unrecognized GPU: "+renderer;
 }}
 if(why&&(!soft||!gl))throw Error("HOLD: "+why);
 if(gl.getParameter(gl.MAX_VERTEX_ATTRIBS)<13||gl.getParameter(gl.MAX_VARYING_VECTORS)<12)throw Error("HOLD: stroke attribute or varying cap before artwork");
 witness={physicalCandidate:!why,correctnessOnly:!!why,renderer,vendor,reason:why};
 return {ok:true,gl,renderer:renderer??"unknown"};
}
function rawPNG(){
 const w=canvas.width,h=canvas.height,a=new Uint8Array(w*h*4);ctxGL.readPixels(0,0,w,h,ctxGL.RGBA,ctxGL.UNSIGNED_BYTE,a);
 const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d"),img=g.createImageData(w,h);
 for(let y=0;y<h;y++)img.data.set(a.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);
 g.putImageData(img,0,0);return c.toDataURL("image/png");
}
function tick(count=1){
 if(!manual||!Number.isInteger(count)||count<1||count>600)throw Error("Fixture step range");
 for(let n=0;n<count;n++){if(callbacks.size!==1)break;const [id,fn]=callbacks.entries().next().value;callbacks.delete(id);manualTime+=50.001;fn(manualTime);}return runtime.snapshot();
}
function findPoint(box,predicate){const [x,y,w,h]=box;let best=null,error=Infinity;for(let v=y+.5;v<y+h;v++)for(let u=x+.5;u<x+w;u++){const e=(u-x-w/2)**2+(v-y-h/2)**2;if(e<error&&predicate([u,v])){best=[u,v];error=e;}}if(best)return best;throw Error("No original fixture hit "+box);}
function makeTargets(map,assets,includeUi){
 const actor=createKitchenActors(map.kitchenActors),a={};
 for(const id of kitchenActorIds)a[id]=findPoint(map.boxes[id],p=>actor.hit(...p,0,false)===id);
 for(const z of map.stools){const id="stool-"+z.i,m=map.mediaMasks[id],mask=assets.bytes(id+"Hit"),[l,t,r,b]=z.seat.area;a[id]=findPoint([l,t,r-l,b-t],p=>[.27,1,1.3].every(u=>spriteHit(mask,m.size,m.box,p,u)));}
 const meta=assets.json("pondMap"),sourcePond=createWorldPond(assets.bytes("pondWaterHit"),meta.mask.bankBox),F=map.boxes["pond-flight"],source=p=>[15+(p[0]-F[0])*560/F[2],605+(p[1]-F[1])*340/F[3]];
 a.pond=findPoint(map.boxes["pond-surface"],p=>sourcePond.canFeed(...source(p))&&!["frog-hit","turtle-hit"].some(k=>{const [x,y,w,h]=map.boxes[k];return p[0]>=x&&p[0]<=x+w&&p[1]>=y&&p[1]<=y+h;}));
 const o=assets.bytes("orreryHit"),q=assets.bytes("scopeHit");
 a.orrery=findPoint(map.boxes.orrery,p=>[.27,1,1.3].every(u=>spriteHit(o,[339,344],map.boxes.orrery,p,u)&&!spriteHit(q,[158,203],map.boxes["brass-scope"],p,u)));
 if(includeUi){const masks=Object.fromEntries(Object.keys(MAIL_MASKS).map(k=>[k,assets.bytes(k+"Hit")]));const hit=createNativeMailboxHit(map,masks);a.mailbox=findPoint(map.boxes.mailbox,p=>[.27,1,1.3].every(u=>hit(p,u)));}
 const desk=assets.bytes("deskHit");a.desk=findPoint(map.boxes["desk-chair-model"],p=>[.27,1,1.3].every(u=>spriteHit(desk,[159,161],map.boxes["desk-chair-model"],p,u)));
 const B=map.boxes.cat,cat=assets.bytes("catHit"),half=B[2]/2;for(const [side,l] of [["left",B[0]],["right",B[0]+half]])a["cat-"+side]=findPoint([l,B[1],half,B[3]],p=>[.27,1,1.3].every(u=>spriteHit(cat,map.catSprite.size,B,p,u)));
 const seat=createSharedSeatResolver(map,Object.fromEntries(SHARED_PLAYER_MASKS.map(k=>[k,assets.bytes(k+"Hit")])));a["cat-leave"]=[355,304];
 // These are diagnostic source queries only, never another runtime drive
 // owner. Select real wheel contact and nonzero original depth mask support
 // at this exact CSS/backing projection, not a hardcoded visual pose.
 const probe=createWorldDrive(map),band=createSharedBandResolver(map),depth=prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes"));
 const projection={scaleX:view.projection[0],scaleY:view.projection[1],offsetX:view.projection[2],offsetY:view.projection[3],unit:view.unit};
 a["sofa-seat"]=findPoint(map.boxes.sofa,p=>[.27,1,1.3].every(u=>{const q=seat.seat(p,u);return !seat.hit("cat",p,u)&&q?.id==="sofa"&&(q.place.x<406||q.place.x>507)&&!activeDepth(depth,p,u).length;}));
 outer:for(const [l,t,r,b] of MULTI_REGION_BOXES.slice(0,2))for(let y=t+1;y<b;y+=2)for(let x=l+1;x<r;x+=2){
  const p=[x,y];if(band(p)!=="front")continue;probe.reset();const d=probe.update(p,0,view.unit,true);if(d.extension!==1)continue;
  const active=activeDepth(depth,p,view.unit);if(!active.length&&!a.rolling)a.rolling=p;
  if(active.length&&!a.faded){const [ox,oy,w,h]=depthScratchRect(p,projection);if(w*h*2<=65536){
   const data=new Uint8ClampedArray(w*h*4),f=fillDepthImage({data,width:w,height:h},active,p,{...projection,originX:ox,originY:oy});
   if(f.maskedPixels>0)a.faded=p;
  }}
  if(a.rolling&&a.faded)break outer;
 }
 if(!a.rolling||!a.faded)throw Error("Actual rolling and static fade support targets required");
 a.scope=findPoint(map.boxes["brass-scope"],p=>[.27,1,1.3].every(u=>spriteHit(q,[158,203],map.boxes["brass-scope"],p,u)));const city=assets.bytes("cityHit");a.city=findPoint(map.boxes["sky-city"],p=>[.27,1,1.3].every(u=>spriteHit(city,[333,165],map.boxes["sky-city"],p,u)&&!spriteHit(q,[158,203],map.boxes["brass-scope"],p,u)));Object.assign(a,projectedMugTargets(map,assets));a.journal=[590.5,292.5];return a;
}
function evidence(){return {analyticSingleSpriteClips:true,fullDrawChecks,fullDrawErrors,ready,scope:scopeText.textContent,witness,runtime:runtime?.snapshot(),backend:backend?.snapshot(),view,targets,rooms:shots,performanceMeasured:false,fullWorld:false,releaseGatePass:false,oracleEnabled:false,strictVisualQualified:false,denseAtlas,streamRequested:stream,projectedSourceLimits:PROJECTED_TARGET_LIMITS,softwareCpuBudgetBypass:false};}
const preflightLifetime=new AbortController();
window.addEventListener("pagehide",()=>{preflightLifetime.abort();entryBoot?.dispose();disposeProfileExport?.();},{once:true});
async function main(){
 const {map,manifest}=await runVisiblePreflight(document,async({signal,gate})=>{
  gate();size();identity(); // strict hardware HOLD before art allocation; software loopback correctness only
  gate();const map=JSON.parse(new TextDecoder().decode(await verified(by("test/world.json"),MAP,signal)));
  gate();const manifest=JSON.parse(new TextDecoder().decode(await verified(manifestURL,MANIFEST,signal)));
  gate();return {map,manifest};
 },{signal:preflightLifetime.signal});
 const observe=(id,s,c)=>{shots[id]={...s,clock:c};},assembly=extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{includeUi,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:true,observe}),map,{observe}),map,{observe});
 scopeText.textContent=assembly.fixture.effects.join(", ")+"; excluded "+assembly.fixture.excludedSlotKeys.join(", ");

 runtime=createNativeWorldRuntime({...assembly,registryFactory:o=>createNativeAssetRegistry({...o,stageRoot:stageRoot.href,manifestURL:manifestURL.href,...(stream?{decodeStrategy:"stream",measureBoot:true}:{}),...(includeUi?{mailboxRoot:new URL("test/mail-glyphs/",stageRoot).href}:{})}),
  backendFactory({images,sizes,map,assets,hidden,onLost,deferTextureUploads=false,retainTexture,persistentScreenSource,typedGestureProvider}){
   if(diagnostic||lifecycle)targets=makeTargets(map,assets,includeUi);
   const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>identity(),hidden,onLost,deferTextureUploads,retainTexture,persistentScreenSource,typedGestureProvider,maxCommands:assembly.maxCommands,maxPixels:20_000_000,denseImmutableAtlas:denseAtlas,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,nativeTargets:{"desk-monitors-target":{width:514,height:191,raster:true,stencil:false}},boundedLibraryStencilMarks:true,batchedNativeStrokes:true,analyticSingleSpriteClips:true,shapeFactory:createLibraryShapeGpuProgram,maxMeshVertices:2048,enableStencilScopes:true,enableNativeSpriteShadows:true,depthData:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes"))});backend=gpu;
   if(gpu.ok){const a=gpu.snapshot();if(a.pages!==2||a.uploads!==55||a.allocatedPixels!==17777160||a.uploadedPixels!==16697299||a.analyticSingleSpriteClip?.enabled!==true||a.strokeBatch?.enabled!==true||a.strokeBatch?.bufferBytes!==13312){gpu.dispose();throw Error("HOLD exact analytic clip/atlas/ordered stroke runtime ABI");}}
   if(!gpu.ok)return gpu;
   if(!assembly.capabilities.every(c=>gpu.capabilities.includes(c))){gpu.dispose();throw Error("Missing actual native pond backend capability");}
   return {...gpu,draw(commands,projection,rects){const ok=gpu.draw(commands,projection,rects);if(ok){const err=ctxGL.getError(),lost=ctxGL.isContextLost();fullDrawChecks++;if(err!==ctxGL.NO_ERROR||lost){fullDrawErrors.push({err,lost});throw Error("Full draw GL failure");}}if(ok&&diagnostic&&captureNext){raw=rawPNG();captureNext=false;if(captureResolve){const resolve=captureResolve;captureResolve=null;queueMicrotask(()=>resolve({raw,evidence:evidence()}));}}return ok;}};
  },
  readView:size,projectPointer:(e,v)=>({point:[(e.clientX-v.left)/v.unit,(e.clientY-v.top)/v.unit],unit:v.unit}),
  reduced:()=>matchMedia("(prefers-reduced-motion: reduce)").matches,
  uiFactory:opts=>createNativeUiRuntimePort({...opts,resolveAsset:n=>new URL("assets/"+n,stageRoot).href}),debugTrace:diagnostic||lifecycle,profile:profileEnabled,
  ...(manual?{request(fn){const id=++rafId;callbacks.set(id,fn);return id;},cancel:id=>callbacks.delete(id),now:()=>manualTime,wallNow:()=>1700000000000+manualTime}:{}),
  onError:e=>{status.textContent=String(e);window.__MULTI_ERROR=String(e);}
 });
 for(const type of ["pointermove","pointerdown","pointerup","pointercancel","pointerleave","click"])canvas.addEventListener(type,e=>runtime.handlePointer(e));
 window.addEventListener("resize",()=>runtime.invalidateView());canvas.addEventListener("webglcontextrestored",e=>runtime.restoreContext(e));window.addEventListener("pagehide",()=>runtime.dispose(),{once:true});
 const start=runtime.start();
 if(manual){
  for(let i=0;i<800&&runtime.snapshot().status!=="first-frame"&&runtime.snapshot().status!=="failed";i++)await new Promise(r=>setTimeout(r,20));
  if(runtime.snapshot().status==="first-frame")tick();
 }
 await start;ready=true;status.textContent="Scoped native dense analytic clip lifecycle — 53 slots selected, 7 explicitly held; strict original visual and hardware qualification not established."; if(profileEnabled){
  const first=runtime.snapshot().profiler;entryBoot.submitted(first.firstSubmissionAtMs);
  const readProfile=()=>{
   const r=runtime.snapshot(),b=backend.snapshot(),v=view;
   return {schema:"realm-native-profile-v2",scope:"Scoped native normal route, JavaScript/CPU successful submissions only; no physical scanout or GPU duration",
    sourceSeal:{worldMapSHA256:MAP,artManifestSHA256:MANIFEST,scope:scopeText.textContent},fullWorld:r.fullWorld,releaseQualified:false,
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

 if(lifecycle)window.__MULTI=Object.freeze({evidence});
 if(diagnostic)window.__MULTI=Object.freeze({tick,evidence,capture(){if(document.hidden||captureNext)throw Error("Cannot capture hidden or busy frame");captureNext=true;runtime.invalidateView();if(manual){for(let i=0;i<3&&captureNext;i++)tick();if(captureNext||!raw)throw Error("No native frame captured");return {raw,evidence:evidence()};}return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{captureNext=false;captureResolve=null;reject(Error("No native UI frame captured"));},5000);captureResolve=x=>{clearTimeout(timer);resolve(x);};});}});
 window.__MULTI_READY=true;
}
main().catch(e=>{entryBoot?.dispose();status.textContent=String(e);window.__MULTI_ERROR=String(e);console.error(e);});
