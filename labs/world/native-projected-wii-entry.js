// Isolated real browser Wii diagnostic. One shared world player, one visible
// native surface/scheduler. Detached reference canvases and raw GL context are
// fixture instrumentation only, never part of the runtime or timing claims.
import {createProjectedWiiAssembly} from "./native-projected-wii-assembly.js";
import {PROJECTED_TARGET_LIMITS,createProjectedActorOwner,planProjectedTarget} from "./native-projected-actor-owner.js";
import {registerLoungeMedia as originalMedia} from "../../src/rooms/lounge/media-reference.js";
import {paintWiiProps as originalProps} from "./wii-props-reference.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {createNativeWorldRuntime} from "./native-world-runtime.js";
import {createNativeAssetRegistry} from "./native-asset-registry.js";
import {createOrderedGpuBackend} from "./gpu-packed-backend.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {NATIVE_ASSET_ALIASES} from "./native-asset-contract.js";
import {createSharedBandResolver} from "./native-shared-player-room.js";
import {drawHeading} from "./player-atlas.js";
import {createWorldDrive,createFloorClip,paintDriveShadow,paintDriveAvatar} from "./player-drive.js";
import {prepareDepthOcclusion,createDepthPainter} from "./depth-occlusion.js";
const qp=new URLSearchParams(location.search),loopback=["127.0.0.1","localhost","[::1]"].includes(location.hostname),soft=qp.get("softwareCorrectness")==="1";
if(!loopback||qp.get("wiiFixture")!=="1"||qp.get("debug")!=="1")throw Error("Loopback-only original projected Wii diagnostic");
const MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630";
const canvas=document.querySelector("canvas"),status=document.querySelector("#status"),root=new URL("../",location.href),manifestURL=new URL("frozen-art-manifest.json",root);
const check=(x,m)=>{if(!x)throw Error(m)},sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
async function verified(path,h){const r=await fetch(new URL(path,root),{cache:"no-store",redirect:"error"});check(r.ok,"Missing pinned asset "+path);const b=await r.arrayBuffer();check(await sha(b)===h,"Wrong asset "+path);return b}
let phaseWatch=null,phaseFrames=new Map();let view,witness,gl,backend,runtime,latest,specs,oracle,capture,rawOwner,rawCanvas,rawGl,ready=false,revision=null,labels=new Set(),phases=new Set();
function size(){const w=innerWidth,h=innerHeight,density=Math.min(devicePixelRatio,Math.sqrt(2100000/Math.max(1,w*h))),width=Math.max(1,Math.floor(w*density)),height=Math.max(1,Math.floor(h*density)),unit=Math.min((w-2*Math.min(26,Math.max(8,w*.012)))/1344,h/862),left=(w-1344*unit)/2,top=(h-756*unit)/2;
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}view={w,h,width,height,unit,left,top,skyScale:Math.max(w/1344,h/756)/unit,projection:[width/w*unit,height/h*unit,width/w*left,height/h*top],rects:[[0,0,width,height]]};return view}
function identity(){
 gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:!soft});let why=null,renderer=null,vendor=null;
 if(!gl||gl.isContextLost())why="no live WebGL2 context";
 else{const ext=gl.getExtension("WEBGL_debug_renderer_info");if(!ext)why="GPU identity unavailable";else{renderer=String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));vendor=String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));const s=renderer+" "+vendor;
  if(/(^|\W)(warp|swiftshader|llvmpipe|softpipe|software|basic render driver|virtualbox|svga3d|virgl)(\W|$)/i.test(s))why="software or virtual renderer: "+renderer;
  else if(!/(intel|nvidia|amd|radeon|apple|adreno|mali|powervr|tegra|qualcomm|arc|geforce)/i.test(s))why="unrecognized GPU: "+renderer}}
 if(why&&(!soft||!gl))throw Error("HOLD "+why);witness={physicalCandidate:!why,correctnessOnly:!!why,renderer,vendor,reason:why};return {ok:true,gl,renderer:renderer??"unknown"};
}
const limits=()=>witness.correctnessOnly?{...PROJECTED_TARGET_LIMITS,maxPaintMsPerFrame:1000,maxPaintMsTotal60:30000,maxUploadCallMsPerFrame:1000,maxTotalCpuMsPerFrame:2000,maxPrepareMsPerFrame:3000}:PROJECTED_TARGET_LIMITS;
function rgba(g,w,h,rect=[0,0,w,h]){return g.getImageData(...rect).data}
const encode=b=>{let s="";for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)};
function readGL(g,w,h,rect=[0,0,w,h]){const [x,y,a,b]=rect,buf=new Uint8Array(a*b*4),out=new Uint8Array(buf.length);g.readPixels(x,h-y-b,a,b,g.RGBA,g.UNSIGNED_BYTE,buf);for(let i=0;i<b;i++)out.set(buf.subarray((b-1-i)*a*4,(b-i)*a*4),i*a*4);return out}
function ctx2(w,h,opaque=false){const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d",{alpha:!opaque});check(g,"source Canvas");return {c,g}}
function png(data,w,h){const {c,g}=ctx2(w,h),p=g.createImageData(w,h);p.data.set(data);g.putImageData(p,0,0);return c.toDataURL("image/png")}
async function buildOracle(map,assembly,manifest){
 const rows=new Map(manifest.files.map(r=>[r.destination,r])),im={},data={};
 for(const key of assembly.fixture.inputKeys){const a=NATIVE_ASSET_ALIASES[key];if(a.kind==="json")continue;const row=rows.get(a.path),b=await verified(a.path,row.sha256);if(a.kind==="bytes"){data[key]=new Uint8Array(b);continue}const u=URL.createObjectURL(new Blob([b])),i=new Image();try{i.src=u;await i.decode();check(i.naturalWidth===row.dimensions[0]&&i.naturalHeight===row.dimensions[1],"asset size");im[key]=i}finally{URL.revokeObjectURL(u)}}
 const sprites={...im,headings:{atlas:im.playerCompact,compactEntries:map.playerCompact.entries.headings},seated:{atlas:im.playerCompact,compactEntries:map.playerCompact.entries.seated}},
 slots=createNativeScenePlan(map).filter(s=>assembly.fixture.slotKeys.includes(s.key)),rects=Object.fromEntries(map.layers.map(([n,l,t,r,b])=>[n,[l/1.5-28,t/1.5-53,(r-l)/1.5,(b-t)/1.5]]));
 const sourceDrive=createWorldDrive(map),floor=createFloorClip(sourceDrive.surfaces),depth=createDepthPainter(prepareDepthOcclusion(map.depthOcclusion,data.depthBytes));
 let ctx,sourceScreen,now=0,reduced=false;const stage={dataset:{}};
 originalMedia({registerSprite(id,l,b,p){if(id==="mountain-screen")sourceScreen=p},registerAddition(){},getContext:()=>ctx,stage,motion:{checked:true},reduce:{get matches(){return reduced}},clockNow:()=>now*1000,contact(){},groundStain(){},halo:(...a)=>paintRadialHalo(ctx,...a),...Object.fromEntries(["oval","path","ramp"].map(k=>[k,(...a)=>worldPaintHelpers(ctx)[k](...a)]))});
 check(sourceScreen,"original CRT not bound");
 function crt(g,P){ctx=g;now=P.t;reduced=P.reduced;const w=P.wii;stage.dataset.loungeTv=P.media.power;stage.dataset.loungeWii=w?.playing?"playing":"idle";stage.wiiBootAt=w?.bootAt==null?null:w.bootAt*1000;stage.wiiStartedAt=w?w.readyAt*1000:null;
  const r=Math.random;Math.random=()=>.7;g.save();try{g.translate(239,386);g.lineCap=g.lineJoin="round";sourceScreen(reduced?0:now)}finally{g.restore();Math.random=r}}
 function props(g,p,P){g.save();g.translate(...p.point);g.scale(...p.scale);g.translate(-p.point[0],-p.point[1]);try{originalProps(g,p,P.t,P.reduced)}finally{g.restore()}}
 function rider(g,p,P){g.save();g.translate(...p.point);g.scale(...p.scale);g.translate(-p.point[0],-p.point[1]);drawHeading(g,p.seated||p.wii?sprites.seated:sprites.headings,p.point,p.heading,P.t,!P.reduced);g.restore();props(g,p,P)}
 function draw(v,P,sourceMode="all"){
  const {c,g}=ctx2(v.width,v.height,sourceMode==="all");if(sourceMode==="all"){g.fillStyle="#101829";g.fillRect(0,0,c.width,c.height)}g.setTransform(v.projection[0],0,0,v.projection[1],v.projection[2],v.projection[3]);
  if(sourceMode==="crt"){crt(g,P);return {c,g}}if(sourceMode==="props"){if(P.petPose?.wii)props(g,P.petPose,P);return {c,g}}
  const point=P.visiblePlayer;for(const s of slots){const id=s.id;if(id==="sky"){const z=v.skyScale;g.drawImage(im.sky,672-672*z,378-378*z,1344*z,756*z);continue}if(s.kind==="plate"){g.drawImage(im[id],...rects[id]);continue}
   if(id==="mountain-screen"){crt(g,P);continue}
   if(id==="beanbag"){const [x,y,w,h]=map.boxes.beanbag;g.save();g.translate(x+w*.54,y+h*.86);g.scale(...P.bagScale);g.translate(-x-w*.54,-y-h*.86);g.drawImage(im.beanbag,x,y,w,h);g.restore();if(P.bagLayer)rider(g,P.petPose,P);continue}
   if(id!=="avatar"||!point||P.band!==s.band||P.bagLayer)continue;
   if(P.petPose){rider(g,P.petPose,P);continue}
   if(P.ordinary){if(P.drive?.shadow)paintDriveShadow(g,P.drive.shadow,floor);const paint=q=>paintDriveAvatar(q,sprites,P.player,P.heading,P.t,!P.reduced,P.drive);const masked=depth.draw(g,P.player,{scaleX:v.projection[0],scaleY:v.projection[1],offsetX:v.projection[2],offsetY:v.projection[3],unit:v.unit,skipDesk:P.skipDesk,skipBag:P.skipBag},paint,P.drive?.extension>.001);if(!masked)paint(g)}
  }return {c,g}
 }
 return {draw,crt,props,shot:()=>{const r=Math.random;Math.random=()=>.7;try{return stage.wiiShot?.(now*1000)}finally{Math.random=r}}}
}
function rawTargets(groups,P){
 if(!rawOwner){rawCanvas=document.createElement("canvas");rawCanvas.width=view.width;rawCanvas.height=view.height;rawGl=rawCanvas.getContext("webgl2",{alpha:true,premultipliedAlpha:true,antialias:false,preserveDrawingBuffer:true,depth:false,stencil:false,failIfMajorPerformanceCaveat:!soft});check(rawGl,"fixture raw GPU unavailable");rawOwner=createProjectedActorOwner(rawGl,specs,{makeProgram:createSceneProgram,limits:limits()})}
 const g=rawGl;if(rawCanvas.width!==view.width||rawCanvas.height!==view.height){rawCanvas.width=view.width;rawCanvas.height=view.height}
 g.viewport(0,0,view.width,view.height);g.disable(g.SCISSOR_TEST);g.disable(g.STENCIL_TEST);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);const before=rawOwner.snapshot();
 check(rawOwner.prepare(groups,view.projection,{restoreParent(){g.bindFramebuffer(g.FRAMEBUFFER,null)}}),"test projected target prepare");const first=rawOwner.snapshot();check(rawOwner.prepare(groups,view.projection,{restoreParent(){g.bindFramebuffer(g.FRAMEBUFFER,null)}}),"test revision reuse");const warm=rawOwner.snapshot();check(warm.uploads===first.uploads,"same projected source reuploaded");
 const out=[];for(const c of groups){
  g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);rawOwner.sample(c,view.width,view.height);
  const source=oracle.draw(view,P,c.key==="wii-crt"?"crt":"props"),p=planProjectedTarget(specs[c.key].bounds(c.state),view.projection,specs[c.key]),[x,y,w,h]=p.rect;
  const rect=[Math.max(0,x-3),Math.max(0,y-3),0,0];rect[2]=Math.min(view.width,x+w+3)-rect[0];rect[3]=Math.min(view.height,y+h+3)-rect[1];
  out.push({key:c.key,rect,target:p.rect,reference:encode(rgba(source.g,view.width,view.height,rect)),gpuPremul:encode(readGL(g,view.width,view.height,rect))})
 }check(g.getError()===g.NO_ERROR,"fixture raw GPU error");return {out,before,first,warm};
}
function evidence(){return {ready,witness,view,runtime:runtime?.snapshot(),backend:backend?.snapshot(),state:latest?.state,labels:[...labels],phases:[...phases],fullWorld:false,performanceMeasured:false,releaseGatePass:false,limits:PROJECTED_TARGET_LIMITS}}
async function main(){
 size();identity();const map=JSON.parse(new TextDecoder().decode(await verified("test/world.json",MAP))),manifest=JSON.parse(new TextDecoder().decode(await verified("frozen-art-manifest.json",MANIFEST))),band=createSharedBandResolver(map);let leave=null;
 for(let y=510;y>=490&&!leave;y-=5)for(let x=185;x<=220&&!leave;x+=5)if(band([x,y])==="front")leave=[x,y];check(leave,"source exit unavailable");
 const assembly=createProjectedWiiAssembly(map,{observe:s=>{latest=s;const p=s.state;if(p.wii?.phase)phases.add(p.wii.phase);if(p.media.shot?.shot?.label)labels.add(p.media.shot.shot.label)},withTargets:s=>specs=s,shotRandom:()=>.7});
 oracle=await buildOracle(map,assembly,manifest);runtime=createNativeWorldRuntime({...assembly,registryFactory:o=>createNativeAssetRegistry({...o,stageRoot:root.href,manifestURL:manifestURL.href}),
 backendFactory({images,sizes,map,assets,hidden,onLost}){const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:identity,hidden,onLost,maxCommands:assembly.maxCommands,maxPixels:18_000_000,projectedTargets:specs,projectedTargetLimits:limits(),depthData:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes"))});backend=gpu;if(!gpu.ok)return gpu;return {...gpu,draw(commands,projection,rects){const ok=gpu.draw(commands,projection,rects);const phase=latest?.state.wii?.phase,watch=phaseWatch?.includes(phase)&&!phaseFrames.has(phase);if(ok&&(capture||watch)){const q=capture;capture=null;try{const raw=readGL(gl,view.width,view.height),ref=oracle.draw(view,latest.state),groups=commands.filter(c=>c.kind==="projected-authored-target"),rawSource=rawTargets(groups,latest.state);const shot=oracle.shot();if(latest.state.media.shot)check(JSON.stringify(shot)===JSON.stringify(latest.state.media.shot),"original shot plan mismatch");const result={raw:png(raw,view.width,view.height),reference:ref.c.toDataURL("image/png"),rawSource,evidence:evidence()};if(watch)phaseFrames.set(phase,result);q?.resolve(result)}catch(e){q?.reject(e);if(watch){window.__WII_ERROR=String(e);phaseWatch=null}}}return ok}};},
 readView:size,projectPointer:(e,v)=>({point:[(e.clientX-v.left)/v.unit,(e.clientY-v.top)/v.unit],unit:v.unit}),reduced:()=>matchMedia("(prefers-reduced-motion: reduce)").matches,debugTrace:true,onError:e=>{window.__WII_ERROR=String(e);status.textContent=String(e)}});
 for(const type of ["pointermove","pointerdown","pointerup","pointercancel","pointerleave","click"])canvas.addEventListener(type,e=>runtime.handlePointer(e));window.addEventListener("resize",()=>runtime.invalidateView());canvas.addEventListener("webglcontextrestored",e=>runtime.restoreContext(e));window.addEventListener("pagehide",()=>{runtime.dispose();rawOwner?.dispose()},{once:true});
 await runtime.start();ready=true;status.textContent="Scoped original Wii fixture (not full world)";
 window.__wii=Object.freeze({ready:true,scope:assembly.fixture,targets:{console:[258,463],tv:[260,405],leave},evidence,
 watchPhases(){phaseFrames.clear();phaseWatch=["approach","insert","return","boot","bowling"]},phaseFrames(){return Array.from(phaseFrames.keys())},takePhaseFrames(){phaseWatch=null;const a=Array.from(phaseFrames.entries());phaseFrames.clear();return a},capture(){check(!capture,"capture pending");return new Promise((resolve,reject)=>{capture={resolve,reject};runtime.invalidateView()})},parkRaw(){const before=rawOwner?.snapshot();rawOwner?.park();return {before,after:rawOwner?.snapshot()}}})
}
main().catch(e=>{window.__WII_ERROR=String(e);status.textContent=String(e);console.error(e)});
