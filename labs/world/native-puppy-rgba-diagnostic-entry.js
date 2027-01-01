// Explicit private loopback correctness fixture. No production route.
import {extendNativeOriginalAmbientAssembly} from "./native-original-ambient.js";
import {extendNativePondAssembly} from "./native-pond-assembly.js";
import {createMultiRegionAssembly} from "./native-multi-region.js";
import {extendHeldPuppyRoomAssembly} from "./native-held-puppy-room.js";
import {createNativeUiRuntimePort} from "./native-ui-runtime-port.js";
import {runVisiblePreflight} from "./native-visible-preflight.js";
import {createNativeWorldRuntime} from "./native-world-runtime.js";
import {createNativeAssetRegistry} from "./native-asset-registry.js";
import {createLibraryShapeGpuProgram} from "./gpu-library-provider.js";
import {createOrderedGpuBackend} from "./gpu-packed-backend.js";
import {prepareDepthOcclusion} from "./depth-occlusion.js";
import {drawNativePuppy} from "./native-small-motion.js";
import {PUPPY_BOX} from "./native-puppy-source.js";
import {monitorHit} from "./monitor-motion.js";
import {compileAnalyticCommands,ANALYTIC_STRIDE} from "./gpu-simple-atlas.js";
import {planPersistentCRT} from "./native-persistent-screen-batch.js";
const MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630",SOURCE="50094a979a9cc7a928be78e374946059470a5ecc";
const query=new URLSearchParams(location.search),loopback=["127.0.0.1","localhost","[::1]"].includes(location.hostname),diagnostic=loopback&&query.get("puppyDiagnostic")==="1",soft=diagnostic&&query.get("softwareCorrectness")==="1";
const canvas=document.querySelector("canvas"),status=document.querySelector("#status"),scopeText=document.querySelector("#scope");
const stageRoot=new URL("../",location.href),manifestURL=new URL("frozen-art-manifest.json",stageRoot),by=p=>new URL(p,stageRoot);
let retainedContext=null;
let runtime,view,backend,witness,adoptedGL,fullDrawChecks=0,fullDrawErrors=[],puppyTexture=null,refBitmap=null,sourceState=null,sourceFrame=null,actualCommands=null,pending=null,puppyTransfers=0,hiddenTransfers=0,hiddenDraws=0;
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
async function verified(url,hash,signal){const r=await fetch(url,{cache:"force-cache",credentials:"same-origin",redirect:"error",signal});if(!r.ok)throw Error("Asset "+r.status+" "+url);const b=await r.arrayBuffer();if(await sha(b)!==hash)throw Error("Unpinned "+url);return b;}
function size(){
 const w=innerWidth,h=innerHeight,density=Math.min(devicePixelRatio,Math.sqrt(2100000/Math.max(1,w*h))),width=Math.max(1,Math.floor(w*density)),height=Math.max(1,Math.floor(h*density)),unit=Math.min((w-2*Math.min(26,Math.max(8,w*.012)))/1344,h/862),left=(w-1344*unit)/2,top=(h-756*unit)/2;
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
 view={w,h,width,height,unit,left,top,skyScale:Math.max(w/1344,h/756)/unit,projection:[width/w*unit,height/h*unit,width/w*left,height/h*top],rects:[[0,0,width,height]]};return view;
}

