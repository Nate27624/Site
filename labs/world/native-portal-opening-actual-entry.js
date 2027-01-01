import {PORTAL_THRESHOLD_CLEAN,PORTAL_THRESHOLD_FOREGROUND} from "./native-portal-threshold-assets.js";
import {THRESHOLD_BOX} from "./native-portal-threshold-source.js";
import {THRESHOLD_FOREGROUND_BOX} from "./native-portal-threshold-gpu.js";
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
import {PORTAL_OPENING,PORTAL_STONE,PORTAL_DOOR} from "./native-portal-opening-owner.js";
import {NATIVE_PLATES,NATIVE_ASSET_ALIASES} from "./native-asset-contract.js";
import {createPrivateResponsiveViewAuthority} from "./native-private-responsive-view-adapter.js";
import {planPersistentCRT} from "./native-persistent-screen-batch.js";
import {MONITOR_TARGET} from "./native-monitor-provider.js";
import {createNativeMailboxHit,MAIL_MASKS} from "./native-mailbox-provider.js";
// Internal loopback-only actual responsive correctness fixture. No normal
// entry selection, deployment, or physical performance claim.
const MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630";
const qp=new URLSearchParams(location.search),software=qp.get("softwareCorrectness")==="1",packed=true,eventProfile=false,portalEnabled=qp.get("portal")==="1",thresholdEnabled=qp.get("threshold")==="1";
let rawSkyRetired=null;
if(!["127.0.0.1","localhost","::1","[::1]"].includes(location.hostname)||qp.get("diagnostic")!=="1"||!software)throw Error("Private loopback actual responsive witness only");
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
 let pending=null,next=0,scheduled=null,budget=1,logical=0,callbacks=0,permitResolve=null,stoppedClock=false;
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
  logical:()=>logical,snapshot:()=>({callbacks,pending:!!pending,nativeScheduled:scheduled!==null,budget,stopped:stoppedClock,controlledDiagnostic:true,logical})});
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
 const rows=new Map(manifest.files.map(r=>[r.destination,r]));if(thresholdEnabled){rows.set(PORTAL_THRESHOLD_CLEAN.destination,PORTAL_THRESHOLD_CLEAN);rows.set(PORTAL_THRESHOLD_FOREGROUND.destination,PORTAL_THRESHOLD_FOREGROUND);}
 const assembly=extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:true}),map),map);
 need(assembly.fixture.slotKeys.length===53,"Exact scoped 53 slot inventory");
 scopeText.textContent="53 selected; held "+assembly.fixture.excludedSlotKeys.join(", ")+"; private portal opening ONLY; threshold/passage/flight held.";
 runtime=createNativeWorldRuntime({...assembly,viewAuthority:authority,privatePortalOpening:portalEnabled,privatePortalThreshold:thresholdEnabled,portalWallNow:heldClock.logical,wallNow:()=>1700000000000+heldClock.logical(),
  registryFactory:o=>createNativeAssetRegistry({...o,stageRoot:stageRoot.href,manifestURL:manifestURL.href,mailboxRoot:new URL("test/mail-glyphs/",stageRoot).href,privateProjectionBorrow:true,privatePackedSkyRuntime:packed,privatePortalThreshold:thresholdEnabled,measureBoot:true}),
  backendFactory({images,sizes,map,assets,hidden,onLost,deferTextureUploads=false,verifiedProjectionBorrow,retainTexture,persistentScreenSource,typedGestureProvider,initialView,privatePackedSkyRuntime=false,privatePortalOpeningPort=null,privatePortalThresholdForeground=null}){
   need(!deferTextureUploads&&persistentScreenSource?.owns&&typedGestureProvider?.owns,"Exact eager typed media source");
   need(privatePackedSkyRuntime===packed,"Exact selected private packed source mode");if(packed)need(Object.keys(images).length===54&&assets.rawSkySnapshot().rawBytes===4064256,"Real full54 bitmap plus raw lease");
   targets??={mailbox:findMailbox(map,assets),journal:[590.5,292.5]};
   const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>identity(),hidden,onLost,retainTexture,persistentScreenSource,typedGestureProvider,privatePortalOpeningPort,privatePortalThresholdForeground,maxCommands:assembly.maxCommands,maxPixels:20_000_000,denseImmutableAtlas:true,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,boundedLibraryStencilMarks:true,batchedNativeStrokes:true,analyticSingleSpriteClips:true,shapeFactory:createLibraryShapeGpuProgram,maxMeshVertices:2048,enableStencilScopes:true,enableNativeSpriteShadows:true,nativeTargets:{[MONITOR_TARGET]:{width:514,height:191,stencil:false,raster:true}},depthData:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes")),...(packed?{privatePackedSkySource:{token:verifiedProjectionBorrow}}:{}),privateResponsiveProjection:{token:verifiedProjectionBorrow,map,measurement:initialView.authority,manifestBytes:referenceBytes,fetchBytes:async p=>{
    const row=rows.get(p);need(row,"Foreign projected source request");
    if(delayArmed&&!delayHit){delayHit=true;await new Promise(r=>{delayRelease=r;});delayArmed=false;delayRelease=null;}
    return verified(by(p),row.sha256,lifetime.signal);
   }}});
   backend=gpu;backendGenerations++;if(!gpu.ok)return gpu;const a=gpu.snapshot();
   if(a.pages!==2||a.allocatedPixels!==17777160||a.uploads!==55||!a.strokeBatch?.enabled||a.strokeBatch.bufferBytes!==13312||!a.analyticSingleSpriteClip.enabled||!assembly.capabilities.every(c=>gpu.capabilities.includes(c))){gpu.dispose();throw Error("Exact 53 atlas/capability inventory drift");}
   if(packed){rawSkyRetired=assets.rawSkySnapshot();need(rawSkyRetired.rawBytes===0&&rawSkyRetired.consumed&&a.privateBootProjection.acceptedRawBytes===4064256&&gpu.capabilities.includes("native-private-packed-sky-source"),"Exact retired raw lease");}
   return {...gpu,draw(cmds,projection,rects,portalOpeningFrame=null){
    const ok=gpu.draw(cmds,projection,rects,portalOpeningFrame);if(ok&&loseAtDraw){loseAtDraw=false;need(lossExt,"No actual loss extension");lossExt.loseContext();}
    if(ok&&!glContext.isContextLost()&&(!firstCapture||pendingCapture)){const cap=captureFrame(cmds);lastDrawCommands=cmds.slice();lastCapture=cap;if(!firstCapture)firstCapture=cap;pendingCapture=false;}
    return ok;
   }};
  },readView:()=>{throw Error("Legacy mutable view invoked");},projectPointer:(e,v)=>({point:[(e.clientX-v.left)/v.unit,(e.clientY-v.top)/v.unit],unit:v.unit}),
  request:heldClock.request,cancel:heldClock.cancel,reduced:()=>matchMedia("(prefers-reduced-motion: reduce)").matches,uiFactory:opts=>{hostPort=createNativeUiRuntimePort({...opts,privateMountedHost:true,resolveAsset:n=>new URL("assets/"+n,stageRoot).href});return hostPort;},debugTrace:true,debugInputQueue:true,profile:false,eventProfile,onError:error
 });
 for(const type of ["pointermove","pointerdown","pointerup","pointercancel","pointerleave","click"])canvas.addEventListener(type,e=>runtime.handlePointer(e,runtime.inputIngress.receive(e,"scene")));
 await runtime.start();need(runtime.snapshot().status==="ready"&&runtime.snapshot().submitted===1&&firstCapture,"Exact first real guarded compose");
 status.textContent="Private actual responsive diagnostic; no physical timing or release claim.";
 window.__PORTAL_DIAG=Object.freeze({snapshot,first:()=>firstCapture,step:n=>heldClock.permit(n),capture:async()=>{pendingCapture=true;await heldClock.permit(1);need(!pendingCapture,"No actual captured draw");return lastCapture;},targets:()=>({stone:PORTAL_STONE,door:PORTAL_DOOR,opening:PORTAL_OPENING,threshold:THRESHOLD_BOX,foreground:THRESHOLD_FOREGROUND_BOX,...targets}),referenceLocal,referenceContext,referenceThresholdContext,referenceThresholdLocal,lose(){need(lossExt,"No real WEBGL_lose_context");lossExt.loseContext();},restore(){need(lossExt,"No real WEBGL_lose_context");lossExt.restoreContext();}});
 window.__NATIVE_READY=true;
}
function snapshot(){return {portalEnabled,thresholdEnabled,visibility:document.visibilityState,view:currentView(),runtime:runtime.snapshot(),backend:backend.snapshot(),host:hostPort.privateHostSnapshot(),witness,packed,eventProfile,rawSkyRetired,sourceManifest:MANIFEST,diagnosticFrames,heldClock:heldClock.snapshot(),backendGenerations,delayed:delayHit&&!!delayRelease,errors,fullWorld:false,releaseQualified:false};}
function encodeRaw(data,w,h){
 const c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d",{alpha:false}).putImageData(new ImageData(data,w,h),0,0);return c.toDataURL("image/png").split(",")[1];
}
function rawPNG(){
 const gl=canvas.getContext("webgl2"),w=canvas.width,h=canvas.height,bytes=new Uint8Array(w*h*4),out=new Uint8ClampedArray(bytes.length);
 gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"actual full-frame GPU read/error guard");
 for(let y=0;y<h;y++)out.set(bytes.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);return encodeRaw(out,w,h);
}
function captureFrame(cmds){return {raw:rawPNG(),commands:structuredClone(cmds),revision:runtime.snapshot().revision,hitActions:runtime.snapshot().hitActions,portal:runtime.snapshot().portalOpening??null,portalCost:backend.snapshot().privatePortalOpening??null,thresholdCost:backend.snapshot().privatePortalThreshold??null,trace:runtime.snapshot().trace,gpuErrorFree:true};}


