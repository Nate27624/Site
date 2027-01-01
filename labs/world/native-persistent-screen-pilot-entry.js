// Diagnostic-only projected cat shared-world entry: actual one-surface native runtime,
// with a detached Canvas oracle ONLY on explicit loopback fixture requests.
import {createMonitorMotion,monitorRegions,monitorBox} from "./monitor-motion.js";
import {registerLoungeMedia} from "../../src/rooms/lounge/media.js";
import {paintWiiProps} from "./wii-props.js";
import {originalWiiPropsBounds} from "./native-typed-wii-props-source.js";
import {planProjectedTarget} from "./native-projected-actor-owner.js";
import {planPersistentCRT} from "./native-persistent-screen-batch.js";
import {extendNativeOriginalAmbientAssembly} from "./native-original-ambient.js";
import {branchBounds} from "../../src/rooms/pond/blossom-composite.js";
import {petalPose,pondPetalPose} from "../../src/rooms/pond/petal-motion.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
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
import {singleSpriteClip} from "./gpu-native-single-sprite-clip.js";
import {SHELF_HIT_PATHS} from "./gpu-atlas-actors.js";
import {parseNativeClipPath} from "./native-shelf-clip.js";
import {compoundContains} from "./gpu-native-stencil-scopes.js";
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
const qp=new URLSearchParams(location.search),manual=true,realUi=true,diagnostic=qp.get("persistentScreenPilot")==="1",lifecycle=false,includeUi=true,loopback=["127.0.0.1","localhost","::1","[::1]"].includes(location.hostname),soft=diagnostic&&loopback&&qp.get("softwareCorrectness")==="1";
const denseAtlas=true,boundedMark=true,batchedNativeStrokes=true,analyticSingleSpriteClips=qp.get("analyticClip")==="1";
if(!loopback||!diagnostic)throw Error("Exclusive expanded native diagnostic only on loopback");
const profileEnabled=false,stream=false,entryBoot=null;let disposeProfileExport=null;
const canvas=document.querySelector("canvas"),status=document.querySelector("#status"),scopeText=document.querySelector("#scope"),shots=Object.create(null);
let runtime,view,ctxGL,backend,ready=false,witness=null,latest=null,manualTime=0,rafId=0,callbacks=new Map(),captureNext=false,raw=null,oracle=null,targets=null,captureResolve=null,retainedFrame=null,referenceData=null;
const stageRoot=new URL("../",location.href),manifestURL=new URL("frozen-art-manifest.json",stageRoot);
const by=(p)=>new URL(p,stageRoot);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
async function verified(url,hash,signal){const r=await fetch(url,{cache:"force-cache",credentials:"same-origin",redirect:"error",signal});if(!r.ok)throw Error("Asset "+r.status+" "+url);const b=await r.arrayBuffer();if(await sha(b)!==hash)throw Error("Unpinned "+url);return b;}
function size(){
 const w=innerWidth,h=innerHeight,density=Math.min(devicePixelRatio,Math.sqrt(2100000/Math.max(1,w*h))),width=Math.max(1,Math.floor(w*density)),height=Math.max(1,Math.floor(h*density)),unit=Math.min((w-2*Math.min(26,Math.max(8,w*.012)))/1344,h/862),left=(w-1344*unit)/2,top=(h-756*unit)/2;
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
 view={w,h,width,height,unit,left,top,skyScale:Math.max(w/1344,h/756)/unit,projection:[width/w*unit,height/h*unit,width/w*left,height/h*top],rects:[[0,0,width,height]]};return view;
}
let sourceClipCandidates=0,actualClipDraws=[],sourceClipPlan=[];
let glOps={analyticSpriteDraws:0,drawArrays:0,drawArraysInstanced:0,strokeBatchDraws:0,strokeBatchInstances:0,clipMarks:0,strokeMarks:0,strokeBlends:0,stencilClears:0,stencilFullClears:0,stencilBitClears:0,colorClears:0},actualCommands=[],wiiTexture=null,wiiTextureSize=null,boundTexture=null,fullDrawChecks=0,fullDrawErrors=[],probeContext=null,monitorTexture=null,monitorUploads=0,crtUploads=0,sharedTexture=true,frameCpu=[],monitorSourceSpan=[],crtSourceMs=[],uploadCallMs=[],monitorStart=null,forensic=false;
const record=(a,v)=>{if(a.length===512)a.shift();a.push(v);};
const closeMonitorSpan=()=>{if(monitorStart!==null){record(monitorSourceSpan,performance.now()-monitorStart);monitorStart=null;}};
if(typeof OffscreenCanvas==="function"){const get=OffscreenCanvas.prototype.getContext;OffscreenCanvas.prototype.getContext=function(...a){if(!forensic&&a[0]==="2d"&&this.width===514&&this.height===191)monitorStart=performance.now();return get.apply(this,a);};}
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
 if(gl&&probeContext!==gl){probeContext=gl;let program=null,mode=0,mask=255,clipEnabled=0,clipEdges=null,stencil=null,scissor=null;const shaders=new Map(),programs=new Map(),modes=new Set(),clipModes=new Set(),clipEdgeLocs=new Set();
 const source=gl.shaderSource.bind(gl);gl.shaderSource=(s,v)=>{shaders.set(s,v.includes("vSegments[9]")?"stroke-batch":v.includes("uSegmentCount")&&v.includes("uMode")?"stencil":v.includes("uClipEnabled")&&v.includes("uClipEdges")?"analytic-sprite":null);return source(s,v);};
 const attach=gl.attachShader.bind(gl);gl.attachShader=(p,s)=>{const k=shaders.get(s);if(k)programs.set(p,k);return attach(p,s);};
 const use=gl.useProgram.bind(gl);gl.useProgram=p=>{program=p;return use(p);};
 const uniformLoc=gl.getUniformLocation.bind(gl);gl.getUniformLocation=(p,n)=>{const u=uniformLoc(p,n);if(programs.get(p)==="stencil"&&n==="uMode"&&u)modes.add(u);if(programs.get(p)==="analytic-sprite"&&n==="uClipEnabled"&&u)clipModes.add(u);if(programs.get(p)==="analytic-sprite"&&n==="uClipEdges[0]"&&u)clipEdgeLocs.add(u);return u;};
 const uniform=gl.uniform1i.bind(gl);gl.uniform1i=(loc,v)=>{if(modes.has(loc))mode=v;if(clipModes.has(loc))clipEnabled=v;return uniform(loc,v);};
 const u4=gl.uniform4fv.bind(gl);gl.uniform4fv=(loc,v,...rest)=>{if(clipEdgeLocs.has(loc))clipEdges=Array.from(v);return u4(loc,v,...rest);};
 const sf=gl.stencilFunc.bind(gl);gl.stencilFunc=(fn,r,m)=>{stencil={fn,r,m};return sf(fn,r,m);};
 const sc=gl.scissor.bind(gl);gl.scissor=(...v)=>{scissor=v.slice();return sc(...v);};
 const sm=gl.stencilMask.bind(gl);gl.stencilMask=v=>{mask=v;return sm(v);};
 const clear=gl.clear.bind(gl);gl.clear=m=>{if(m&gl.STENCIL_BUFFER_BIT){glOps.stencilClears++;if(mask===255||mask===0xffffffff)glOps.stencilFullClears++;else glOps.stencilBitClears++;}if(m&gl.COLOR_BUFFER_BIT)glOps.colorClears++;return clear(m);};
 const draw=gl.drawArrays.bind(gl);gl.drawArrays=(...a)=>{glOps.drawArrays++;if(programs.get(program)==="stencil"){if(mode===0)glOps.clipMarks++;else if(mode===1)glOps.strokeMarks++;else if(mode===2)glOps.strokeBlends++;}return draw(...a);};
 const inst=gl.drawArraysInstanced.bind(gl);gl.drawArraysInstanced=(...a)=>{glOps.drawArraysInstanced++;if(programs.get(program)==="stroke-batch"){glOps.strokeBatchDraws++;glOps.strokeBatchInstances+=a[3];}if(programs.get(program)==="analytic-sprite"&&clipEnabled){if(a[3]!==1||mask!==0||stencil?.fn!==gl.EQUAL||!clipEdges||clipEdges.length!==16)throw Error("Actual analytic sprite state");glOps.analyticSpriteDraws++;actualClipDraws.push({edges:clipEdges.slice(),parentMask:stencil.m,parentRef:stencil.r,scissor:scissor?.slice()});}return inst(...a);};
 const bind=gl.bindTexture.bind(gl);gl.bindTexture=(target,tex)=>{if(target===gl.TEXTURE_2D)boundTexture=tex;return bind(target,tex);};
 const upload=gl.texSubImage2D.bind(gl);gl.texSubImage2D=(...args)=>{
  const im=args.at(-1),monitor=args.length===7&&im?.width===514&&im?.height===191,crt=args.length===7&&args[2]===133&&im instanceof OffscreenCanvas&&im.width<=80&&im.height<=73;
  if(monitor||crt)closeMonitorSpan();const began=performance.now(),ok=upload(...args);
  if(!monitor&&!crt&&args.length===7&&args[2]===0&&args[3]===0&&im instanceof OffscreenCanvas&&im.width<=128&&im.height<=128){wiiTexture=boundTexture;wiiTextureSize=[im.width,im.height];}
  if(monitor||crt){record(uploadCallMs,{kind:monitor?"monitor":"crt",ms:performance.now()-began});const tex=boundTexture;if(monitor){monitorTexture=tex;monitorUploads++;}else{if(monitorTexture!==tex)sharedTexture=false;crtUploads++;}}
  return ok;
 };}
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
 a.scope=findPoint(map.boxes["brass-scope"],p=>[.27,1,1.3].every(u=>spriteHit(q,[158,203],map.boxes["brass-scope"],p,u)));const city=assets.bytes("cityHit");a.city=findPoint(map.boxes["sky-city"],p=>[.27,1,1.3].every(u=>spriteHit(city,[333,165],map.boxes["sky-city"],p,u)&&!spriteHit(q,[158,203],map.boxes["brass-scope"],p,u)));Object.assign(a,projectedMugTargets(map,assets));a.journal=[590.5,292.5];for(const id of ["observatory-library","library-east"]){const [x,y,w,h]=map.boxes[id],clip={paths:[{op:"intersect",rule:"nonzero",segments:parseNativeClipPath(SHELF_HIT_PATHS[id])}]};a[id]=findPoint([x,y,w,h*.44],p=>compoundContains(clip,[673+(p[0]-x)*60/w,232+(p[1]-y)*125/h])&&!spriteHit(q,[158,203],map.boxes["brass-scope"],p,view.unit));}a.lamp=[528+(72-32)*66/85,163+(164-112)*70/94];a.blossom=[21,321];return a;
}
function evidence(){return {analyticSingleSpriteClips,sourceClipCandidates,actualClipDraws,sourceClipPlan,batchedNativeStrokes,glOps:{...glOps},actualCommands,fullDrawChecks,fullDrawErrors,diagnosticRng:0.375,typedOrder:actualCommands.map((c,i)=>c.kind==="projected-authored-gesture"?{index:i,kind:c.gesture,part:c.part,painterBand:c.painterBand??null,previous:actualCommands[i-1]?.key??null,revision:c.revision}:null).filter(Boolean),boundedMark,monitorUploads,crtUploads,sharedTexture,monitorSourceSpanMs:monitorSourceSpan.slice(),crtSourceMs:crtSourceMs.slice(),uploadCallMs:uploadCallMs.slice(),frameCpuMs:frameCpu.slice(),hidden:document.hidden,cursor:getComputedStyle(canvas).cursor,realmMouse:document.documentElement.classList.contains('realm-mouse'),dailyOpen:document.documentElement.hasAttribute('data-daily-dive-open'),ready,scope:scopeText.textContent,witness,runtime:runtime?.snapshot(),backend:backend?.snapshot(),view,targets,rooms:shots,performanceMeasured:false,fullWorld:false,releaseGatePass:false,oracleEnabled:false,strictVisualQualified:false,denseAtlas,streamRequested:stream,projectedSourceLimits:PROJECTED_TARGET_LIMITS,softwareCpuBudgetBypass:false};}
const preflightLifetime=new AbortController();
window.addEventListener("pagehide",()=>{preflightLifetime.abort();entryBoot?.dispose();disposeProfileExport?.();},{once:true});

