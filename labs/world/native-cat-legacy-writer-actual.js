import {extendNativeOriginalAmbientAssembly} from "./native-original-ambient.js";
import {extendNativePondAssembly} from "./native-pond-assembly.js";
import {createMultiRegionAssembly,projectedMugTargets} from "./native-multi-region.js";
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
import {planPersistentCRT,CRT_ATLAS_VERTEX,CRT_ATLAS_FRAGMENT} from "./native-persistent-screen-batch.js";
import {planCatDreamGeometry,catDreamSparseTransferRows,CAT_DREAM_RESERVED} from "./native-cat-dream-pending-geometry.js";
import {CAT_DREAM_CONTROLLER_CAP} from "./native-cat-dream-controller-witness.js";
import {drawCatSleepMarks} from "../../src/rooms/lounge/cat-sleep.js";
import {paintInBox} from "./painter-slots.js";
import {MONITOR_TARGET} from "./native-monitor-provider.js";
import {spriteHit} from "./sprite-hit.js";
import {createNativeMailboxHit,MAIL_MASKS} from "./native-mailbox-provider.js";
// Internal loopback-only actual responsive correctness fixture. No normal
// entry selection, deployment, or physical performance claim.
const MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630";
const qp=new URLSearchParams(location.search),software=qp.get("softwareCorrectness")==="1",joint=true,arm=qp.get("arm"),legacy=arm==="legacy";
if(!["127.0.0.1","localhost","::1","[::1]"].includes(location.hostname)||qp.get("diagnostic")!=="1"||!software||!["source","legacy"].includes(arm))throw Error("Private loopback actual responsive witness only");
const need=(ok,m)=>{if(!ok)throw Error(m);};
const canvas=document.querySelector("canvas"),status=document.querySelector("#status"),scopeText=document.querySelector("#scope"),lifetime=new AbortController();
const OwnedOffscreen=globalThis.OffscreenCanvas,trackedScratch=[];
globalThis.OffscreenCanvas=class extends OwnedOffscreen{constructor(w,h){super(w,h);if((w===514&&h===191)||(w===70&&h===80))trackedScratch.push(this);}};
let rooms={},textureWitness=null,runtime,backend,hostPort,witness,heldClock,firstCapture=null,lastCapture=null,lastDrawCommands=null,pendingCapture=false,referenceManifest,referenceMap,referenceBytes,stopped=false,diagnosticFrames=0,targets=null,delayArmed=false,delayRelease=null,delayHit=false,loseAtDraw=false,glContext=null,lossExt=null,backendGenerations=0,errors=[];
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
 const observe=(id,state,clock)=>{if(["player-room","lounge-media","desk-monitor"].includes(id))rooms[id]={...state,clock};};
 const assembly=extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{observe,includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:true,includeCatDreamWitness:true}),map),map);
 need(assembly.fixture.slotKeys.length===54,"Exact explicit 54 slot inventory");
 scopeText.textContent="54 private selected; held "+assembly.fixture.excludedSlotKeys.join(", ")+"; actual stable source-order comparator only.";
 runtime=createNativeWorldRuntime({...assembly,viewAuthority:authority,privateActorFrameSourceOnly:true,privateCatDreamSourceOnly:true,privateCatDreamWriterSourceOnly:true,privateCatLegacyOrderActualOnly:true,privateCatLegacyOrderWriterOnly:legacy,wallNow:()=>1700000000000,
  registryFactory:o=>createNativeAssetRegistry({...o,stageRoot:stageRoot.href,manifestURL:manifestURL.href,mailboxRoot:new URL("test/mail-glyphs/",stageRoot).href,privateProjectionBorrow:true,measureBoot:true}),
  backendFactory({images,sizes,map,assets,hidden,onLost,deferTextureUploads=false,verifiedProjectionBorrow,retainTexture,persistentScreenSource,typedGestureProvider,initialView,canonicalActorSourcePort}){
   need(!deferTextureUploads&&persistentScreenSource?.owns&&typedGestureProvider?.owns,"Exact eager typed media source");
   targets??={...projectedMugTargets(map,assets),catLeft:findCat(map,assets,"left"),catRight:findCat(map,assets,"right"),"cat-leave":[355,304],monitor:[995,332],wii:[272.5,457.5],mailbox:findMailbox(map,assets)};
   const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>{const a=identity();textureWitness=trackTextureWitness(a.gl);return a;},hidden,onLost,retainTexture,persistentScreenSource,typedGestureProvider,canonicalActorSourcePort,privateCatDreamSourceOnly:true,privateCatDreamWriterSourceOnly:true,maxCommands:assembly.maxCommands,maxPixels:20_000_000,denseImmutableAtlas:true,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,boundedLibraryStencilMarks:true,batchedNativeStrokes:true,analyticSingleSpriteClips:true,shapeFactory:createLibraryShapeGpuProgram,maxMeshVertices:2048,enableStencilScopes:true,enableNativeSpriteShadows:true,nativeTargets:{[MONITOR_TARGET]:{width:514,height:191,stencil:false,raster:true}},depthData:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes")),privateResponsiveProjection:{token:verifiedProjectionBorrow,map,measurement:initialView.authority,manifestBytes:referenceBytes,fetchBytes:async p=>{
    const row=rows.get(p);need(row,"Foreign projected source request");
    if(delayArmed&&!delayHit){delayHit=true;await new Promise(r=>{delayRelease=r;});delayArmed=false;delayRelease=null;}
    return verified(by(p),row.sha256,lifetime.signal);
   }}});
   backend=gpu;backendGenerations++;if(!gpu.ok)return gpu;const a=gpu.snapshot();
   if(a.pages!==2||a.allocatedPixels!==17777160||a.uploads!==55||!a.strokeBatch?.enabled||a.strokeBatch.bufferBytes!==13312||!a.analyticSingleSpriteClip.enabled||!assembly.capabilities.filter(c=>c!==CAT_DREAM_CONTROLLER_CAP).every(c=>gpu.capabilities.includes(c))){gpu.dispose();throw Error("Exact 53 atlas/capability inventory drift: "+JSON.stringify({pages:a.pages,allocatedPixels:a.allocatedPixels,uploads:a.uploads,stroke:a.strokeBatch,analytic:a.analyticSingleSpriteClip,missing:assembly.capabilities.filter(c=>c!==CAT_DREAM_CONTROLLER_CAP&&!gpu.capabilities.includes(c))}));}
   return {...gpu,draw(cmds,projection,rects,receipt){
    const ok=gpu.draw(cmds,projection,rects,receipt);if(ok&&loseAtDraw){loseAtDraw=false;need(lossExt,"No actual loss extension");lossExt.loseContext();}
    if(ok&&!glContext.isContextLost()&&(!firstCapture||pendingCapture)){const cap=captureFrame(cmds,projection,typedGestureProvider);lastDrawCommands=cmds.slice();lastCapture=cap;if(!firstCapture)firstCapture=cap;pendingCapture=false;}
    return ok;
   }};
  },readView:()=>{throw Error("Legacy mutable view invoked");},projectPointer:(e,v)=>({point:[(e.clientX-v.left)/v.unit,(e.clientY-v.top)/v.unit],unit:v.unit}),
  request:heldClock.request,cancel:heldClock.cancel,reduced:()=>matchMedia("(prefers-reduced-motion: reduce)").matches,uiFactory:opts=>{hostPort=createNativeUiRuntimePort({...opts,privateMountedHost:true,resolveAsset:n=>new URL("assets/"+n,stageRoot).href});return hostPort;},debugTrace:true,debugInputQueue:true,profile:false,onError:error
 });
 for(const type of ["pointermove","pointerdown","pointerup","pointercancel","pointerleave","click"])canvas.addEventListener(type,e=>runtime.handlePointer(e,runtime.inputIngress.receive(e,"scene")));
 await runtime.start();need(runtime.snapshot().status==="ready"&&runtime.snapshot().submitted===1&&firstCapture,"Exact first real guarded compose");
 status.textContent="Private stable cat source-order comparator; no physical timing or release claim.";
 window.__PRIVATE_DIAG=Object.freeze({snapshot,first:()=>firstCapture,step:n=>heldClock.permit(n),capture:async()=>{pendingCapture=true;await heldClock.permit(1);need(!pendingCapture,"No actual captured draw");return lastCapture;},targets:()=>targets,pose,retire:()=>{runtime.dispose();heldClock.stop();const live=trackedScratch.filter(s=>s.width>1&&s.height>1);return {live:live.map(s=>[s.width,s.height]),snapshot:backend.snapshot()};}});
 window.__NATIVE_READY=true;
}
function snapshot(){return {view:currentView(),runtime:runtime.snapshot(),backend:backend.snapshot(),host:hostPort.privateHostSnapshot(),witness,sourceManifest:MANIFEST,joint,legacy,pose:pose(),diagnosticFrames,heldClock:heldClock.snapshot(),backendGenerations,delayed:delayHit&&!!delayRelease,errors,fullWorld:false,releaseQualified:false};}
function encodeRaw(data,w,h){
 const c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d",{alpha:false}).putImageData(new ImageData(data,w,h),0,0);return c.toDataURL("image/png").split(",")[1];
}
function rawPNG(){
 const gl=canvas.getContext("webgl2"),w=canvas.width,h=canvas.height,bytes=new Uint8Array(w*h*4),out=new Uint8ClampedArray(bytes.length);
 gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"actual full-frame GPU read/error guard");
 for(let y=0;y<h;y++)out.set(bytes.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);return encodeRaw(out,w,h);
}
function pose(){const f=rooms["player-room"]?.state,m=rooms["lounge-media"]?.state,d=rooms["desk-monitor"];return {revision:f?.revision??null,t:f?.t??null,petPose:f?.petPose??null,sipPose:f?.sipPose??null,catLayer:f?.catLayer??false,bagLayer:f?.bagLayer??false,band:f?.band??null,wiiWake:f?.wiiWake??null,media:m?{revision:m.revision,serial:m.serial,power:m.power,sourceTime:m.sourceTime}:null,monitor:d?{revision:d.revision,activation:d.activation,still:d.still}:null};}
function findCat(map,assets,side){
 const box=map.boxes.cat,mask=assets.bytes("catHit"),[x,y,w,h]=box;let best=null,err=Infinity;
 for(let v=y+.5;v<y+h;v++)for(let u=x+(side==="left"?0:w/2)+.5;u<x+(side==="left"?w/2:w);u++){const q=(u-x-(side==="left"?w/4:3*w/4))**2+(v-y-h/2)**2;if(q<err&&[.27,1,1.3].every(z=>spriteHit(mask,map.catSprite.size,box,[u,v],z))){best=[u,v];err=q;}}
 need(best,"Exact original cat hit");return best;
}
// Diagnostic-only readback from existing actor texture identities. No new
// renderer texture/target or product readback; temporary forensic FBO only.
function trackTextureWitness(gl){
 let bound=null,serial=0;const rows=new Map();
 const bind=gl.bindTexture.bind(gl),image=gl.texImage2D.bind(gl),storage=gl.texStorage2D.bind(gl),del=gl.deleteTexture.bind(gl),sub=gl.texSubImage2D.bind(gl);
 gl.bindTexture=(target,t)=>{if(target===gl.TEXTURE_2D)bound=t;return bind(target,t);};
 gl.texImage2D=(...a)=>{const z=image(...a);if(a.length===9&&a[2]===gl.RGBA8&&a[3]===514&&a[4]===191)rows.set(bound,{kind:"screen",w:514,h:191,serial:++serial,uploads:0});return z;};
 gl.texStorage2D=(...a)=>{const z=storage(...a);if(a[2]===gl.RGBA8&&a[3]<=128&&a[4]<=128)rows.set(bound,{kind:"typed",w:a[3],h:a[4],serial:++serial,uploads:0});return z;};
 gl.texSubImage2D=(...a)=>{const z=sub(...a);const q=rows.get(bound);if(q)q.uploads++;return z;};
 gl.deleteTexture=t=>{rows.delete(t);return del(t);};
 const b64=bytes=>{let s="";for(let k=0;k<bytes.length;k+=8192)s+=String.fromCharCode(...bytes.subarray(k,k+8192));return btoa(s);};
 function capture(){
  const selected=[...rows].filter(([,r])=>r.uploads>0).sort((a,b)=>a[1].serial-b[1].serial);
  need(selected.filter(([,r])=>r.kind==="screen").length===1&&selected.filter(([,r])=>r.kind==="typed").length<=2,"Exact forensic actor texture inventory");
  const old=gl.getParameter(gl.FRAMEBUFFER_BINDING),fbo=gl.createFramebuffer(),out=[];
  try{gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
   for(const [tex,r] of selected){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);need(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"Actor texture forensic framebuffer");const bytes=new Uint8Array(r.w*r.h*4);gl.readPixels(0,0,r.w,r.h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"Actor raw texture read error");out.push({...r,raw:b64(bytes)});}
  }finally{gl.bindFramebuffer(gl.FRAMEBUFFER,old);gl.deleteFramebuffer(fbo);}
  need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"Actor forensic restore error");return out;
 }
 return {capture};
}
function captureFrame(cmds,p,typedProvider){
 const typed=cmds.filter(c=>c.kind==="projected-authored-gesture"),plan=typedProvider.plan(typed,p);
 const screens=cmds.filter(c=>c.kind==="native-target-group").map(c=>{const xs=c.quad.filter((_,i)=>i%2===0).map(x=>p[0]*x+p[2]),ys=c.quad.filter((_,i)=>i%2===0?false:true).map(y=>p[1]*y+p[3]);return [Math.floor(Math.min(...xs))-2,Math.floor(Math.min(...ys))-2,Math.ceil(Math.max(...xs))+2,Math.ceil(Math.max(...ys))+2];});
 const [x,y,w,h]=planPersistentCRT(p).rect,props=plan.entries.map(e=>{const [x,y,w,h]=e.plan.rect;return {lane:e.descriptor.lane,gesture:e.descriptor.gesture,rect:[x,y,x+w,y+h]};});
 return {raw:rawPNG(),textures:textureWitness.capture(),commands:structuredClone(cmds),revision:runtime.snapshot().revision,hitActions:runtime.snapshot().hitActions,pose:pose(),trace:runtime.snapshot().trace,projection:p,width:canvas.width,height:canvas.height,contextMasks:[...screens,[x,y,x+w,y+h],...props.map(e=>e.rect)],props,gpuErrorFree:true};
}


main().catch(stop);