async function referenceSource(pose){
 const row=await (await fetch("./portal-literal.json",{cache:"no-store",redirect:"error"})).json();
 need(row.kitchenBlob==="9a31beb0bab44c176ac590556517e276ac245ffe"&&row.radialBlob==="208198b090880126eabc3a7875cc0265cf3a9c33"&&await sha(new TextEncoder().encode(row.body))===row.bodySHA256,"Original literal opening seal");
 const c=document.createElement("canvas");c.width=185;c.height=300;const g=c.getContext("2d"),opening=new Path2D("M21 179V76C21 49 39 31 58 29C77 28 89 44 89 69V165Z");
 const dot=(g,x,y,r,color)=>{g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill();};
 const glow=(g,x,y,r,color,strength)=>{const grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,color);grad.addColorStop(1,color+"00");g.save();g.globalAlpha*=strength;g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);g.restore();};
 g.setTransform(1,0,0,1,-828,-315);g.save();g.translate(834,317);g.scale(1.55,1.55);
 new Function("g","opening","t","pull","sin","cos","tau","dot","glow",row.body)(g,opening,pose.t,pose.pull,Math.sin,Math.cos,2*Math.PI,dot,glow);g.restore();
 return c;
}
async function referenceLocal(pose){
 const c=await referenceSource(pose),g=c.getContext("2d"),raw=g.getImageData(36,44,111,239).data,b=new Uint8Array(raw.length);for(let i=0;i<raw.length;i+=4){for(let k=0;k<3;k++)b[i+k]=Math.round(raw[i+k]*raw[i+3]/255);b[i+3]=raw[i+3];}
 let s="";for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);
}
async function referenceContext(pose,base){
 const c=await referenceSource(pose),v=currentView(),im=new Image();im.src="data:image/png;base64,"+base;await im.decode();
 need(im.naturalWidth===v.width&&im.naturalHeight===v.height,"Reference exact backing");
 const out=document.createElement("canvas");out.width=v.width;out.height=v.height;const g=out.getContext("2d",{alpha:false});g.drawImage(im,0,0);const [sx,sy,ox,oy]=v.projection;g.setTransform(sx,0,0,sy,ox,oy);g.drawImage(c,36,44,111,239,...PORTAL_OPENING);return out.toDataURL("image/png").split(",")[1];
}