async function prepareReference(map,manifest){
 const rows=new Map(manifest.files.map(r=>[r.destination,r.sha256]));
 const motionPath="assets/layered/blossom-motion.json",branchPath="assets/layered/blossom-branches.png";
 const motion=JSON.parse(new TextDecoder().decode(await verified(by(motionPath),rows.get(motionPath)))),bytes=await verified(by(branchPath),rows.get(branchPath));
 const url=URL.createObjectURL(new Blob([bytes],{type:"image/png"})),im=new Image();try{im.src=url;await im.decode();}finally{URL.revokeObjectURL(url);}
 if(im.naturalWidth!==499||im.naturalHeight!==339)throw Error("Reference branch dimensions");
 return {map,motion,im};
}
// Diagnostic original dynamic overlays painted in source order ONLY, no
// backdrop or other actors. Same source revision; NOT contextual parity.
function originalAmbientOverlay(){
 const d=referenceData,f=shots["original-ambient"],t=f.state.time,{map,motion,im}=d,box=map.boxes["blossom-sway"],[x,y,w,h]=box;
 const c=document.createElement("canvas");c.width=view.width;c.height=view.height;const g=c.getContext("2d");const [sx,sy,ox,oy]=view.projection;g.setTransform(sx,0,0,sy,ox,oy);
 g.save();g.translate(x,y);g.scale(w/260,h/241);g.beginPath();g.rect(0,0,260,241);g.clip();
 for(let i=0;i<20;i++){const p=petalPose(i,t,t-f.state.tree.burst);if(!p.visible)break;g.globalAlpha=p.alpha;g.fillStyle="#ffd4ec";g.beginPath();g.ellipse(p.x,p.y,3,1.5,p.angle,0,Math.PI*2);g.fill();}
 g.globalAlpha=1;drawTrimmed(g,im,map.blossomCompact.entries[0],[0,0,260,241],[0,0,260,241]);
 const step=(map.step+Math.floor(t*15))%108;
 motion.forEach(([px,py,angles],i)=>{const [l,v,b,d0]=branchBounds[i];g.save();g.translate(px,py);g.rotate(angles[step]);drawTrimmed(g,im,map.blossomCompact.entries[i+1],[((i+1)%4)*260+l,Math.floor((i+1)/4)*241+v,b,d0],[l-px,v-py,b,d0]);g.restore();});g.restore();
 const [l,v,b,d0]=map.boxes["reading-lamp"];g.save();g.beginPath();g.rect(l,v,b,d0);g.clip();g.translate(l,v);g.scale(b/85,d0/94);g.translate(-32,-112);
 paintRadialHalo(g,72,164,39,"#ffab35",.29+.016*Math.sin(t*.93)+.3*Math.exp(-(t-f.state.lit)));paintRadialHalo(g,73,174,16,"#ffcf57",.17);g.restore();
 g.save();g.translate(152,393);g.lineWidth=.45;
 for(let i=0;i<5;i++){const p=pondPetalPose(i,t);if(p.wet>0){g.globalAlpha=.54*Math.sin(Math.PI*p.wet)*(1-.22*p.wet);g.beginPath();g.ellipse(p.x,p.y,p.radius,p.radius*.37,0,0,Math.PI*2);g.strokeStyle="#fff0ff";g.stroke();}
 g.globalAlpha=p.opacity*(1-.35*p.wet);g.beginPath();g.ellipse(p.petalX,p.petalY,2.6,1.1,p.angle,0,Math.PI*2);g.fillStyle="#ffb9d8";g.strokeStyle="#cf5795";g.fill();g.stroke();}g.restore();
 return {png:c.toDataURL("image/png"),revision:f.clock.revision,time:t,scope:"transparent original tree/lamp/pond-petal overlay only; no contextual original parity"};
}
// Explicit fixture-only independent source and opaque prefix comparison.
// Runs after the ordinary native submission; excludes diagnostic reads from timing.
let monitorRef=null;
function checkOriginalOffscreen(){if(typeof OffscreenCanvas!=="function")throw Error("Original production oracle needs OffscreenCanvas");}
async function monitorReference(){
 forensic=true;try{
 if(document.hidden||!monitorTexture||!shots["desk-monitor"])throw Error("Monitor reference unavailable");
 const g0=shots["desk-monitor"].slots["effect:desk-monitors"].commands[0];if(!g0)throw Error("Monitor inactive");
 const pose=g0.rasterPose,revision=g0.revision;
 if(!monitorRef){
  const manifest=JSON.parse(new TextDecoder().decode(await verified(manifestURL,MANIFEST))),rows=new Map(manifest.files.map(r=>[r.destination,r]));
  const paths={deskMonitors:"test/desk-monitors.webp",sky:"assets/layered/sky.webp","base-0":"test/base-0.webp","base-consolidated-0":"test/base-consolidated-0.webp"},images={};
  for(const [k,p] of Object.entries(paths)){const bytes=await verified(by(p),rows.get(p).sha256),url=URL.createObjectURL(new Blob([bytes],{type:"image/webp"}));try{const im=new Image();im.src=url;await im.decode();images[k]=im;}finally{URL.revokeObjectURL(url);}}
  checkOriginalOffscreen();let surface=null;const source=createMonitorMotion(images.deskMonitors,{makeCanvas(w,h){surface=new OffscreenCanvas(w,h);return surface;}});
  monitorRef={images,source,get surface(){return surface;},map:JSON.parse(new TextDecoder().decode(await verified(by("test/world.json"),MAP)))};
 }
 const ref=monitorRef;ref.source.activate(pose.activation);ref.source.update(pose.t,false);
 const W=514,H=191,straight=ref.surface.getContext("2d").getImageData(0,0,W,H).data;
 const gl=ctxGL,a=new Uint8Array(W*H*4),top=new Uint8Array(a.length),fbo=gl.createFramebuffer();
 try{gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,monitorTexture,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Monitor target forensic FBO");gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,a);if(gl.getError()!==gl.NO_ERROR)throw Error("Monitor forensic GL read");}
 finally{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fbo);}
 for(let y=0;y<H;y++)top.set(a.subarray((H-1-y)*W*4,(H-y)*W*4),y*W*4);
 let peak=0,alphaPeak=0,over5=0,changed=0,opaqueOver5=0,opaqueCount=0,first=null;
 for(let i=0;i<top.length;i+=4){const x=i/4%W,y=Math.floor(i/4/W);if(!monitorRegions.some(([l,t,w,h])=>x>=l&&x<l+w&&y>=t&&y<t+h))continue;let d=Math.abs(straight[i+3]-top[i+3]);alphaPeak=Math.max(alphaPeak,d);for(let k=0;k<3;k++)d=Math.max(d,Math.abs(Math.round(straight[i+k]*straight[i+3]/255)-top[i+k]));peak=Math.max(peak,d);changed+=d>0;over5+=d>5;if(d>5&&first===null)first=[i/4%W,Math.floor(i/4/W)];if(straight[i+3]===255){opaqueCount++;opaqueOver5+=d>5;}}
 const refC=document.createElement("canvas");refC.width=W;refC.height=H;refC.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(straight),W,H),0,0);
 const rawC=document.createElement("canvas");rawC.width=W;rawC.height=H;const rawG=rawC.getContext("2d"),rgba=new Uint8ClampedArray(top);for(let i=0;i<rgba.length;i+=4)for(let k=0;k<3;k++)rgba[i+k]=rgba[i+3]?Math.min(255,Math.round(rgba[i+k]*255/rgba[i+3])):0;rawG.putImageData(new ImageData(rgba,W,H),0,0);
 const [sx,sy,ox,oy]=view.projection,[x,y,w,h]=monitorBox,left=Math.floor(x*sx+ox)-2,topY=Math.floor(y*sy+oy)-2,right=Math.ceil((x+w)*sx+ox)+2,bottom=Math.ceil((y+h)*sy+oy)+2,crop=[left,topY,right,bottom];
 const context=document.createElement("canvas"),opaque=document.createElement("canvas");for(const c of [context,opaque]){c.width=right-left;c.height=bottom-topY;}
 const cg=context.getContext("2d",{alpha:false}),og=opaque.getContext("2d");cg.fillStyle="#101829";cg.fillRect(0,0,context.width,context.height);
 for(const g of [cg,og]){g.setTransform(sx,0,0,sy,ox-left,oy-topY);g.imageSmoothingEnabled=true;g.imageSmoothingQuality="low";}
 const z=view.skyScale;cg.drawImage(ref.images.sky,672-672*z,378-378*z,1344*z,756*z);
 for(const id of ["base-0","base-consolidated-0"]){const [,l,t,r,b]=ref.map.layers.find(a=>a[0]===id);cg.drawImage(ref.images[id],l/1.5-28,t/1.5-53,(r-l)/1.5,(b-t)/1.5);}
 ref.source.paint(cg);ref.source.paint(og);
 return {revision,pose,raw:{peak,alphaPeak,over5,changed,opaqueOver5,opaqueCount,first,count:monitorRegions.reduce((n,r)=>n+r[2]*r[3],0)},reference:refC.toDataURL("image/png"),gpuTarget:rawC.toDataURL("image/png"),originalOpaquePrefix:context.toDataURL("image/png"),originalProjectedOverlay:opaque.toDataURL("image/png"),crop,crt:crtReference(top),scope:"faithful default OffscreenCanvas plus original HTMLImage source at same phase; only three consumed monitor crop pixels compared (mixed CRT reserve deliberately excluded); original opaque three-plate prefix and overlay are not full-scene later painters"};
 }finally{forensic=false;}
}
function crtReference(top){
 const room=shots["lounge-media"],m=room.state,t=m.sourceTime,reduced=room.clock.reduced,wii=shots["player-room"].state.wii,p=planPersistentCRT(view.projection),[x,y,w,h]=p.rect,[ax,ay]=p.atlas;
 if(m.wiiHeld!==false||!["on","off"].includes(m.power))throw Error("Missing original TV source phase");
 const c=new OffscreenCanvas(w,h),g=c.getContext("2d",{alpha:true,colorSpace:"srgb"}),helpers=worldPaintHelpers(g),stage={dataset:{loungeTv:m.power,loungeWii:wii?.playing?"playing":"idle"},wiiBootAt:wii?.bootAt==null?null:wii.bootAt*1000,wiiStartedAt:wii?wii.readyAt*1000:null};let paint=null;
 registerLoungeMedia({registerSprite(id,label,box,fn){if(id==="mountain-screen")paint=fn;},registerAddition(){},getContext:()=>g,stage,motion:{checked:true},reduce:{matches:reduced},clockNow:()=>t*1000,shotRandom:()=>0.375,contact(){},groundStain(){},halo:(...a)=>paintRadialHalo(g,...a),...Object.fromEntries(["oval","path","ramp"].map(k=>[k,(...a)=>helpers[k](...a)]))});
 if(!paint)throw Error("Literal original CRT callback unavailable");
 g.reset();g.setTransform(p.local[0],0,0,p.local[1],p.local[2],p.local[3]);g.save();g.translate(239,386);g.lineJoin=g.lineCap="round";paint(reduced?0:t);g.restore();
 const straight=g.getImageData(0,0,w,h).data,actual=new Uint8Array(w*h*4);for(let row=0;row<h;row++)actual.set(top.subarray(((ay+row)*514+ax)*4,((ay+row)*514+ax+w)*4),row*w*4);
 let peak=0,alphaPeak=0,over5=0,changed=0,opaqueOver5=0,opaqueCount=0;
 for(let i=0;i<actual.length;i+=4){let d=Math.abs(straight[i+3]-actual[i+3]);alphaPeak=Math.max(alphaPeak,d);for(let k=0;k<3;k++)d=Math.max(d,Math.abs(Math.round(straight[i+k]*straight[i+3]/255)-actual[i+k]));peak=Math.max(peak,d);changed+=d>0;over5+=d>5;if(straight[i+3]===255){opaqueCount++;opaqueOver5+=d>5;}}
 const enc=(bytes,premultiplied=false)=>{const q=document.createElement("canvas");q.width=w;q.height=h;const a=new Uint8ClampedArray(bytes);if(premultiplied)for(let i=0;i<a.length;i+=4)for(let k=0;k<3;k++)a[i+k]=a[i+3]?Math.min(255,Math.round(a[i+k]*255/a[i+3])):0;q.getContext("2d").putImageData(new ImageData(a,w,h),0,0);return q.toDataURL("image/png");};
 return {serial:m.serial,power:m.power,time:t,wii,diagnosticRng:0.375,crop:[x,y,x+w,y+h],atlas:p.atlas,raw:{peak,alphaPeak,over5,changed,opaqueOver5,opaqueCount,count:w*h},reference:enc(straight),gpuTarget:enc(actual,true),scope:"exact projected source literal original production callback, OffscreenCanvas matching actual context, no opaque background or later painter claim"};
}

