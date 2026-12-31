// Diagnostic-only browser entry: actual one-surface native world runtime,
// with a detached Canvas oracle ONLY on explicit loopback fixture requests.
import {createMultiRegionAssembly,MULTI_REGION_BOXES} from "./native-multi-region.js";
import {runVisiblePreflight} from "./native-visible-preflight.js";
import {createNativeWorldRuntime} from "./native-world-runtime.js";
import {createNativeAssetRegistry} from "./native-asset-registry.js";
import {createOrderedGpuBackend} from "./gpu-packed-backend.js";
import {prepareDepthOcclusion,createDepthPainter} from "./depth-occlusion.js";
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
const qp=new URLSearchParams(location.search),manual=qp.get("fixture")==="1",loopback=["127.0.0.1","localhost","::1","[::1]"].includes(location.hostname),lifeDiagnostic=!manual&&location.protocol==="http:"&&location.hostname==="127.0.0.1"&&qp.get("lifecycleDiagnostic")==="1",soft=(manual&&loopback||lifeDiagnostic)&&qp.get("softwareCorrectness")==="1";
if(manual&&!loopback)throw Error("Fixture only on loopback");
const bootDiagnostic=(manual||lifeDiagnostic)&&location.protocol==="http:"&&location.hostname==="127.0.0.1"&&qp.get("bootDiagnostic")==="1",streamDecode=bootDiagnostic&&qp.get("decodeStrategy")==="stream";
const canvas=document.querySelector("canvas"),status=document.querySelector("#status"),scopeText=document.querySelector("#scope"),shots=Object.create(null);
let runtime,view,ctxGL,backend,assetStats=null,bootStart=null,bootDurationMs=null,ready=false,witness=null,latest=null,manualTime=0,rafId=0,callbacks=new Map(),captureNext=false,raw=null,oracle=null,targets=null;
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
function findPoint(box,predicate){const [x,y,w,h]=box;let best=null,error=Infinity;for(let v=y+.5;v<y+h;v++)for(let u=x+.5;u<x+w;u++){const e=(u-x-w/2)**2+(v-y-h/2)**2;if(e<error&&predicate([u,v])){best=[u,v];error=e;}}if(best)return best;throw Error("No original fixture hit "+box);}
function makeTargets(map,assets){
 const actor=createKitchenActors(map.kitchenActors),a={};
 for(const id of kitchenActorIds)a[id]=findPoint(map.boxes[id],p=>actor.hit(...p,0,false)===id);
 for(const s of map.stools){const id="stool-"+s.i,m=map.mediaMasks[id],mask=assets.bytes(id+"Hit"),[l,t,r,b]=s.seat.area;a[id]=findPoint([l,t,r-l,b-t],p=>[.27,1,1.3].every(u=>spriteHit(mask,m.size,m.box,p,u)));}
 const o=assets.bytes("orreryHit"),q=assets.bytes("scopeHit");
 a.orrery=findPoint(map.boxes.orrery,p=>[.27,1,1.3].every(u=>spriteHit(o,[339,344],map.boxes.orrery,p,u)&&!spriteHit(q,[158,203],map.boxes["brass-scope"],p,u)));
 return a;
}
async function buildOracle(map,assembly,manifest){
 // Independent original-source Canvas painter on selected slots only; never
 // participates in native runtime/scheduler or live draws.
 const c=document.createElement("canvas"),g=c.getContext("2d",{alpha:false}),rows=new Map(manifest.files.map(r=>[r.destination,r])),im={},data={};
 for(const key of assembly.fixture.inputKeys){
  const a=NATIVE_ASSET_ALIASES[key],r=rows.get(a.path);if(a.kind==="json")continue;const b=await verified(by(a.path),r.sha256);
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
 return function render(v,k,e){
  const t=k.clock.t,still=k.clock.reduced,K=k.state,E=e.state,p=K.pose?.point??K.player;let masked=false;
  c.width=v.width;c.height=v.height;g.fillStyle="#101829";g.fillRect(0,0,c.width,c.height);g.setTransform(v.projection[0],0,0,v.projection[1],v.projection[2],v.projection[3]);
  for(const s of slots){
   const id=s.id;
   if(id==="sky"){const z=v.skyScale;g.drawImage(im.sky,672-672*z,378-378*z,1344*z,756*z);continue;}
   if(s.kind==="plate"){g.drawImage(im[id],...plateRects[id]);continue;}
   if(s.kind==="effect"){
    if(kitchenActorIds.includes(id))paintKitchenActor(g,sprites,map.kitchenActors,id,K.kitchen,map.boxes[id]);
    else if(id.startsWith("stool-")){const i=Number(id.slice(6));drawTrimmed(g,sprites[id],map.stoolCompact[i].entries[K.stools[i]+18],stoolCell(K.stools[i],map.stools[i].rasterCell),map.boxes[id]);}
    else if(id==="windmill")inBox(id,110,144,()=>paintWindmillAtlas(g,im.exteriorAtlas,map.exterior.tiles,still?0:Math.floor(t*30)/30));
    else if(id==="orrery")inBox(id,226,229,()=>paintOrreryAtlas(g,im.orreryAtlas,map.orrery.parts,E.frame));
    else throw Error("Unexpected oracle slot "+id);
    continue;
   }
   if(!p||s.band!==K.band)continue;
   if(id==="avatar"){
    if(K.pose){g.save();g.translate(...p);g.scale(...K.pose.scale);g.translate(-p[0],-p[1]);drawHeading(g,K.pose.seated?sprites.seated:sprites.headings,p,K.pose.heading,t,!still);g.restore();}
    else{
     if(K.drivePose?.shadow)paintDriveShadow(g,K.drivePose.shadow,floor);
     const paint=q=>paintDriveAvatar(q,sprites,p,K.heading,t,!still,K.drivePose);
     masked=depth.draw(g,p,{scaleX:v.projection[0],scaleY:v.projection[1],offsetX:v.projection[2],offsetY:v.projection[3],unit:v.unit,skipDesk:false,skipBag:false},paint,K.drivePose?.extension>.001);
     if(!masked)paint(g);
    }
   }else if(id==="avatar-locator"&&!K.pose&&K.drivePose&&!masked){
    const key=s.band==="tree"?"blossom-tree":s.band==="sofa"?"sofa":s.band==="table"?"coffee-table":null;
    if(key&&(key==="blossom-tree"?sourceDrive.onTreeFoot(p):avatarMaskOverlap(data[key+"Hit"],map.mediaMasks[key],p))){
     const b=map.boxes[key==="blossom-tree"?"blossom-sway":key],f=geom.find(v=>v.ids[0]===key),gap=frontGap(b,f.front,...p);
     if(gap>0){g.save();g.globalAlpha=1-.62*Math.min(1,gap*v.unit/8);paintDriveAvatar(g,sprites,p,K.heading,t,!still,K.drivePose);g.restore();}
    }
   }
  }
  return c.toDataURL("image/png");
 };
}
function evidence(){return {ready,scope:scopeText.textContent,witness,runtime:runtime?.snapshot(),backend:backend?.snapshot(),...(bootDiagnostic?{startup:{decodeStrategy:streamDecode?"stream":"eager",durationMs:bootDurationMs,assets:assetStats?.()??null}}:{}),view,targets,rooms:shots,performanceMeasured:false,fullWorld:false,releaseGatePass:false};}
if(lifeDiagnostic)Object.defineProperty(window,"__MULTI_LIFECYCLE",{value:()=>evidence()});
const preflightLifetime=new AbortController();
window.addEventListener("pagehide",()=>preflightLifetime.abort(),{once:true});
async function main(){
 const {map,manifest}=await runVisiblePreflight(document,async({signal,gate})=>{
  gate();size();identity(); // strict hardware HOLD before art allocation; software loopback correctness only
  gate();const map=JSON.parse(new TextDecoder().decode(await verified(by("test/world.json"),MAP,signal)));
  gate();const manifest=JSON.parse(new TextDecoder().decode(await verified(manifestURL,MANIFEST,signal)));
  gate();return {map,manifest};
 },{signal:preflightLifetime.signal});
 const assembly=createMultiRegionAssembly(map,{observe:manual?(id,s,c)=>{shots[id]={...s,clock:c};}:null});
 scopeText.textContent=assembly.fixture.effects.join(", ")+"; excluded "+assembly.fixture.excludedSlotKeys.join(", ");
 if(manual)oracle=await buildOracle(map,assembly,manifest);
 runtime=createNativeWorldRuntime({...assembly,registryFactory:o=>createNativeAssetRegistry({...o,stageRoot:stageRoot.href,manifestURL:manifestURL.href,...(bootDiagnostic?{decodeStrategy:streamDecode?"stream":"eager",measureBoot:true}:{})}),
  backendFactory({images,sizes,map,assets,hidden,onLost,deferTextureUploads=false}){
   if(bootDiagnostic)assetStats=()=>assets.snapshot();
   if(manual)targets=makeTargets(map,assets);
   const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>identity(),hidden,onLost,maxCommands:assembly.maxCommands,maxPixels:16_000_000,deferTextureUploads,depthData:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes"))});backend=gpu;
   if(!gpu.ok)return gpu;
   return {...gpu,draw(commands,projection,rects){const ok=gpu.draw(commands,projection,rects);if(ok&&manual&&captureNext){raw=rawPNG();captureNext=false;}return ok;}};
  },
  readView:size,projectPointer:(e,v)=>({point:[(e.clientX-v.left)/v.unit,(e.clientY-v.top)/v.unit],unit:v.unit}),
  reduced:()=>matchMedia("(prefers-reduced-motion: reduce)").matches,
  ...(manual?{request(fn){const id=++rafId;callbacks.set(id,fn);return id;},cancel:id=>callbacks.delete(id),now:()=>manualTime,wallNow:()=>1700000000000+manualTime,debugTrace:true}:{}),
  onError:e=>{status.textContent=String(e);window.__MULTI_ERROR=String(e);}
 });
 for(const type of ["pointermove","pointerdown","pointerup","pointercancel","pointerleave","click"])canvas.addEventListener(type,e=>runtime.handlePointer(e));
 window.addEventListener("resize",()=>runtime.invalidateView());canvas.addEventListener("webglcontextrestored",e=>runtime.restoreContext(e));window.addEventListener("pagehide",()=>runtime.dispose(),{once:true});
 if(bootDiagnostic)bootStart=performance.now();const start=runtime.start();
 if(manual){
  for(let i=0;i<800&&runtime.snapshot().status!=="first-frame"&&runtime.snapshot().status!=="failed";i++)await new Promise(r=>setTimeout(r,20));
  if(runtime.snapshot().status==="first-frame")tick();
 }
 await start;if(bootDiagnostic)bootDurationMs=performance.now()-bootStart;ready=true;status.textContent="Scoped native diagnostic — outside selected regions, avatar holds last supported position.";
 if(manual)window.__MULTI=Object.freeze({tick,evidence,capture(){captureNext=true;runtime.invalidateView();for(let i=0;i<3&&captureNext;i++)tick();if(captureNext||!raw)throw Error("No native frame captured");return {raw,reference:oracle(view,shots["player-kitchen"],shots["exterior-orrery"]),evidence:evidence()};}});
 window.__MULTI_READY=true;
}
main().catch(e=>{status.textContent=String(e);window.__MULTI_ERROR=String(e);console.error(e);});
