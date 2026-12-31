// Diagnostic-only projected mug shared-world entry: actual one-surface runtime,
// deterministic scheduler phases and detached direct source Canvas oracle on loopback only.
import {createMultiRegionAssembly,projectedMugTargets} from "./native-multi-region.js";
import {createProjectedMugSpecs} from "./native-projected-mug.js";
import {PROJECTED_TARGET_LIMITS} from "./native-projected-actor-owner.js";
import {paintMugProps} from "./mugs.js";
import {paintCushionContact} from "./lounge-seats.js";
import {sleepBreath} from "../../src/rooms/lounge/cat-sleep.js";
import {deskFrame,deskCompactDraw} from "./desk-atlas.js";
import {runVisiblePreflight} from "./native-visible-preflight.js";
import {createNativeWorldRuntime} from "./native-world-runtime.js";
import {createNativeAssetRegistry} from "./native-asset-registry.js";
import {createOrderedGpuBackend} from "./gpu-packed-backend.js";
import {prepareDepthOcclusion,createDepthPainter,activeDepth} from "./depth-occlusion.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {NATIVE_ASSET_ALIASES} from "./native-asset-contract.js";
import {kitchenActorIds,paintKitchenActor} from "./kitchen-actors.js";
import {drawTrimmed} from "./trimmed-atlas.js";
import {stoolCell} from "./stool-atlas.js";
import {drawHeading,drawHeadingFrame} from "./player-atlas.js";
import {createWorldDrive,createFloorClip,paintDriveShadow,paintDriveAvatar,avatarMaskOverlap} from "./player-drive.js";
import {createSceneGeometry} from "../../src/engine/scene/placement-data.js";
import {frontGap} from "../../src/engine/core/scene-space.js";
import {paintWindmillAtlas} from "./exterior-atlas.js";
import {paintOrreryAtlas} from "./orrery-atlas.js";
const MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630";
const qp=new URLSearchParams(location.search),manual=true,realUi=false,diagnostic=qp.get("mugFixture")==="1",includeUi=false,loopback=["127.0.0.1","localhost","::1","[::1]"].includes(location.hostname),soft=diagnostic&&loopback&&qp.get("softwareCorrectness")==="1";
if(!diagnostic||!loopback)throw Error("Exclusive projected mug diagnostic only on loopback");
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
 for(let n=0;n<count;n++){if(callbacks.size!==1)break;const [id,fn]=callbacks.entries().next().value;callbacks.delete(id);manualTime+=1000/60+.001;fn(manualTime);}return runtime.snapshot();
}
function makeTargets(map,assets){
 const points=projectedMugTargets(map,assets),depth=prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes"));
 return {...points,"mug-leave":[355,304],depthWitness:Object.fromEntries(Object.entries(points).map(([key,p])=>[key,[.27,1,1.3].map(unit=>({unit,ids:activeDepth(depth,p,unit).map(x=>x.id)}))]))};
}
async function buildOracle(map,assembly,manifest){
 // Detached source-only Canvas oracle. It uses original author painters,
 // not the native command replay or a second world state/scheduler.
 const c=document.createElement("canvas"),g=c.getContext("2d",{alpha:false}),rows=new Map(manifest.files.map(r=>[r.destination,r])),im={},data={};
 for(const key of assembly.fixture.inputKeys){
  const a=NATIVE_ASSET_ALIASES[key];if(a.kind==="json"||a.supplemental)continue; // mailbox reference paints actual source vectors, not glyph textures
  const r=rows.get(a.path),b=await verified(by(a.path),r.sha256);
  if(a.kind==="bytes"){data[key]=new Uint8Array(b);continue;}
  if(a.kind!=="texture")throw Error("Unexpected fixture oracle asset "+key);
  const url=URL.createObjectURL(new Blob([b],{type:a.path.endsWith(".png")?"image/png":"image/webp"})),i=new Image();
  try{i.src=url;await i.decode();if(i.naturalWidth!==r.dimensions[0]||i.naturalHeight!==r.dimensions[1])throw Error("Oracle texture size "+key);im[key]=i;}finally{URL.revokeObjectURL(url);}
 }
 const sprites={...im,headings:{atlas:im.playerCompact,compactEntries:map.playerCompact.entries.headings},seated:{atlas:im.playerCompact,compactEntries:map.playerCompact.entries.seated}};
 const sourceDrive=createWorldDrive(map),floor=createFloorClip(sourceDrive.surfaces),depth=createDepthPainter(prepareDepthOcclusion(map.depthOcclusion,data.depthBytes));
 const geom=createSceneGeometry(false).depthGroups,slots=createNativeScenePlan(map).filter(s=>assembly.fixture.slotKeys.includes(s.key));
 const plateRects=Object.fromEntries(map.layers.map(([n,l,t,r,b])=>[n,[l/1.5-28,t/1.5-53,(r-l)/1.5,(b-t)/1.5]]));
 function inBox(id,sw,sh,fn){const [x,y,w,h]=map.boxes[id];g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.translate(x,y);g.scale(w/sw,h/sh);fn();g.restore();}
 function rider(p,t,still){g.save();g.translate(...p.point);g.scale(...p.scale);g.translate(-p.point[0],-p.point[1]);drawHeading(g,p.seated||p.wii?sprites.seated:sprites.headings,p.point,p.heading,t,!still);g.restore();}
 function chair(side,P){const d=deskCompactDraw(map.deskCompact.entries[side][deskFrame(P.deskAngle)],map.boxes["desk-chair-model"]);g.drawImage(im.deskCompact,...d.source,...d.dest);}
 return function render(v,rooms){
  const k=rooms.kitchen,e=rooms["exterior-orrery"],p=rooms["player-room"];
  const t=p.clock.t,still=p.clock.reduced,K=k.state.kitchen,E=e.state,P=p.state,point=P.visiblePlayer;let masked=false;
  c.width=v.width;c.height=v.height;g.fillStyle="#101829";g.fillRect(0,0,c.width,c.height);g.setTransform(v.projection[0],0,0,v.projection[1],v.projection[2],v.projection[3]);
  for(const s of slots){
   const id=s.id;
   if(id==="sky"){const z=v.skyScale;g.drawImage(im.sky,672-672*z,378-378*z,1344*z,756*z);continue;}
   if(s.kind==="plate"){g.drawImage(im[id],...plateRects[id]);continue;}
   if(s.kind==="effect"){
    if(kitchenActorIds.includes(id))paintKitchenActor(g,sprites,map.kitchenActors,id,K,map.boxes[id]);
    else if(id.startsWith("stool-")){const i=Number(id.slice(6));drawTrimmed(g,sprites[id],map.stoolCompact[i].entries[P.stools[i]+18],stoolCell(P.stools[i],map.stools[i].rasterCell),map.boxes[id]);}
    else if(id==="desk-chair-model"){chair("rear",P);if(!P.deskPose?.occlude)chair("front",P);}
    else if(id==="windmill")inBox(id,110,144,()=>paintWindmillAtlas(g,im.exteriorAtlas,map.exterior.tiles,still?0:Math.floor(t*30)/30));
    else if(id==="orrery")inBox(id,226,229,()=>paintOrreryAtlas(g,im.orreryAtlas,map.orrery.parts,E.frame));
    else if(id==="coffee-table"){const sip=P.sipPose;if(sip&&!P.menuOpen){if(sip.contact>.65)drawHeadingFrame(g,sprites.headings,sip.point,sip.heading,true);else drawHeading(g,sprites.headings,sip.point,sip.heading,t,!still);}g.drawImage(im[sip?.holding?"table-clean-"+sip.name:"coffee-table"],...map.boxes["coffee-table"]);if(sip&&!P.menuOpen)paintMugProps(g,sip,sprites);}
    else if(id==="beanbag"){if(P.bagLayer)throw Error("Beanbag action outside projected mug fixture");const [x,y,w,h]=map.boxes.beanbag;g.save();g.translate(x+w*.54,y+h*.86);g.scale(...P.bagScale);g.translate(-x-w*.54,-y-h*.86);g.drawImage(im.beanbag,x,y,w,h);g.restore();}
    else if(id==="cat"){if(P.catLayer||P.petPose?.wii)throw Error("Other lounge action outside projected mug fixture");const pose=P.petPose;paintCushionContact(g,pose,still);inBox(id,58,30,()=>{const breath=still?0:sleepBreath(t);g.translate(29,25.8);g.scale(1+.008*breath,1+.034*breath);g.translate(-29,-25.8);g.drawImage(im.cat,0,0,58,30);});}
    else throw Error("Unexpected oracle slot "+id);
    continue;
   }
   if(id==="occluded-desk-front"){
    if(P.deskPose?.occlude){if(!P.menuOpen)rider(P.deskPose,t,still);chair("front",P);}continue;
   }
   if(!point||s.band!==P.band||P.menuOpen)continue;
   if(id==="avatar"){
    if(P.deskPose){if(!P.deskPose.occlude)rider(P.deskPose,t,still);}
    else if(P.petPose&&!P.catLayer&&!P.bagLayer)rider(P.petPose,t,still);
    else if(P.ordinary){
     if(P.drive?.shadow)paintDriveShadow(g,P.drive.shadow,floor);
     const paint=q=>paintDriveAvatar(q,sprites,P.player,P.heading,t,!still,P.drive);
     masked=depth.draw(g,P.player,{scaleX:v.projection[0],scaleY:v.projection[1],offsetX:v.projection[2],offsetY:v.projection[3],unit:v.unit,skipDesk:P.skipDesk,skipBag:P.skipBag},paint,P.drive?.extension>.001);
     if(!masked)paint(g);
    }
   }else if(id==="avatar-locator"&&P.ordinary&&P.drive&&!masked){
    const key=s.band==="tree"?"blossom-tree":s.band==="sofa"?"sofa":s.band==="table"?"coffee-table":null;
    if(key&&(key==="blossom-tree"?sourceDrive.onTreeFoot(point):avatarMaskOverlap(data[key+"Hit"],map.mediaMasks[key],point))){
     const b=map.boxes[key==="blossom-tree"?"blossom-sway":key],f=geom.find(v=>v.ids[0]===key),gap=frontGap(b,f.front,...point);
     if(gap>0){g.save();g.globalAlpha=1-.62*Math.min(1,gap*v.unit/8);paintDriveAvatar(g,sprites,point,P.heading,t,!still,P.drive);g.restore();}
    }
   }
  }
  return c.toDataURL("image/png");
 };
}
function evidence(){return {ready,scope:scopeText.textContent,witness,runtime:runtime?.snapshot(),backend:backend?.snapshot(),view,targets,rooms:shots,performanceMeasured:false,fullWorld:false,releaseGatePass:false,projectedSourceLimits:PROJECTED_TARGET_LIMITS,deterministicClock:true,softwareCpuBudgetBypass:witness?.correctnessOnly===true};}
const preflightLifetime=new AbortController();
window.addEventListener("pagehide",()=>preflightLifetime.abort(),{once:true});
async function main(){
 const {map,manifest}=await runVisiblePreflight(document,async({signal,gate})=>{
  gate();size();identity(); // strict hardware HOLD before art allocation; software loopback correctness only
  gate();const map=JSON.parse(new TextDecoder().decode(await verified(by("test/world.json"),MAP,signal)));
  gate();const manifest=JSON.parse(new TextDecoder().decode(await verified(manifestURL,MANIFEST,signal)));
  gate();return {map,manifest};
 },{signal:preflightLifetime.signal});
 const assembly=createMultiRegionAssembly(map,{includeUi,includeProjectedMug:true,observe:diagnostic?(id,s,c)=>{shots[id]={...s,clock:c};}:null});
 scopeText.textContent=assembly.fixture.effects.join(", ")+"; excluded "+assembly.fixture.excludedSlotKeys.join(", ");
 if(diagnostic)oracle=await buildOracle(map,assembly,manifest);
 runtime=createNativeWorldRuntime({...assembly,registryFactory:o=>createNativeAssetRegistry({...o,stageRoot:stageRoot.href,manifestURL:manifestURL.href,...(includeUi?{mailboxRoot:new URL("test/mail-glyphs/",stageRoot).href}:{})}),
  backendFactory({images,sizes,map,assets,hidden,onLost}){
   if(diagnostic)targets=makeTargets(map,assets);
   const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>identity(),hidden,onLost,maxCommands:assembly.maxCommands,maxPixels:18_000_000,projectedTargets:createProjectedMugSpecs(),projectedTargetLimits:witness.correctnessOnly?{maxPaintMsPerFrame:1000,maxPaintMsTotal60:30000,maxUploadCallMsPerFrame:1000,maxTotalCpuMsPerFrame:2000,maxPrepareMsPerFrame:3000}:PROJECTED_TARGET_LIMITS,depthData:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes"))});backend=gpu;
   if(!gpu.ok)return gpu;
   return {...gpu,draw(commands,projection,rects){const ok=gpu.draw(commands,projection,rects);if(ok&&diagnostic&&captureNext){raw=rawPNG();captureNext=false;if(captureResolve){const resolve=captureResolve;captureResolve=null;queueMicrotask(()=>resolve({raw,reference:oracle(view,shots),evidence:evidence()}));}}return ok;}};
  },
  readView:size,projectPointer:(e,v)=>({point:[(e.clientX-v.left)/v.unit,(e.clientY-v.top)/v.unit],unit:v.unit}),
  reduced:()=>matchMedia("(prefers-reduced-motion: reduce)").matches,
  debugTrace:diagnostic,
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
 await start;ready=true;status.textContent="Shared native projected mug diagnostic (deterministic source phase clock) — other held effects excluded.";
 if(diagnostic)window.__MULTI=Object.freeze({tick,evidence,capture(){if(document.hidden||captureNext)throw Error("Cannot capture hidden or busy frame");captureNext=true;runtime.invalidateView();if(manual){for(let i=0;i<3&&captureNext;i++)tick();if(captureNext||!raw)throw Error("No native frame captured");return {raw,reference:oracle(view,shots),evidence:evidence()};}return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{captureNext=false;captureResolve=null;reject(Error("No native UI frame captured"));},5000);captureResolve=x=>{clearTimeout(timer);resolve(x);};});}});
 window.__MULTI_READY=true;
}
main().catch(e=>{status.textContent=String(e);window.__MULTI_ERROR=String(e);console.error(e);});