function wiiReference(){
 const f=shots["player-room"].state,c=actualCommands.find(x=>x.kind==="projected-authored-gesture"&&x.gesture==="wii");
 if(!c)return null;
 const pose=f.petPose,band=pose.seated?"beanbag":f.band,idx=actualCommands.indexOf(c);
 if(c.painterBand!==band||actualCommands[idx-1]?.key!=="playerCompact"||c.revision!==f.revision||!wiiTexture||!pose.wii)throw Error("Original same-band prop identity");
 const plan=planProjectedTarget(originalWiiPropsBounds(c.state),view.projection,{maxWorldWidth:40,maxWorldHeight:40,apron:2}),
 [x,y,w,h]=plan.rect;
 if(wiiTextureSize[0]!==w||wiiTextureSize[1]!==h)throw Error("Typed physical target extent");
 const src=new OffscreenCanvas(w,h),g=src.getContext("2d",{alpha:true,colorSpace:"srgb"});
 g.reset();g.setTransform(plan.local[0],0,0,plan.local[1],plan.local[2],plan.local[3]);g.save();g.translate(...pose.point);g.scale(...pose.scale);g.translate(-pose.point[0],-pose.point[1]);paintWiiProps(g,pose,f.t,f.reduced);g.restore();
 const a=g.getImageData(0,0,w,h).data,gl=ctxGL,raw=new Uint8Array(w*h*4),fbo=gl.createFramebuffer();
 // Typed target uses unflipped upload + integer top-origin texelFetch, so
 // framebuffer row zero is the literal source row zero.
 try{gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,wiiTexture,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Wii forensic FBO");gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,raw);if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error("Wii forensic GL read");}finally{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fbo);}
 let peak=0,alphaPeak=0,over5=0,changed=0,opaqueCount=0;
 for(let i=0;i<raw.length;i+=4){let d=Math.abs(a[i+3]-raw[i+3]);alphaPeak=Math.max(alphaPeak,d);for(let k=0;k<3;k++)d=Math.max(d,Math.abs(Math.round(a[i+k]*a[i+3]/255)-raw[i+k]));peak=Math.max(peak,d);over5+=d>5;changed+=d>0;opaqueCount+=a[i+3]===255;}
 const enc=(v,premul=false)=>{const q=document.createElement("canvas");q.width=w;q.height=h;const bytes=new Uint8ClampedArray(v);if(premul)for(let i=0;i<bytes.length;i+=4)for(let k=0;k<3;k++)bytes[i+k]=bytes[i+3]?Math.min(255,Math.round(bytes[i+k]*255/bytes[i+3])):0;q.getContext("2d").putImageData(new ImageData(bytes,w,h),0,0);return q.toDataURL("image/png");};
 return {revision:f.revision,time:f.t,phase:pose.wii.phase,band,index:idx,previous:actualCommands[idx-1]?.key,following:actualCommands.slice(idx+1,idx+5).map(c=>({key:c.key??null,kind:c.kind})),crop:[x,y,x+w,y+h],raw:{peak,alphaPeak,over5,changed,opaqueCount,count:w*h},reference:enc(a),gpuTarget:enc(raw,true),scope:"literal original prop callback in exact projected local OffscreenCanvas; final world opaque samples may include later painters, never full-context parity"};
}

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
   const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>identity(),hidden,onLost,deferTextureUploads,persistentScreenSource,typedGestureProvider,maxCommands:assembly.maxCommands,maxPixels:20_000_000,denseImmutableAtlas:denseAtlas,denseImmutableBlossom:true,denseImmutableMonitor:true,monitorRaster:true,retainTexture,nativeTargets:{"desk-monitors-target":{width:514,height:191,raster:true,stencil:false}},boundedLibraryStencilMarks:boundedMark,batchedNativeStrokes,analyticSingleSpriteClips,shapeFactory:createLibraryShapeGpuProgram,maxMeshVertices:2048,enableStencilScopes:true,enableNativeSpriteShadows:true,depthData:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes"))});backend=gpu;
   if(gpu.ok&&gpu.snapshot().pages!==2){gpu.dispose();throw Error("Expanded scope requires exactly two atlas pages");}
   if(!gpu.ok)return gpu;
   if(!assembly.capabilities.every(c=>gpu.capabilities.includes(c))){gpu.dispose();throw Error("Missing actual native pond backend capability");}
   return {...gpu,draw(commands,projection,rects){const plan=[];let depth=0;for(let i=0;i<commands.length;i++){const c=commands[i];if(c.kind==="clip-push"){const m=singleSpriteClip(commands,i,depth);if(m)plan.push({edges:Array.from(m.edges),parentMask:(1<<depth)-1,parentRef:(1<<depth)-1,scissor:[0,0,canvas.width,canvas.height]});depth++;}else if(c.kind==="clip-pop")depth--;else if(c.kind==="avatar-depth"&&depth!==0)throw Error("Unexpected clip across avatar boundary");}if(depth!==0)throw Error("Source clip imbalance");
    actualClipDraws=[];const began=performance.now(),ok=gpu.draw(commands,projection,rects);if(ok){const elapsed=performance.now()-began;actualCommands=commands;sourceClipPlan=plan;sourceClipCandidates+=plan.length;
    if(JSON.stringify(actualClipDraws)!==JSON.stringify(analyticSingleSpriteClips?plan:[]))throw Error("Actual GL leaf clip plan/order/mask mismatch");
    if(analyticSingleSpriteClips&&gpu.snapshot().analyticSingleSpriteClip?.enabled!==true)throw Error("Analytic clip compile fallback/HOLD");
const err=ctxGL.getError(),lost=ctxGL.isContextLost();fullDrawChecks++;if(err!==ctxGL.NO_ERROR||lost){fullDrawErrors.push({err,lost});throw Error("Full draw GL guard");}if(frameCpu.length===512)frameCpu.shift();frameCpu.push(elapsed);}if(ok&&diagnostic&&captureNext){raw=rawPNG();if(ctxGL.getError()!==ctxGL.NO_ERROR||ctxGL.isContextLost())throw Error("Raw capture GL guard");captureNext=false;if(captureResolve){const resolve=captureResolve;captureResolve=null;queueMicrotask(()=>resolve({raw,evidence:evidence()}));}}return ok;}};
  },
  readView:size,projectPointer:(e,v)=>({point:[(e.clientX-v.left)/v.unit,(e.clientY-v.top)/v.unit],unit:v.unit}),
  reduced:()=>matchMedia("(prefers-reduced-motion: reduce)").matches,
  uiFactory:opts=>createNativeUiRuntimePort({...opts,resolveAsset:n=>new URL("assets/"+n,stageRoot).href}),debugTrace:diagnostic||lifecycle,debugInputQueue:true,profile:profileEnabled,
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
 await start;ready=true;status.textContent="Scoped original ambient diagnostic — 53 slots selected, 7 explicitly held; strict original visual and hardware qualification not established."; if(profileEnabled){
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
 if(diagnostic)window.__MULTI=Object.freeze({tick,evidence,monitorReference,wiiReference,capture(){if(document.hidden||captureNext)throw Error("Cannot capture hidden or busy frame");captureNext=true;runtime.invalidateView();if(manual){for(let i=0;i<3&&captureNext;i++)tick();if(captureNext||!raw)throw Error("No native frame captured");return {raw,evidence:evidence()};}return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{captureNext=false;captureResolve=null;reject(Error("No native UI frame captured"));},5000);captureResolve=x=>{clearTimeout(timer);resolve(x);};});}});
 window.__MULTI_READY=true;
}
main().catch(e=>{entryBoot?.dispose();status.textContent=String(e);window.__MULTI_ERROR=String(e);console.error(e);});
