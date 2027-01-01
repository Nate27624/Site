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
const qp=new URLSearchParams(location.search),software=qp.get("softwareCorrectness")==="1",joint=true;
if(!["127.0.0.1","localhost","::1","[::1]"].includes(location.hostname)||qp.get("diagnostic")!=="1"||!software||qp.get("arm")!=="cat")throw Error("Private loopback actual responsive witness only");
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
 need(assembly.fixture.slotKeys.length===54,"Exact scoped 53 slot inventory");
 scopeText.textContent="53 selected; held "+assembly.fixture.excludedSlotKeys.join(", ")+"; private actual responsive correctness only.";
 runtime=createNativeWorldRuntime({...assembly,viewAuthority:authority,privateActorFrameSourceOnly:true,privateCatDreamSourceOnly:true,wallNow:()=>1700000000000,
  registryFactory:o=>createNativeAssetRegistry({...o,stageRoot:stageRoot.href,manifestURL:manifestURL.href,mailboxRoot:new URL("test/mail-glyphs/",stageRoot).href,privateProjectionBorrow:true,measureBoot:true}),
  backendFactory({images,sizes,map,assets,hidden,onLost,deferTextureUploads=false,verifiedProjectionBorrow,retainTexture,persistentScreenSource,typedGestureProvider,initialView,canonicalActorSourcePort}){
   need(!deferTextureUploads&&persistentScreenSource?.owns&&typedGestureProvider?.owns,"Exact eager typed media source");
   targets??={...projectedMugTargets(map,assets),cat:findCat(map,assets),"cat-leave":[355,304],monitor:[995,332],wii:[272.5,457.5],mailbox:findMailbox(map,assets)};
   const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>{const a=identity();textureWitness=trackTextureWitness(a.gl);return a;},hidden,onLost,retainTexture,persistentScreenSource,typedGestureProvider,canonicalActorSourcePort,privateCatDreamSourceOnly:true,privateCatDreamWriterSourceOnly:false,maxCommands:assembly.maxCommands,maxPixels:20_000_000,denseImmutableAtlas:true,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,boundedLibraryStencilMarks:true,batchedNativeStrokes:true,analyticSingleSpriteClips:true,shapeFactory:createLibraryShapeGpuProgram,maxMeshVertices:2048,enableStencilScopes:true,enableNativeSpriteShadows:true,nativeTargets:{[MONITOR_TARGET]:{width:514,height:191,stencil:false,raster:true}},depthData:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes")),privateResponsiveProjection:{token:verifiedProjectionBorrow,map,measurement:initialView.authority,manifestBytes:referenceBytes,fetchBytes:async p=>{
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
 status.textContent="Private actual responsive diagnostic; no physical timing or release claim.";
 window.__PRIVATE_DIAG=Object.freeze({snapshot,first:()=>firstCapture,step:n=>heldClock.permit(n),capture:async()=>{pendingCapture=true;await heldClock.permit(1);need(!pendingCapture,"No actual captured draw");return lastCapture;},targets:()=>targets,pose,probe:()=>probeCat(),retire:()=>{runtime.dispose();heldClock.stop();const live=trackedScratch.filter(s=>s.width>1&&s.height>1);return {live:live.map(s=>[s.width,s.height]),snapshot:backend.snapshot()};}});
 window.__NATIVE_READY=true;
}
function snapshot(){return {view:currentView(),runtime:runtime.snapshot(),backend:backend.snapshot(),host:hostPort.privateHostSnapshot(),witness,sourceManifest:MANIFEST,joint,pose:pose(),diagnosticFrames,heldClock:heldClock.snapshot(),backendGenerations,delayed:delayHit&&!!delayRelease,errors,fullWorld:false,releaseQualified:false};}
function encodeRaw(data,w,h){
 const c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d",{alpha:false}).putImageData(new ImageData(data,w,h),0,0);return c.toDataURL("image/png").split(",")[1];
}
function rawPNG(){
 const gl=canvas.getContext("webgl2"),w=canvas.width,h=canvas.height,bytes=new Uint8Array(w*h*4),out=new Uint8ClampedArray(bytes.length);
 gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"actual full-frame GPU read/error guard");
 for(let y=0;y<h;y++)out.set(bytes.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);return encodeRaw(out,w,h);
}
function pose(){const f=rooms["player-room"]?.state,m=rooms["lounge-media"]?.state,d=rooms["desk-monitor"];return {revision:f?.revision??null,t:f?.t??null,petPose:f?.petPose??null,sipPose:f?.sipPose??null,catLayer:f?.catLayer??false,bagLayer:f?.bagLayer??false,band:f?.band??null,wiiWake:f?.wiiWake??null,media:m?{revision:m.revision,serial:m.serial,power:m.power,sourceTime:m.sourceTime}:null,monitor:d?{revision:d.revision,activation:d.activation,still:d.still}:null};}
function findCat(map,assets){
 const box=map.boxes.cat,mask=assets.bytes("catHit"),[x,y,w,h]=box;let best=null,err=Infinity;
 for(let v=y+.5;v<y+h;v++)for(let u=x+.5;u<x+w/2;u++){const q=(u-x-w/4)**2+(v-y-h/2)**2;if(q<err&&[.27,1,1.3].every(z=>spriteHit(mask,map.catSprite.size,box,[u,v],z))){best=[u,v];err=q;}}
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


const WG=514,HG=191,BOX=[461,338,48,55];
let localProbe=null;
const compareBytes=(a,b,mask=null)=>{need(a.length===b.length,"Byte dimensions");let rgb=0,alpha=0,rgbPeak=0,alphaPeak=0,count=0;for(let i=0;i<a.length;i+=4){if(mask&&!mask[i/4])continue;count++;let m=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2])),n=Math.abs(a[i+3]-b[i+3]);if(m)rgb++;if(n)alpha++;rgbPeak=Math.max(rgbPeak,m);alphaPeak=Math.max(alphaPeak,n);}return {pixels:count,rgbChanged:rgb,alphaChanged:alpha,rgbPeak,alphaPeak,pass:rgb===0&&alpha===0};};
function probeCat(){
 const q=snapshot(),last=q.backend.persistentScreens.catSourceDiagnostic.last;
 need(q.runtime.status==="ready"&&q.host.phase==="open"&&q.host.finalFloor===q.runtime.viewAuthority.ingressBoundary&&q.runtime.submitted===q.backend.frames&&last&&last.revision===q.runtime.revision&&last.state.t===q.pose.t&&last.sourceWriterOnly===false&&last.actualCatSamples===0&&last.actualCatPartialUploads===0,"Exact source accepted frame/host floor; writer OFF");
 const plan=planCatDreamGeometry(last.state,last.projection),active=!last.state.still,live=trackedScratch.filter(s=>s.width>1&&s.height>1);
 need(plan.pixels===last.pixels&&plan.rows.length===last.rows&&plan.bytes<=4560&&plan.pixels+18529<=19669,"Exact bounded cat row plan");
 need(live.length<2&&(!plan.rows.length||live.length===1&&live[0].width===(active?514:70)&&live[0].height===(active?191:80)),"Exact one existing accepted source scratch");
 if(!localProbe)localProbe=makeLocalProbe(q.view.width,q.view.height);
 return localProbe.check(last,plan,live[0]??null,q);
}
function makeLocalProbe(width,height){
 const c=document.createElement("canvas");c.width=width;c.height=height;
 const gl=c.getContext("webgl2",{alpha:true,premultipliedAlpha:true,antialias:false,preserveDrawingBuffer:true,stencil:false,depth:false});need(gl,"local WebGL2 missing");
 const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);need(/swiftshader/i.test(renderer),"local not SwiftShader");
 const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);need(gl.getShaderParameter(s,gl.COMPILE_STATUS),gl.getShaderInfoLog(s));return s;};
 const program=gl.createProgram(),vs=shader(gl.VERTEX_SHADER,CRT_ATLAS_VERTEX),fs=shader(gl.FRAGMENT_SHADER,CRT_ATLAS_FRAGMENT);gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);need(gl.getProgramParameter(program,gl.LINK_STATUS),gl.getProgramInfoLog(program));gl.deleteShader(vs);gl.deleteShader(fs);
 const tex=gl.createTexture(),vao=gl.createVertexArray(),hostileVao=gl.createVertexArray(),pbo=gl.createBuffer(),fbo=gl.createFramebuffer();
 const params=[gl.UNPACK_ALIGNMENT,gl.UNPACK_ROW_LENGTH,gl.UNPACK_IMAGE_HEIGHT,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS,gl.UNPACK_SKIP_IMAGES,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_FLIP_Y_WEBGL];
 const err=()=>need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"Actual local GL error/loss");
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,WG,HG);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.bindTexture(gl.TEXTURE_2D,null);err();
 const u=Object.fromEntries(["uSize","uOrigin","uExtent","uTexture","uStart","uAtlas","uHeight"].map(k=>[k,gl.getUniformLocation(program,k)]));
 const hostile=()=>{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE3);gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,pbo);gl.bufferData(gl.PIXEL_UNPACK_BUFFER,64,gl.STATIC_DRAW);[2,7,9,1,2,3,false,false].forEach((v,i)=>gl.pixelStorei(params[i],v));gl.useProgram(null);gl.bindVertexArray(hostileVao);err();};
 const state=()=>{const active=gl.getParameter(gl.ACTIVE_TEXTURE);gl.activeTexture(gl.TEXTURE0);const unit0=gl.getParameter(gl.TEXTURE_BINDING_2D);gl.activeTexture(active);return [active,unit0,gl.getParameter(gl.PIXEL_UNPACK_BUFFER_BINDING),...params.map(p=>gl.getParameter(p)),gl.getParameter(gl.CURRENT_PROGRAM),gl.getParameter(gl.VERTEX_ARRAY_BINDING),gl.getParameter(gl.FRAMEBUFFER_BINDING)];};
 const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 function transfer(rows,im,raw=null){
  hostile();const before=state(),active=before[0],old=before[1],oldPbo=before[2],prior=before.slice(3,11);
  try{gl.activeTexture(gl.TEXTURE0);gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,null);gl.bindTexture(gl.TEXTURE_2D,tex);[4,0,0,0,0,0,!raw,!raw].forEach((v,i)=>gl.pixelStorei(params[i],v));
   if(raw)gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,WG,HG,gl.RGBA,gl.UNSIGNED_BYTE,raw);
   else for(const r of rows){gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,r.skip[0]);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,r.skip[1]);gl.texSubImage2D(gl.TEXTURE_2D,0,...r.upload,r.w,r.h,gl.RGBA,gl.UNSIGNED_BYTE,im);}
   err();
  }finally{prior.forEach((v,i)=>gl.pixelStorei(params[i],v));gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,oldPbo);gl.bindTexture(gl.TEXTURE_2D,old);gl.activeTexture(active);}
  need(same(before,state()),"Actual hostile unpack/PBO/unit/program/VAO/FBO state restoration");err();
 }
 function readAtlas(){const old=gl.getParameter(gl.FRAMEBUFFER_BINDING),out=new Uint8Array(WG*HG*4);try{gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);need(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"diagnostic texture FBO");gl.readPixels(0,0,WG,HG,gl.RGBA,gl.UNSIGNED_BYTE,out);err();}finally{gl.bindFramebuffer(gl.FRAMEBUFFER,old);}return out;}
 let stale=new Uint8Array(WG*HG*4),priorMask=new Uint8Array(WG*HG),checks=0;
 for(let y=0;y<HG;y++)for(let x=0;x<WG;x++){let i=(y*WG+x)*4;stale[i]=(13*x+3*y)%251;stale[i+1]=(7*x+19*y)%253;stale[i+2]=(x+29*y)%255;stale[i+3]=255;}
 function readDraw(rows,color){
  hostile();const before=state(),oldActive=before[0],oldTex=before[1],oldProgram=before[11],oldVao=before[12],oldViewport=gl.getParameter(gl.VIEWPORT),oldClear=gl.getParameter(gl.COLOR_CLEAR_VALUE),oldBlend=gl.isEnabled(gl.BLEND),oldScissor=gl.isEnabled(gl.SCISSOR_TEST),oldEq=[gl.getParameter(gl.BLEND_EQUATION_RGB),gl.getParameter(gl.BLEND_EQUATION_ALPHA)],oldFactors=[gl.getParameter(gl.BLEND_SRC_RGB),gl.getParameter(gl.BLEND_DST_RGB),gl.getParameter(gl.BLEND_SRC_ALPHA),gl.getParameter(gl.BLEND_DST_ALPHA)];gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,width,height);gl.disable(gl.SCISSOR_TEST);gl.clearColor(...color);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  try{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.useProgram(program);gl.bindVertexArray(vao);gl.uniform1i(u.uTexture,0);
   for(const r of rows){const [x,y,w,h]=r.rect,[ax,ay]=r.atlas;gl.uniform2f(u.uSize,width,height);gl.uniform2f(u.uOrigin,x,y);gl.uniform2f(u.uExtent,w,h);gl.uniform2i(u.uStart,x,y);gl.uniform2i(u.uAtlas,ax,ay);gl.uniform1i(u.uHeight,height);gl.drawArrays(gl.TRIANGLES,0,6);}
   const out=new Uint8Array(width*height*4);gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,out);err();return out;
  }finally{gl.bindVertexArray(oldVao);gl.useProgram(oldProgram);gl.bindTexture(gl.TEXTURE_2D,oldTex);gl.activeTexture(oldActive);gl.viewport(...oldViewport);gl.clearColor(...oldClear);gl.blendEquationSeparate(...oldEq);gl.blendFuncSeparate(...oldFactors);oldBlend?gl.enable(gl.BLEND):gl.disable(gl.BLEND);oldScissor?gl.enable(gl.SCISSOR_TEST):gl.disable(gl.SCISSOR_TEST);need(same(before,state())&&same([...oldViewport],[...gl.getParameter(gl.VIEWPORT)])&&same([...oldClear],[...gl.getParameter(gl.COLOR_CLEAR_VALUE)])&&oldBlend===gl.isEnabled(gl.BLEND)&&oldScissor===gl.isEnabled(gl.SCISSOR_TEST),"Actual sample program/VAO/unit restoration");err();}
 }
 const colors=[[0,0,0,0],[.09,.17,.28,1],[.91,.82,.69,1]];
 function check(last,plan,scratch,q){
  need(q.view.width===width&&q.view.height===height,"fixed diagnostic backing");
  const active=!last.state.still,rows=catDreamSparseTransferRows(plan,active),[gx,gy,bw,bh]=plan.base.rect,[ax,ay]=CAT_DREAM_RESERVED,mask=new Uint8Array(WG*HG),localMask=new Uint8Array(width*height);
  for(const r of rows){for(let y=0;y<r.h;y++)for(let x=0;x<r.w;x++){mask[(r.upload[1]+y)*WG+r.upload[0]+x]=1;localMask[(height-1-r.rect[1]-y)*width+r.rect[0]+x]=1;}}
  const sourceFull={skip:[0,0],upload:active?[0,0]:[ax,HG-ay-80],w:active?WG:70,h:active?HG:80};
  transfer([],null,stale);
  if(scratch&&rows.length)transfer([sourceFull],scratch);
  const full=readAtlas();let nonzero=0,partial=0,outside=0,sourceAlpha=0,sourceRgb=0,sourcePeak=0;
  if(scratch&&rows.length){const g=scratch.getContext("2d",{alpha:true,colorSpace:"srgb"}),sx=active?ax:0,sy=active?ay:0,data=g.getImageData(sx,sy,bw,bh).data;
   for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){const si=(y*bw+x)*4,di=((HG-1-ay-y)*WG+ax+x)*4,a=data[si+3];if(a)nonzero++;if(a>0&&a<255)partial++;if(a&&!mask[di/4])outside++;if(full[di+3]!==a)sourceAlpha++;let m=0;for(let k=0;k<3;k++)m=Math.max(m,Math.abs(full[di+k]-Math.round(data[si+k]*a/255)));if(m)sourceRgb++;sourcePeak=Math.max(sourcePeak,m);}
  }
  // Exact source canonical premul reference is same DOM surface full upload,
  // no re-premul putImageData. Readback from CPU is reported separately.
  transfer([],null,stale);if(rows.length)transfer(rows,scratch);
  const raw=readAtlas(),expected=stale.slice();let oldOnly=0;
  for(let i=0;i<mask.length;i++){if(mask[i])expected.set(full.subarray(i*4,i*4+4),i*4);if(priorMask[i]&&!mask[i])oldOnly++;}
  const rawCmp=compareBytes(raw,expected),candidate=colors.map(z=>readDraw(plan.rows,z));stale=raw.slice();priorMask=mask;checks++;
  // Independently fresh ORIGINAL literal, full direct projected backing with
  // world projection (test-only reference, not a scene canvas). Crop exact
  // source box into same one diagnostic atlas, no repaint or get/put trick.
  const reference=new OwnedOffscreen(width,height),g=reference.getContext("2d",{alpha:true,colorSpace:"srgb"}),[sx,sy,ox,oy]=plan.projection;g.setTransform(sx,0,0,sy,ox,oy);paintInBox(g,BOX,48,55,()=>drawCatSleepMarks(g,last.state.t,last.state));
  const baseRow={rect:[gx,gy,bw,bh],atlas:[ax,ay,bw,bh],skip:[gx,height-gy-bh],upload:[ax,HG-ay-bh],w:bw,h:bh};
  const zero=new Uint8Array(WG*HG*4);transfer([],null,zero);transfer([baseRow],reference);const direct=readAtlas();reference.width=reference.height=1;
  const directBaseMask=new Uint8Array(WG*HG);let referenceOutside=0;for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){const i=(HG-ay-bh+y)*WG+ax+x;directBaseMask[i]=1;if(!mask[i]&&direct[i*4+3])referenceOutside++;}
  const directCmp=compareBytes(full,direct,mask),sampleComparisons=colors.map((z,i)=>compareBytes(candidate[i],readDraw([baseRow],z)));
  const outsideSupport=colors.map((z,i)=>{const clear=readDraw([],z);return compareBytes(candidate[i],clear,Uint8Array.from(localMask,v=>1-v));});
  return {accepted:{revision:last.revision,backendGeneration:last.backendGeneration,ordinal:last.ordinal,sourceState:last.state,projection:last.projection,submitted:q.runtime.submitted,hostFloor:q.host.finalFloor,sourceWriterOnly:last.sourceWriterOnly,painted:last.painted,fullMonitorGapIntent:last.fullMonitorGapIntent,partialRows:last.partialRows},sourceScratch:scratch?[scratch.width,scratch.height]:null,renderer,rows:rows.length,pixels:plan.pixels,bytes:plan.bytes,oldOnly,checks,sourcePixels:{nonzero,partial,outside,sourceAlpha,sourceRgb,sourcePeak},rawCmp,directCmp,referenceOutside,sampleComparisons,outsideSupport,restoration:true,passed:rawCmp.pass&&directCmp.pass&&outside===0&&sourceAlpha===0&&referenceOutside===0&&sampleComparisons.every(x=>x.pass)&&outsideSupport.every(x=>x.pass),legacyCssQualified:false,physicalVerified:false};
 }
 return {check};
}
main().catch(stop);