async function thresholdLiteral(pose){
 const row=await (await fetch("./portal-threshold-literal.json",{cache:"no-store",redirect:"error"})).json();
 need(row.layeredBlob==="026d8ddc35af94324ebc57cd076800758bcdc34f"&&row.radialBlob==="208198b090880126eabc3a7875cc0265cf3a9c33"&&await sha(new TextEncoder().encode(row.body))===row.bodySHA256,"Original threshold source seal");
 const c=document.createElement("canvas");c.width=184;c.height=225;const g=c.getContext("2d");
 const paintRadialHalo=new Function("return "+row.radial)(),paintContactShadow=new Function("return "+row.contact)(),{sin,cos,PI}=Math;
 const helperFactory=new Function("g","paintRadialHalo","paintContactShadow","sin","cos","PI",row.helpers+";return {path,ramp,halo,star,contact};");
 const h=helperFactory(g,paintRadialHalo,paintContactShadow,sin,cos,PI);
 new Function("g","t","portalAt","sin","cos","PI","path","ramp","halo","star","contact",row.body)(g,pose.age,0,sin,cos,PI,h.path,h.ramp,h.halo,h.star,h.contact);
 return c;
}
async function referenceThresholdLocal(pose){
 const c=await thresholdLiteral(pose),raw=c.getContext("2d").getImageData(0,0,184,225).data,b=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i+=4){for(let k=0;k<3;k++)b[i+k]=Math.round(raw[i+k]*raw[i+3]/255);b[i+3]=raw[i+3];}
 let s="";for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);
}
async function referenceThresholdContext(pose,base){
 const c=await thresholdLiteral(pose),v=currentView(),im=new Image();im.src="data:image/png;base64,"+base;await im.decode();
 const b=await verified(by(PORTAL_THRESHOLD_FOREGROUND.destination),PORTAL_THRESHOLD_FOREGROUND.sha256,lifetime.signal);const fore=await createImageBitmap(new Blob([b],{type:"image/webp"}),{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});
 const out=document.createElement("canvas");out.width=v.width;out.height=v.height;const g=out.getContext("2d",{alpha:false});
 g.drawImage(im,0,0);const [sx,sy,ox,oy]=v.projection;g.setTransform(sx,0,0,sy,ox,oy);g.drawImage(c,...THRESHOLD_BOX);g.drawImage(fore,...THRESHOLD_FOREGROUND_BOX);fore.close();return out.toDataURL("image/png").split(",")[1];
}
main().catch(stop);
