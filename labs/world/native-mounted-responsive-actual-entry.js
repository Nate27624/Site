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
import {createPrivateResponsiveViewAuthority} from "./native-private-responsive-view-adapter.js";
import {MONITOR_TARGET} from "./native-monitor-provider.js";
import {createNativeMailboxHit,MAIL_MASKS} from "./native-mailbox-provider.js";
// Internal loopback-only actual responsive correctness fixture. No normal
// entry selection, deployment, or physical performance claim.
const MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630";
const qp=new URLSearchParams(location.search),software=qp.get("softwareCorrectness")==="1",mode=qp.get("setupMode");
if(!["127.0.0.1","localhost","::1","[::1]"].includes(location.hostname)||qp.get("diagnostic")!=="1"||!["stock","count","cache"].includes(mode))throw Error("Private loopback actual responsive witness only");
const need=(ok,m)=>{if(!ok)throw Error(m);};
const canvas=document.querySelector("canvas"),status=document.querySelector("#status"),scopeText=document.querySelector("#scope"),lifetime=new AbortController();
let runtime,backend,hostPort,witness,referenceBytes,stopped=false,targets=null,glContext=null,glWitness=null,backendGenerations=0,errors=[],outsideResolve=null,outsideReads=0;
function measure(){const q=window.visualViewport;return {w:innerWidth,h:innerHeight,dpr:devicePixelRatio,visual:q?[q.width,q.height,q.scale,q.offsetLeft,q.offsetTop]:[innerWidth,innerHeight,1,0,0]};}
const authority=createPrivateResponsiveViewAuthority({measure,applyBacking(v){if(canvas.width!==v.width)canvas.width=v.width;if(canvas.height!==v.height)canvas.height=v.height;return canvas.width===v.width&&canvas.height===v.height;}});
const currentView=()=>runtime.snapshot().viewAuthority.committed;
function stop(error){if(stopped)return;stopped=true;lifetime.abort();runtime?.dispose();document.documentElement.classList.remove("realm-mouse");window.__NATIVE_READY=false;window.__NATIVE_ERROR=String(error);status.textContent=String(error);}
function error(e){errors.push(String(e));status.textContent=String(e);if(!runtime||runtime.snapshot().status==="failed")stop(e);}
const recheck=()=>{if(runtime&&!stopped)runtime.invalidateView();};
window.addEventListener("resize",recheck,{capture:true});window.addEventListener("orientationchange",recheck,{capture:true});window.visualViewport?.addEventListener("resize",recheck,{capture:true});window.visualViewport?.addEventListener("scroll",recheck,{capture:true});
matchMedia("(resolution: "+devicePixelRatio+"dppx)").addEventListener("change",recheck,{capture:true});
canvas.addEventListener("webglcontextlost",e=>e.preventDefault(),{capture:true});canvas.addEventListener("webglcontextrestored",e=>runtime?.restoreContext(e));
window.addEventListener("pagehide",()=>{lifetime.abort();runtime?.dispose();},{once:true});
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
 if(glContext&&glContext!==gl)throw Error("Unexpected diagnostic context replacement");glContext=gl;if(!glWitness)glWitness=observeGl(gl);witness={physicalCandidate:!software,correctnessOnly:software,renderer,vendor,performanceMeasured:false};return {ok:true,gl,renderer};
}
// All three arms have the same actual-method counter witness. No extra
// driver query, raw capture, timing query, or fabricated callback clock.
function observeGl(gl){
 const counts={frames:0,flatFlushes:0,mainProgramBinds:0,mainVaoBinds:0,mainVboBinds:0,sizeLookupInit:0,sizeLookupDraw:0,mainUniformWrites:0,attributeWrites:0,repeatOffsetRuns:0,changedOffsetRuns:0,spriteRuns:0,spriteTextureBinds:0,spriteBufferUploads:0,spriteBufferBytes:0,spriteInstancedDraws:0,drawArrays:0,drawArraysInstanced:0,clears:0,sourceGetErrorCalls:0,sourceGlErrors:0,readPixels:0};
 let active=false,program=null,vao=null,vbo=null,mainProgram=null,mainVao=null,mainVbo=null,attrIndex=0,base=0,lastBase=null,lastBind=false,locations=[];
 const offsets=[0,4,6,10,14,18,22,24,28,32],sizes=[4,2,4,4,4,4,2,4,4,2];
 const wrap=(name,fn)=>{const original=gl[name].bind(gl);gl[name]=(...a)=>fn(original,a);};
 wrap("getUniformLocation",(f,a)=>{if(!mainProgram&&a[1]==="uAtlas"){mainProgram=a[0];mainVao=vao;mainVbo=vbo;need(mainVao&&mainVbo,"Missing actual main geometry owner");}if(a[0]===mainProgram&&a[1]==="uSize")counts[active?"sizeLookupDraw":"sizeLookupInit"]++;return f(...a);});
 wrap("useProgram",(f,a)=>{program=a[0];if(active&&program===mainProgram)counts.mainProgramBinds++;return f(...a);});
 wrap("bindVertexArray",(f,a)=>{vao=a[0];if(active&&vao===mainVao)counts.mainVaoBinds++;return f(...a);});
 wrap("bindBuffer",(f,a)=>{if(a[0]===gl.ARRAY_BUFFER){vbo=a[1];if(active&&vao===mainVao&&vbo===mainVbo)counts.mainVboBinds++;}return f(...a);});
 for(const name of ["uniform1i","uniform2f","uniform4fv"])wrap(name,(f,a)=>{if(active&&program===mainProgram){counts.mainUniformWrites++;if(name==="uniform2f")counts.flatFlushes++;}return f(...a);});
 wrap("vertexAttribPointer",(f,a)=>{if(active&&vao===mainVao){need(program===mainProgram&&vbo===mainVbo&&attrIndex<10&&a[1]===sizes[attrIndex]&&a[2]===gl.FLOAT&&a[3]===false&&a[4]===136,"Actual exclusive main attribute ABI");if(!attrIndex){base=a[5];lastBind=false;}need(a[5]===base+offsets[attrIndex]*4,"Actual main attribute offset tuple");if(locations.length<=attrIndex)locations.push(a[0]);else need(locations[attrIndex]===a[0],"Changed main attribute location");attrIndex++;counts.attributeWrites++;}return f(...a);});
 wrap("bindTexture",(f,a)=>{if(active&&program===mainProgram&&attrIndex===10&&a[0]===gl.TEXTURE_2D)lastBind=true;return f(...a);});
 wrap("bufferSubData",(f,a)=>{if(active&&vao===mainVao&&vbo===mainVbo&&a[0]===gl.ARRAY_BUFFER){counts.spriteBufferUploads++;counts.spriteBufferBytes+=a.length>=5?a[4]*a[2].BYTES_PER_ELEMENT:a[2].byteLength;}return f(...a);});
 wrap("drawArraysInstanced",(f,a)=>{if(active){counts.drawArraysInstanced++;if(program===mainProgram){need(vao===mainVao&&vbo===mainVbo&&attrIndex===10&&lastBind&&locations.length===10&&locations.every((loc,i)=>locations.indexOf(loc)===i),"Actual main sprite draw tuple missing");if(lastBase===base)counts.repeatOffsetRuns++;else counts.changedOffsetRuns++;lastBase=base;attrIndex=0;counts.spriteRuns++;counts.spriteTextureBinds++;counts.spriteInstancedDraws++;}}return f(...a);});
 wrap("drawArrays",(f,a)=>{if(active)counts.drawArrays++;return f(...a);});
 wrap("clear",(f,a)=>{if(active)counts.clears++;return f(...a);});
 wrap("readPixels",(f,a)=>{if(active)counts.readPixels++;return f(...a);});
 wrap("getError",(f,a)=>{const result=f(...a);if(active){counts.sourceGetErrorCalls++;if(result!==gl.NO_ERROR)counts.sourceGlErrors++;}return result;});
 return Object.freeze({begin(){need(!active&&!attrIndex,"Reentrant actual witness");active=true;},finish(ok){active=false;need(!attrIndex,"Unfinished main attribute tuple");if(ok)counts.frames++;},frames:()=>counts.frames,snapshot:()=>({...counts})});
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
 referenceBytes=new Uint8Array(b);
 const rows=new Map(manifest.files.map(r=>[r.destination,r]));
 const assembly=extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:true}),map),map);
 need(assembly.fixture.slotKeys.length===53,"Exact scoped 53 slot inventory");
 scopeText.textContent="53 selected; held "+assembly.fixture.excludedSlotKeys.join(", ")+"; private actual responsive correctness only.";
 runtime=createNativeWorldRuntime({...assembly,viewAuthority:authority,
  registryFactory:o=>createNativeAssetRegistry({...o,stageRoot:stageRoot.href,manifestURL:manifestURL.href,mailboxRoot:new URL("test/mail-glyphs/",stageRoot).href,privateProjectionBorrow:true,measureBoot:true}),
  backendFactory({images,sizes,map,assets,hidden,onLost,deferTextureUploads=false,verifiedProjectionBorrow,retainTexture,persistentScreenSource,typedGestureProvider,initialView}){
   need(!deferTextureUploads&&persistentScreenSource?.owns&&typedGestureProvider?.owns,"Exact eager typed media source");
   targets??={mailbox:findMailbox(map,assets),journal:[590.5,292.5]};
   const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>identity(),hidden,onLost,retainTexture,persistentScreenSource,typedGestureProvider,maxCommands:assembly.maxCommands,maxPixels:20_000_000,denseImmutableAtlas:true,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,boundedLibraryStencilMarks:true,batchedNativeStrokes:true,analyticSingleSpriteClips:true,shapeFactory:createLibraryShapeGpuProgram,maxMeshVertices:2048,enableStencilScopes:true,enableNativeSpriteShadows:true,nativeTargets:{[MONITOR_TARGET]:{width:514,height:191,stencil:false,raster:true}},depthData:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes")),...(mode==="stock"?{}:{privateStateSetupProbe:{sampleEvery:32,cacheSpriteSizeUniform:mode==="cache",now:performance.now.bind(performance)}}),privateResponsiveProjection:{token:verifiedProjectionBorrow,map,measurement:initialView.authority,manifestBytes:referenceBytes,fetchBytes:async p=>{
    const row=rows.get(p);need(row,"Foreign projected source request");
    return verified(by(p),row.sha256,lifetime.signal);
   }}});
   backend=gpu;backendGenerations++;if(!gpu.ok)return gpu;const a=gpu.snapshot();
   if(a.pages!==2||a.allocatedPixels!==17777160||a.uploads!==55||!a.strokeBatch?.enabled||a.strokeBatch.bufferBytes!==13312||!a.analyticSingleSpriteClip.enabled||!assembly.capabilities.every(c=>gpu.capabilities.includes(c))){gpu.dispose();throw Error("Exact 53 atlas/capability inventory drift");}
   return {...gpu,draw(cmds,projection,rects){glWitness.begin();let ok=false;try{ok=gpu.draw(cmds,projection,rects);}finally{glWitness.finish(ok);}if(ok&&outsideResolve){const resolve=outsideResolve;outsideResolve=null;const evidence=outsideWitness(cmds,projection,rects);queueMicrotask(()=>resolve(evidence));}return ok;}};
  },readView:()=>{throw Error("Legacy mutable view invoked");},projectPointer:(e,v)=>({point:[(e.clientX-v.left)/v.unit,(e.clientY-v.top)/v.unit],unit:v.unit}),
  reduced:()=>matchMedia("(prefers-reduced-motion: reduce)").matches,uiFactory:opts=>{hostPort=createNativeUiRuntimePort({...opts,privateMountedHost:true,resolveAsset:n=>new URL("assets/"+n,stageRoot).href});return hostPort;},debugTrace:true,debugInputQueue:false,profile:true,onError:error
 });
 for(const type of ["pointermove","pointerdown","pointerup","pointercancel","pointerleave","click"])canvas.addEventListener(type,e=>runtime.handlePointer(e,runtime.inputIngress.receive(e,"scene")));
 await runtime.start();need(runtime.snapshot().status==="ready"&&runtime.snapshot().submitted>=1,"Exact first real guarded compose");
 status.textContent="Private actual responsive diagnostic; no physical timing or release claim.";
 window.__PRIVATE_DIAG=Object.freeze({snapshot,frames:glWitness.frames,targets:()=>targets,outsideCapture(){need(!outsideResolve&&!document.hidden&&!stopped,"Outside-timing capture unavailable");return new Promise(resolve=>outsideResolve=resolve);}});
 window.__NATIVE_READY=true;
}
function outsideWitness(cmds,projection,rects){const gl=glContext,w=canvas.width,h=canvas.height,bytes=new Uint8Array(w*h*4),top=new Uint8ClampedArray(bytes.length);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);outsideReads++;need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"Outside-timing raw guard");for(let y=0;y<h;y++)top.set(bytes.subarray((h-y-1)*w*4,(h-y)*w*4),y*w*4);const c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d",{alpha:false}).putImageData(new ImageData(top,w,h),0,0);return {raw:c.toDataURL("image/png").split(",")[1],commands:structuredClone(cmds),projection:projection.slice(),rects:rects.map(r=>r.slice()),revision:runtime.snapshot().revision,reads:outsideReads,sourceScope:runtime.snapshot().trace.length};}
function snapshot(){return {view:currentView(),runtime:runtime.snapshot(),backend:backend.snapshot(),host:hostPort.privateHostSnapshot(),witness,gl:glWitness.snapshot(),sourceManifest:MANIFEST,backendGenerations,errors,mode,outsideReads,normalNativeRaf:true,fullWorld:false,releaseQualified:false};}

main().catch(stop);