const instrumented=new WeakSet();
function instrument(gl){
 if(instrumented.has(gl))return;instrumented.add(gl);let active=gl.TEXTURE0;const bindings=new Map();
 const a=gl.activeTexture.bind(gl),b=gl.bindTexture.bind(gl),u=gl.texSubImage2D.bind(gl);
 gl.activeTexture=(v)=>{active=v;return a(v);};
 gl.bindTexture=(target,texture)=>{if(target===gl.TEXTURE_2D)bindings.set(active,texture);return b(target,texture);};
 gl.texSubImage2D=(...args)=>{const result=u(...args);if(args.length===7&&args[2]===1364&&args[3]===2505&&args[6]?.width===64&&args[6]?.height===48){puppyTexture=bindings.get(active);puppyTransfers++;if(document.hidden)hiddenTransfers++;}return result;};
}
function identity(){
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:!soft});
 let why=null,renderer=null,vendor=null,software=false;
 if(!gl||gl.isContextLost())why="no live WebGL2 context";
 else{const e=gl.getExtension("WEBGL_debug_renderer_info");if(!e)why="GPU identity unavailable";else{
  renderer=String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL));vendor=String(gl.getParameter(e.UNMASKED_VENDOR_WEBGL));const s=renderer+" "+vendor;
  software=/(^|\W)(warp|swiftshader|llvmpipe|softpipe|software|basic render driver|virtualbox|svga3d|virgl)(\W|$)/i.test(s);
  if(software)why="software or virtual renderer: "+renderer;
  else if(!/(intel|nvidia|amd|radeon|apple|adreno|mali|powervr|tegra|qualcomm|arc|geforce)/i.test(s))why="unrecognized GPU: "+renderer;
 }}
 if(why&&!(soft&&software&&gl&&!gl.isContextLost()))throw Error("HOLD: "+why);
 if(gl.getParameter(gl.MAX_VERTEX_ATTRIBS)<13||gl.getParameter(gl.MAX_VARYING_VECTORS)<12)throw Error("HOLD: ordered stroke hardware capability unavailable");
 adoptedGL=gl;instrument(gl);witness={physicalCandidate:!software,correctnessOnly:software,renderer,vendor,reason:why};return {ok:true,gl,renderer};
}
function evidence(){return {source:SOURCE,ready:!!window.__NATIVE_READY,error:window.__NATIVE_ERROR??null,witness,view,hidden:document.hidden,runtime:runtime?.snapshot(),backend:backend?.snapshot(),sourceState,sourceFrame,puppyTransfers,hiddenTransfers,hiddenDraws,fullDrawChecks,fullDrawErrors:fullDrawErrors.slice(),fullCommandCount:actualCommands?.length??0,fullSequenceFrozen:Object.isFrozen(actualCommands),physicalDeviceVerified:false,performanceMeasured:false,fullWorld:false,releaseGatePass:false,labRuntimeHeld:true};}
function encode(data,w,h,premul=false){const out=new Uint8ClampedArray(data);if(premul)for(let i=0;i<out.length;i+=4){const a=out[i+3];if(a)for(let k=0;k<3;k++)out[i+k]=Math.min(255,Math.round(out[i+k]*255/a));}const c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d").putImageData(new ImageData(out,w,h),0,0);return c.toDataURL("image/png");}
function bbox(q){if(!Array.isArray(q)||q.length<4||q.length%2||!q.every(Number.isFinite))throw Error("HOLD unknown later painter footprint");const x=[],y=[];for(let i=0;i<q.length;i+=2){x.push(q[i]);y.push(q[i+1]);}return [Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)];}
const overlap=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
function laterBounds(c,p,out,stats){
 if(c.kind==="clip-push"||c.kind==="clip-pop")return;
 if(c.kind==="avatar-depth"){for(const row of c.commands)laterBounds(row,p,out,stats);return;}
 if(c.kind==="projected-authored-target"&&c.key==="wii-crt"){const [x,y,w,h]=planPersistentCRT(p).rect;out.push([(x-p[2])/p[0],(y-p[3])/p[1],(x+w-p[2])/p[0],(y+h-p[3])/p[1]]);return;}
 if(c.quad){out.push(bbox(c.quad));return;}
 if(c.kind==="shape"&&c.shape==="native-analytic"){const row=new Float32Array(ANALYTIC_STRIDE);compileAnalyticCommands([c],p,row);const [x,y,a,b,d,e]=row,q=[x,y,x+a,y+b,x+d,y+e,x+a+d,y+b+e],back=bbox(q);out.push([(back[0]-p[2])/p[0],(back[1]-p[3])/p[1],(back[2]-p[2])/p[0],(back[3]-p[3])/p[1]]);stats.nativeAnalytic++;return;}
 if(c.kind==="textured-mesh"&&Array.isArray(c.mesh)){const q=[];for(let i=0;i<c.mesh.length;i+=4)q.push(c.mesh[i],c.mesh[i+1]);out.push(bbox(q));return;}
 throw Error("HOLD unknown later original painter "+JSON.stringify({kind:c.kind,shape:c.shape??null,key:c.key??null,type:c.type??null,keys:Object.keys(c)}));
}
function captureActual(){
 if(document.hidden||!puppyTexture||!refBitmap||!sourceFrame||!Object.isFrozen(actualCommands))throw Error("HOLD missing current actual source");
 const gl=adoptedGL,e=sourceFrame.slots["effect:lab-puppy"].commands[0],idx=actualCommands.indexOf(e),v=view,p=v.projection;
 if(idx<0||e.revision!==sourceFrame.revision||e.painterBand!=="table")throw Error("HOLD exact actual puppy painter order");
 const world=new Uint8Array(v.width*v.height*4);gl.readPixels(0,0,v.width,v.height,gl.RGBA,gl.UNSIGNED_BYTE,world);
 const local=new Uint8Array(64*48*4),fbo=gl.createFramebuffer();if(!fbo)throw Error("HOLD diagnostic puppy FBO allocation");
 try{gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,puppyTexture,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("HOLD diagnostic puppy FBO incomplete");gl.readPixels(1364,2505,64,48,gl.RGBA,gl.UNSIGNED_BYTE,local);}
 finally{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fbo);}
 if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error("HOLD puppy diagnostic raw read");
 // Exact original production source painter on independent 64x48 OffscreenCanvas
 // using the same hash-verified retained bitmap and authored pose/time.
 const ref=new OffscreenCanvas(64,48),g=ref.getContext("2d",{alpha:true,willReadFrequently:true});g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,64,48);g.save();try{drawNativePuppy(g,refBitmap,e.state.pose);}finally{g.restore();}
 const straight=g.getImageData(0,0,64,48).data;
 let peak=0,alphaPeak=0,over5=0,opaqueCount=0,opaqueOver5=0,hitWorld=null;
 const [l,t,w,h]=PUPPY_BOX;
 for(let i=0;i<local.length;i+=4){let d=Math.abs(straight[i+3]-local[i+3]);alphaPeak=Math.max(alphaPeak,d);for(let k=0;k<3;k++)d=Math.max(d,Math.abs(Math.round(straight[i+k]*straight[i+3]/255)-local[i+k]));peak=Math.max(peak,d);over5+=d>5;if(straight[i+3]===255){opaqueCount++;opaqueOver5+=d>5;const x=(i/4)%64,y=Math.floor(i/256);if(!hitWorld&&x>=16&&x<=48&&y>=8&&y<=36)hitWorld=[l+(x+.5)*w/64,t+(y+.5)*h/48];}}
 const top=new Uint8Array(world.length);for(let y=0;y<v.height;y++)top.set(world.subarray((v.height-1-y)*v.width*4,(v.height-y)*v.width*4),y*v.width*4);
 // Local/raw evidence escapes first. Context never observes a later live
 // frame: it consumes the exact captured frozen sequence and owned pixel copies.
 retainedContext={top,straight:new Uint8ClampedArray(straight),width:v.width,height:v.height,p:[...p],commands:actualCommands,idx,revision:e.revision};
 return {evidence:evidence(),revision:e.revision,pose:e.state.pose,hitWorld,orderIndex:idx,laterCommands:actualCommands.length-idx-1,local:{peak,alphaPeak,over5,opaqueCount,opaqueOver5,count:3072},raw:encode(top,v.width,v.height),reference:encode(straight,64,48),gpuLocal:encode(local,64,48,true)};
}
function contextActual(){
 const captured=retainedContext;retainedContext=null;if(!captured)throw Error("HOLD missing saved local frame");
 const {top,straight,width,height,p,commands,idx,revision}=captured,[l,t,w,h]=PUPPY_BOX,later=[],stats={nativeAnalytic:0};
 try{for(const c of commands.slice(idx+1))laterBounds(c,p,later,stats);}catch(e){return {status:"HOLD",revision,reason:String(e),nativeAnalytic:stats.nativeAnalytic};}
 let count=0,contextPeak=0,contextOver5=0;
 for(let y=Math.max(0,Math.ceil(t*p[1]+p[3]));y<Math.min(height,Math.floor((t+h)*p[1]+p[3]));y++)for(let x=Math.max(0,Math.ceil(l*p[0]+p[2]));x<Math.min(width,Math.floor((l+w)*p[0]+p[2]));x++){
  const wx=(x+.5-p[2])/p[0],wy=(y+.5-p[3])/p[1];if(later.some(b=>overlap([wx-2/p[0],wy-2/p[1],wx+2/p[0],wy+2/p[1]],b)))continue;
  const u=(wx-l)*64/w-.5,j=(wy-t)*48/h-.5,a=Math.floor(u),b=Math.floor(j);if(a<0||b<0||a>=63||b>=47)continue;
  const ix=[(b*64+a)*4,(b*64+a+1)*4,((b+1)*64+a)*4,((b+1)*64+a+1)*4];if(ix.some(i=>straight[i+3]!==255))continue;
  const f=u-a,d=j-b,i=(y*width+x)*4;let diff=0;for(let k=0;k<3;k++){const expected=(straight[ix[0]+k]*(1-f)+straight[ix[1]+k]*f)*(1-d)+(straight[ix[2]+k]*(1-f)+straight[ix[3]+k]*f)*d;diff=Math.max(diff,Math.abs(Math.round(expected)-top[i+k]));}
  count++;contextPeak=Math.max(contextPeak,diff);contextOver5+=diff>5;
 }
 return {status:count>=16?"compared":"HOLD",revision,count,peak:contextPeak,over5:contextOver5,nativeAnalytic:stats.nativeAnalytic,scope:"Only fully opaque original source samples with no later command conservative footprint."};
}

const lifetime=new AbortController();window.addEventListener("pagehide",()=>{lifetime.abort();runtime?.dispose();},{once:true});
async function main(){
 if(!diagnostic)throw Error("HOLD private loopback puppy diagnostic only");
 const {map}=await runVisiblePreflight(document,async({signal,gate})=>{gate();size();identity();gate();const map=JSON.parse(new TextDecoder().decode(await verified(by("test/world.json"),MAP,signal)));gate();await verified(manifestURL,MANIFEST,signal);gate();return {map};},{signal:lifetime.signal});
 const base=extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:true}),map),map);
 const assembly=extendHeldPuppyRoomAssembly(base,map,{observe(s,e){sourceFrame=s;sourceState=e;}});
 if(assembly.fixture.slotKeys.length!==54||assembly.fixture.excludedSlotKeys.length!==6)throw Error("HOLD exact optional scope drift");
 scopeText.textContent="Optional puppy RGBA only; actual lab dynamic R8 and pointer depth held; native cursor fallback expected; no physical FPS qualification.";
 runtime=createNativeWorldRuntime({...assembly,registryFactory:o=>createNativeAssetRegistry({...o,stageRoot:stageRoot.href,manifestURL:manifestURL.href,mailboxRoot:new URL("test/mail-glyphs/",stageRoot).href}),
 backendFactory({images,sizes,map,assets,hidden,onLost,deferTextureUploads=false,retainTexture,persistentScreenSource,typedGestureProvider,heldPuppySource,puppyRasterProvider}){
  refBitmap=images.puppy;puppyTexture=null;
  const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>identity(),hidden,onLost,deferTextureUploads,retainTexture,persistentScreenSource,typedGestureProvider,heldPuppySource,puppyRasterProvider,maxCommands:assembly.maxCommands,maxPixels:20_000_000,denseImmutableAtlas:true,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,nativeTargets:{"desk-monitors-target":{width:514,height:191,raster:true,stencil:false}},boundedLibraryStencilMarks:true,batchedNativeStrokes:true,analyticSingleSpriteClips:true,shapeFactory:createLibraryShapeGpuProgram,maxMeshVertices:2048,enableStencilScopes:true,enableNativeSpriteShadows:true,depthData:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes"))});backend=gpu;
  if(!gpu.ok)return gpu;const a=gpu.snapshot();if(a.pages!==2||a.allocatedPixels!==17777160||a.uploads!==56||a.uploadedPixels!==16702499||!a.persistentScreens||!a.typedGestures||!a.sharedActorTransaction||!a.heldPuppyRGBA||a.analyticSingleSpriteClip?.enabled!==true||!assembly.capabilities.every(c=>gpu.capabilities.includes(c))){gpu.dispose();throw Error("HOLD exact actual puppy normal backend ABI");}
  return {...gpu,draw(commands,projection,rects){if(!Object.isFrozen(commands))throw Error("HOLD mutable full sequence");const ok=gpu.draw(commands,projection,rects);if(ok){actualCommands=commands;const error=adoptedGL.getError(),lost=adoptedGL.isContextLost();fullDrawChecks++;if(document.hidden)hiddenDraws++;if(error!==adoptedGL.NO_ERROR||lost){fullDrawErrors.push({error,lost});throw Error("HOLD full authoritative draw GL failure");}
   if(pending){const p=pending;pending=null;try{p.resolve(captureActual());}catch(e){p.reject(e);}}
  }return ok;}};
 },readView:size,projectPointer:(e,v)=>({point:[(e.clientX-v.left)/v.unit,(e.clientY-v.top)/v.unit],unit:v.unit}),
 reduced:()=>matchMedia("(prefers-reduced-motion: reduce)").matches,
 uiFactory:opts=>createNativeUiRuntimePort({...opts,resolveAsset:n=>new URL("assets/"+n,stageRoot).href}),debugTrace:true,debugInputQueue:true,
 onError:e=>{status.textContent=String(e);window.__NATIVE_ERROR=String(e);window.__NATIVE_READY=false;}});
 for(const type of ["pointermove","pointerdown","pointerup","pointercancel","pointerleave","click"])canvas.addEventListener(type,e=>runtime.handlePointer(e));
 window.addEventListener("resize",()=>runtime.invalidateView());canvas.addEventListener("webglcontextrestored",e=>runtime.restoreContext(e));
 await runtime.start();window.__NATIVE_READY=true;status.textContent="Private actual puppy RGBA diagnostic";
 let monitor=null;for(let y=0;y<756&&!monitor;y+=2)for(let x=0;x<1344;x+=2)if(monitorHit(x,y)){monitor=[x,y];break;}
 window.__PUPPY=Object.freeze({evidence,monitor,context:contextActual,capture(){if(document.hidden||pending)throw Error("HOLD capture hidden/busy");return new Promise((resolve,reject)=>{pending={resolve,reject};runtime.invalidateView();setTimeout(()=>{if(pending?.resolve===resolve){pending=null;reject(Error("HOLD capture timeout"));}},5000);});}});
}
main().catch(e=>{status.textContent=String(e);window.__NATIVE_ERROR=String(e);});
