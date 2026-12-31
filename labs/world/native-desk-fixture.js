// Loopback-only actual original c75 desk/rider Canvas vs packed GPU sprites.
// Includes original ordinary player wheel/shadow + native depth group before
// and after the desk pose. No full-world or physical performance claim.
import {createNativeAssetRegistry,parseFrozenManifest} from "./native-asset-registry.js";
import {createOrderedGpuBackend} from "./gpu-packed-backend.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {createNativeDeskController,deskAvatarEmission,DESK_EFFECT_SLOT,DESK_OCCLUDED_SLOT} from "./native-desk-provider.js";
import {createDeskMotion} from "./desk-motion.js";
import {deskFrame,deskCompactDraw} from "./desk-atlas.js";
import {drawHeading,createPlayerHeading} from "./player-atlas.js";
import {createWorldDrive,createFloorClip,paintDriveShadow,paintDriveAvatar} from "./player-drive.js";
import {prepareDepthOcclusion,activeDepth,createDepthPainter} from "./depth-occlusion.js";
import {createSceneGeometry} from "../../src/engine/scene/placement-data.js";
import {frontGap} from "../../src/engine/core/scene-space.js";
import {spriteTokens,createSpriteRecorder,rectQuad} from "./gpu-command-stream.js";
import {spriteHit} from "./sprite-hit.js";
import {monitorHit} from "./monitor-motion.js";
const q=new URLSearchParams(location.search),loopback=["127.0.0.1","localhost","[::1]"].includes(location.hostname);
const check=(ok,msg)=>{if(!ok)throw Error(msg);},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const stageRoot=new URL("../",location.href),manifestURL=new URL("native-assets/full-world-manifest.json",stageRoot);
const keys=["worldMap","depthBytes","deskHit","sky","base-0","base-consolidated-0","table-consolidated-2","deskCompact","playerCompact"];
const paths={sky:"assets/layered/sky.webp","base-0":"test/base-0.webp","base-consolidated-0":"test/base-consolidated-0.webp","table-consolidated-2":"test/table-consolidated-2.webp",deskCompact:"test/desk-compact.png",playerCompact:"test/player-compact.webp"};
const caps=["sprite","shape","avatar-depth"],stageBox=[890,353,230,167],unit=1,views=[{id:"unit",s:1,fx:0,fy:0},{id:"fractional",s:2.5,fx:.37,fy:.61}];
const software=/swiftshader|llvmpipe|softpipe|basic render driver|software rasterizer|warp|software adapter/i,hardware=/intel|amd|radeon|nvidia|apple|adreno|mali|powervr|qualcomm|iris|geforce|arc|tegra/i;
const canvas=document.querySelector("#gpu"),original=document.querySelector("#reference"),note=s=>document.querySelector("#status").textContent=s;
let gl,backend,registry,contextMeta,renderer,physicalCandidate=false,transparent=false,readbacks=0,view,map,plan,mask,depth,refDepth,refFloor;
let chair,refChair,drive,refDrive,heading,refHeading,tokens,nativeSprites,refSprites,refImages={},state=null,player=[920,420],refPlayer=[920,420],time=0,reduced=false,lastTravelAt=-100,refLastTravelAt=-100,lastFrameAt=0,armed=null,lastClick=null,activationSerial=0,monitorSerial=0,realMoves=0;
let baselines=new Map(),statsAtBoot,lastWorst=-1,failedEvidenceKinds=new Set();
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
async function image(path,row){
 const r=await fetch(new URL(path,stageRoot),{redirect:"error",cache:"force-cache"});check(r.ok,"Original image HTTP "+path);const b=await r.arrayBuffer();
 check(b.byteLength===row.bytes&&await sha(b)===row.sha256,"Original image hash "+path);const u=URL.createObjectURL(new Blob([b],{type:path.endsWith(".png")?"image/png":"image/webp"}));
 try{const im=new Image();im.src=u;await im.decode();check(same([im.naturalWidth,im.naturalHeight],row.dimensions),"Original image size "+path);return im;}finally{URL.revokeObjectURL(u);}
}
function preflight(c,hidden){
 if(hidden())return {ok:false,reason:"hidden"};const diagnostic=loopback&&q.get("correctnessOnly")==="1";
 const g=c.getContext("webgl2",{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true,failIfMajorPerformanceCaveat:!diagnostic});
 if(!g)return {ok:false,reason:"context-unavailable"};const ext=g.getExtension("WEBGL_debug_renderer_info");renderer=ext?String(g.getParameter(ext.UNMASKED_RENDERER_WEBGL)):"";physicalCandidate=!!renderer&&!software.test(renderer)&&hardware.test(renderer);
 contextMeta={renderer,physicalCandidate,diagnostic,attributes:g.getContextAttributes()};
 if(!physicalCandidate&&!(diagnostic&&software.test(renderer))){g.getExtension("WEBGL_lose_context")?.loseContext();return {ok:false,reason:"unidentified-or-software",renderer};}
 gl=g;const clear=g.clearColor.bind(g);
 // Test-only transparent main-buffer oracle. Preserve original native depth
 // scratch/FBO clears; normal opaque draw is unchanged.
 g.clearColor=(r,b,c,a)=>transparent&&g.getParameter(g.FRAMEBUFFER_BINDING)===null?clear(0,0,0,0):clear(r,b,c,a);
 return {ok:true,gl:g,renderer};
}
function configure(v){
 const [x,y,w,h]=stageBox,W=Math.round(w*v.s),H=Math.round(h*v.s);
 for(const c of [canvas,original]){if(c.width!==W)c.width=W;if(c.height!==H)c.height=H;c.style.width=w+"px";c.style.height=h+"px";}
 view={...v,width:W,height:H,projection:[v.s,v.s,-x*v.s+v.fx,-y*v.s+v.fy],rects:[[0,0,W,H]]};return view;
}
function box(id){if(id==="sky")return [0,0,1344,756];const [,l,t,r,b]=map.layers.find(s=>s[0]===id);return [l/1.5-28,t/1.5-53,(r-l)/1.5,(b-t)/1.5];}
function plate(id){const im=refImages[id];return {key:id,source:[0,0,im.naturalWidth,im.naturalHeight],quad:rectQuad(box(id)),alpha:1,parentLocal:null};}
const staticIds=["sky","base-0","base-consolidated-0","table-consolidated-2"];
function recordedDrive(f){
 const g=createSpriteRecorder(tokens);if(!f.player)return [];
 if(f.drive?.shadow)paintDriveShadow(g,f.drive.shadow,{polygons:drive.surfaces.map(([,p])=>p)});
 const sprite=createSpriteRecorder(tokens);paintDriveAvatar(sprite,nativeSprites,f.player,f.heading,f.t,!f.reduced,f.drive);
 const avatar=sprite.finish();
 if(f.activeDepth)g.appendAvatarGroup({kind:"avatar-depth",point:[...f.player],unit,multi:f.drive?.extension>.001,flags:{skipDesk:f.skipDesk,skipBag:false},commands:avatar});
 else return [...g.finish(),...avatar];
 return g.finish();
}
function nativeCommands(f,raw=false,baseline=false){
 const out=[];
 for(const slot of plan){
  if(slot.kind==="plate"||slot.id==="sky"){if(!raw&&staticIds.includes(slot.id))out.push(plate(slot.id));continue;}
  if(baseline)continue;
  if(slot.key===DESK_EFFECT_SLOT||slot.key===DESK_OCCLUDED_SLOT)out.push(...f.chair.slots[slot.key].commands);
  else if(slot.kind==="hook"&&slot.id==="avatar"){
   const r=deskAvatarEmission(f.chair,slot.band);if(r)out.push(...r.commands);else if(f.band===slot.band)out.push(...recordedDrive(f));
  }
 }
 return out;
}
function referencePaint(f,v,raw=false,baseline=false){
 const ctx=original.getContext("2d",{alpha:true,willReadFrequently:true});ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,v.width,v.height);if(!raw){ctx.fillStyle="#101829";ctx.fillRect(0,0,v.width,v.height);}
 const [sx,sy,ox,oy]=v.projection;ctx.setTransform(sx,0,0,sy,ox,oy);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="low";
 function paintDesk(side){const d=deskCompactDraw(map.deskCompact.entries[side][deskFrame(f.reference.angle)],map.boxes["desk-chair-model"]);ctx.drawImage(refImages.deskCompact,...d.source,...d.dest);}
 function drawRider(){const p=f.reference.pose,[x,y]=p.point;ctx.save();ctx.translate(x,y);ctx.scale(...p.scale);ctx.translate(-x,-y);drawHeading(ctx,p.seated?refSprites.seated:refSprites.headings,p.point,p.heading,f.t,!f.reduced);ctx.restore();}
 function ordinary(){
  if(!f.refPlayer)return;if(f.refDrive?.shadow)paintDriveShadow(ctx,f.refDrive.shadow,refFloor);
  const paint=g=>paintDriveAvatar(g,refSprites,f.refPlayer,f.refHeading,f.t,!f.reduced,f.refDrive);
  const projection={scaleX:sx,scaleY:sy,offsetX:ox,offsetY:oy,unit,skipDesk:f.refSkipDesk,skipBag:false};
  if(!refDepth.draw(ctx,f.refPlayer,projection,paint,f.refDrive?.extension>.001))paint(ctx);
 }
 // Independent original c75 source order. Source band from exact shared
 // behind() geometry, special foreground after global avatar/front.
 for(const slot of plan){
  if(slot.kind==="plate"||slot.id==="sky"){if(!raw&&staticIds.includes(slot.id))ctx.drawImage(refImages[slot.id],...box(slot.id));continue;}
  if(baseline)continue;
  if(slot.key===DESK_EFFECT_SLOT){paintDesk("rear");if(!f.reference.pose?.occlude)paintDesk("front");}
  else if(slot.kind==="hook"&&slot.id==="avatar"&&slot.band===f.refBand){if(f.reference.pose){if(!f.reference.pose.occlude)drawRider();}else ordinary();}
  else if(slot.key===DESK_OCCLUDED_SLOT&&f.reference.pose?.occlude){drawRider();paintDesk("front");}
 }
 return new Uint8Array(ctx.getImageData(0,0,v.width,v.height).data);
}
function pixels(v){const b=new Uint8Array(v.width*v.height*4);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.readPixels(0,0,v.width,v.height,gl.RGBA,gl.UNSIGNED_BYTE,b);check(gl.getError()===gl.NO_ERROR,"Diagnostic framebuffer read error");readbacks++;const f=new Uint8Array(b.length),stride=v.width*4;for(let y=0;y<v.height;y++)f.set(b.subarray((v.height-1-y)*stride,(v.height-y)*stride),y*stride);return f;}
function premul(b){const out=new Uint8Array(b);for(let i=0;i<out.length;i+=4)for(let j=0;j<3;j++)out[i+j]=Math.round(out[i+j]*out[i+3]/255);return out;}
function diff(a,b,w,h,include=null){check(a.length===b.length&&a.length===w*h*4,"Pixel extent mismatch");let peak=0,rgbPeak=0,alphaPeak=0,changed=0,over5=0,sum=0,count=0,first=null;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(include&&!include(x,y))continue;const i=(y*w+x)*4;let p=0;for(let k=0;k<4;k++){const d=Math.abs(a[i+k]-b[i+k]);p=Math.max(p,d);if(k<3)rgbPeak=Math.max(rgbPeak,d);else alphaPeak=Math.max(alphaPeak,d);}peak=Math.max(peak,p);count++;sum+=p;if(p)changed++;if(p>5){over5++;first??=[x,y];}}
 return {peak,rgbPeak,alphaPeak,changed,over5,mean:count?sum/count:0,count,first};
}
function bounds(commands,v){
 const out=[],[sx,sy,ox,oy]=v.projection;
 for(const c of commands.flatMap(c=>c.kind==="avatar-depth"?c.commands:[c])){
  const xs=c.quad.filter((_,i)=>i%2===0).map(x=>x*sx+ox),ys=c.quad.filter((_,i)=>i%2===1).map(y=>y*sy+oy);
  const b=[Math.floor(Math.min(...xs))-2,Math.floor(Math.min(...ys))-2,Math.ceil(Math.max(...xs))+2,Math.ceil(Math.max(...ys))+2];
  check(b[0]>=0&&b[1]>=0&&b[2]<=v.width&&b[3]<=v.height,"Actor draw leaves audited desk ROI "+JSON.stringify(b));out.push(b);
 }return out;
}
function png(raw,w,h,pm=false){const c=document.createElement("canvas");c.width=w;c.height=h;const ctx=c.getContext("2d"),v=new Uint8ClampedArray(raw);if(pm)for(let i=0;i<v.length;i+=4)for(let k=0;k<3;k++)v[i+k]=v[i+3]?Math.min(255,Math.round(v[i+k]*255/v[i+3])):0;ctx.putImageData(new ImageData(v,w,h),0,0);return c.toDataURL("image/png");}
function b64(a){let s="";for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384));return btoa(s);}
function compareState(a,b,path="state"){if(typeof a==="number"&&typeof b==="number"){check(Math.abs(a-b)<=1e-10,"Source state mismatch "+path);return;}
 if(a&&b&&typeof a==="object"&&typeof b==="object"){check(same(Object.keys(a),Object.keys(b)),"Source keys "+path);for(const k of Object.keys(a))compareState(a[k],b[k],path+"."+k);return;}check(a===b,"Source state mismatch "+path);}
const geometry=createSceneGeometry(false);
function bandFor([x,y]){
 // Original world.js behind() with source geometry constructed once.
 for(const [id,box,band] of [["blossom-tree",map.boxes["blossom-sway"],"tree"],["sofa",map.boxes.sofa,"sofa"],["coffee-table",map.boxes["coffee-table"],"table"]]){
  const [l,t,w,h]=box;if(x<l-18||x>l+w+18||y<t||y>t+h+30)continue;if(frontGap(box,geometry.depthGroups.find(g=>g.ids[0]===id).front,x,y)>0)return band;}
 for(const {id,paths} of geometry.railPaths){if(!id.startsWith("stair-rail"))continue;for(const path of paths)for(let i=1;i<path.length;i++){const [a,b]=path[i-1],[c,d]=path[i],u=Math.max(0,Math.min(1,(x-a)/(c-a||1))),gap=b+(d-b)*u-y;if(Math.abs(a+(c-a)*u-x)<17&&gap>0&&gap<60)return "rails";}}
 return "front";
}
function world(e){const b=canvas.getBoundingClientRect(),[sx,sy,ox,oy]=view.projection;return [((e.clientX-b.left)*canvas.width/b.width-ox)/sx,((e.clientY-b.top)*canvas.height/b.height-oy)/sy];}
function move(p){const steered=Math.hypot(p[0]-player[0],p[1]-player[1])>0;
 heading.steer(p[0]-player[0],p[1]-player[1]);refHeading.steer(p[0]-refPlayer[0],p[1]-refPlayer[1]);if(steered){lastTravelAt=time;refLastTravelAt=time;}player=[...p];refPlayer=[...p];chair.move(p,time,reduced);refChair.move(p,time,reduced);}
function sourceOwner(p){const a=chair.hit(p,unit),b=spriteHit(mask,[159,161],map.boxes["desk-chair-model"],p,unit);check(a===b,"Native source desk mask mismatch");return a?"desk":monitorHit(...p)?"monitor":null;}
canvas.addEventListener("pointermove",e=>{if(e.isTrusted&&e.isPrimary){realMoves++;move(world(e));}});
canvas.addEventListener("pointerdown",e=>{if(!e.isTrusted||!e.isPrimary||e.button!==0){armed=null;return;}const before=chair.frame?.pose??null,refBefore=state?.reference.pose??null,pBefore=[...player],rBefore=[...refPlayer],p=world(e);move(p);const owner=sourceOwner(p);armed={id:e.pointerId,owner,before,refBefore,pBefore,rBefore,up:false};});
canvas.addEventListener("pointerup",e=>{if(armed&&e.isTrusted&&e.isPrimary&&e.button===0&&e.pointerId===armed.id&&sourceOwner(world(e))===armed.owner)armed.up=true;else armed=null;});
canvas.addEventListener("pointercancel",()=>armed=null);
canvas.addEventListener("click",e=>{const arm=armed;armed=null;const p=world(e),owner=sourceOwner(p),valid=!!(arm?.up&&owner&&owner===arm.owner&&e.isTrusted&&e.button===0&&(!Number.isInteger(e.pointerId)||e.pointerId===arm.id));
 let accepted=false,travel=null;if(valid&&owner==="desk"){
  compareState(heading.travel,refHeading.travel);travel=time-lastTravelAt<.14?[...heading.travel]:[0,0];
  accepted=chair.start({previous:{deskPose:arm.before,player:arm.pBefore},anchor:p,heading:heading.angle,travel:heading.travel,lastTravelAt,t:time,reduced});
  const original=refChair.start(arm.refBefore?.point??arm.rBefore,refHeading.angle,time,time-refLastTravelAt<.14?refHeading.travel:[0,0],reduced,p);check(accepted===original,"Desk source start acceptance mismatch");if(accepted)activationSerial++;
 }else if(valid&&owner==="monitor"&&!reduced){monitorSerial++;accepted=true;} // monitor route witness only; its ink source is outside this fixture ROI.
 lastClick={trusted:e.isTrusted,owner,valid,accepted,world:p,activationSerial,monitorSerial,travel,reduced,time};});
function update(t,still){
 check(!document.hidden&&Number.isFinite(t)&&t>=time&&typeof still==="boolean","Invalid shared source phase");time=t;reduced=still;
 const dt=Math.min(.05,Math.max(0,t-lastFrameAt));lastFrameAt=t;heading.step(dt,!still);refHeading.step(dt,!still);compareState(heading.angle,refHeading.angle);
 const n=chair.advance({t,reduced:still,visible:true}),ref=refChair.update(t),rs=refChair.snapshot();compareState(n.pose,rs.pose);compareState(n.angle,rs.angle);compareState(n.omega,rs.omega);check(n.coasting===rs.coasting&&n.frameIndex===deskFrame(rs.angle),"Source chair pose/frame mismatch");
 const d=drive.update(n.pose?null:player,t,unit,!still),rd=refDrive.update(ref?null:refPlayer,t,unit,!still);compareState(d,rd);
 const skip=chair.active,rskip=refChair.active;check(skip===rskip,"Desk depth ownership mismatch");if(ref)refDepth.reset();
 state={t,reduced:still,chair:n,reference:{...rs,pose:rs.pose?structuredClone(rs.pose):null},player:[...player],refPlayer:[...refPlayer],heading:heading.angle,refHeading:refHeading.angle,drive:d,refDrive:rd,skipDesk:skip,refSkipDesk:rskip,band:bandFor(n.pose?.point??player),refBand:bandFor(ref?.point??refPlayer),activeDepth:!n.pose&&activeDepth(depth,player,unit,skip,false).length>0};
}
function renderNative(commands,v,raw){transparent=raw;try{check(backend.draw(commands,v.projection,v.rects)===true,"Native desk GPU submission rejected");return pixels(v);}finally{transparent=false;}}
function sample(arg){
 update(arg.t,arg.reduced);const f=state,rawCommands=nativeCommands(f,true),fullCommands=nativeCommands(f,false),out=[],evidence={};let pass=true,worst=0;
 for(const spec of arg.fractional?views:[views[0]]){
  const v=configure(spec),support=bounds(rawCommands,v),outside=(x,y)=>!support.some(([l,t,r,b])=>x>=l&&x<r&&y>=t&&y<b);
  const rs=referencePaint(f,v,true),ng=renderNative(rawCommands,v,true),raw=diff(premul(rs),ng,v.width,v.height),zero=new Uint8Array(ng.length),outsideRawNative=diff(zero,ng,v.width,v.height,outside),outsideRawRef=diff(zero,rs,v.width,v.height,outside);
  const reference=referencePaint(f,v,false),gpu=renderNative(fullCommands,v,false),base=baselines.get(v.id),full=diff(reference,gpu,v.width,v.height),outsideNative=diff(gpu,base.gpu,v.width,v.height,outside),outsideRef=diff(reference,base.ref,v.width,v.height,outside);
  const ok=raw.peak<=5&&full.peak<=5&&outsideRawNative.peak===0&&outsideRawRef.peak===0&&outsideNative.peak===0&&outsideRef.peak===0;
  pass&&=ok;worst=Math.max(worst,raw.peak,full.peak);
  const kind=f.chair.pose?.kind??"ordinary",save=arg.evidence||!ok&&(!failedEvidenceKinds.has(kind)||worst>lastWorst);
  if(save){failedEvidenceKinds.add(kind);lastWorst=Math.max(lastWorst,worst);evidence[v.id]={reference:png(reference,v.width,v.height),native:png(gpu,v.width,v.height),rawReference:png(rs,v.width,v.height),rawNative:png(ng,v.width,v.height,true),rawReferenceRGBA:b64(rs),rawNativeRGBA:b64(ng),width:v.width,height:v.height};}
  out.push({id:v.id,width:v.width,height:v.height,raw,full,outsideRawNative,outsideRawRef,outsideNative,outsideRef,pass:ok,depthReference:refDepth.snapshot()});
 }
 const snap=backend.snapshot(),expectedUploads=snap.uploads===statsAtBoot.uploads&&snap.uploadedPixels===statsAtBoot.uploadedPixels&&snap.depth?.uploads===statsAtBoot.depth?.uploads;
 const riderCount=rawCommands.flatMap(c=>c.kind==="avatar-depth"?c.commands:[c]).filter(c=>c.key==="playerCompact").length;
 check(riderCount===1,"Ordinary/desk rider must appear exactly once");pass&&=expectedUploads;
 return {name:arg.name,t:time,reduced,pose:f.chair.pose,angle:f.chair.angle,omega:f.chair.omega,coasting:f.chair.coasting,frameIndex:f.chair.frameIndex,band:f.band,skipDesk:f.skipDesk,activeDepth:f.activeDepth,ordinary:!f.chair.pose,drive:f.drive,activationSerial,monitorSerial,sourceStateExact:true,riderCount,views:out,counterPass:expectedUploads,pass,backend:snap,evidence};
}
async function boot(){
 check(loopback&&q.get("fixture")==="1","Desk fixture loopback only");configure(views[0]);
 const mr=await fetch(manifestURL,{redirect:"error"});check(mr.ok,"Frozen manifest HTTP");const m=await parseFrozenManifest(new Uint8Array(await mr.arrayBuffer())),rows=new Map(m.files.map(r=>[r.destination,r]));
 for(const [k,p] of Object.entries(paths))refImages[k]=await image(p,rows.get(p));
 registry=createNativeAssetRegistry({stageRoot:stageRoot.href,manifestURL:manifestURL.href});
 const assets=await registry.load({fixture:{id:"desk-source-gpu",inputKeys:keys},capabilities:caps});map=assets.json("worldMap");mask=assets.bytes("deskHit");depth=prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes"));plan=createNativeScenePlan(map);
 check(plan.at(-1).key===DESK_OCCLUDED_SLOT&&plan.find(s=>s.key===DESK_EFFECT_SLOT)?.band==="base","Original desk painter order");
 let result=null;try{backend=assets.upload(x=>{result=createOrderedGpuBackend(canvas,x.images,x.sizes,{preflight,hidden:x.hidden,maxCommands:256,depthData:depth});return result;});}
 catch(e){if(result?.ok===false){window.__deskHold={reason:result.reason,contextMeta};note("HOLD "+result.reason);return;}throw e;}
 check(caps.every(k=>backend.capabilities.includes(k)),"Required actual native desk capabilities absent");
 chair=createNativeDeskController(map,{textureSizes:assets.textureSizes,hitMask:mask,capabilities:backend.capabilities,bandForPoint:bandFor});refChair=createDeskMotion();drive=createWorldDrive(map);refDrive=createWorldDrive(map);heading=createPlayerHeading();refHeading=createPlayerHeading();refFloor=createFloorClip(refDrive.surfaces);refDepth=createDepthPainter(depth);
 tokens=spriteTokens(assets.textureSizes);nativeSprites={...tokens};refSprites={...refImages};for(const k of ["headings","seated"]){nativeSprites[k]={atlas:tokens.playerCompact,compactEntries:map.playerCompact.entries[k]};refSprites[k]={atlas:refImages.playerCompact,compactEntries:map.playerCompact.entries[k]};}
 statsAtBoot=backend.snapshot();check(statsAtBoot.uploads===6,"Unexpected immutable texture uploads");
 const baselineMetrics=[];for(const spec of views){const v=configure(spec),ref=referencePaint(null,v,false,true),gpu=renderNative(nativeCommands(null,false,true),v,false);baselines.set(v.id,{ref,gpu});baselineMetrics.push({id:v.id,...diff(ref,gpu,v.width,v.height)});}
 update(0,false);
 window.__deskFixture={sample,pointFor:([x,y])=>{const b=canvas.getBoundingClientRect(),[sx,sy,ox,oy]=view.projection;return [b.left+(x*sx+ox)*b.width/canvas.width,b.top+(y*sy+oy)*b.height/canvas.height];},inputState:()=>({lastClick,activationSerial,monitorSerial,realMoves,player,travel:heading.travel,lastTravelAt,time,reduced}),report:()=>({scope:"actual desk fixture correctness only",physicalCandidate,renderer,contextMeta,baselineMetrics,readbacks,statsAtBoot,backend:backend.snapshot(),selectedInputs:keys,performanceMeasured:false,releaseQualified:false})};
 window.__deskReady=true;note("Desk source / native GPU correctness fixture (untimed)");
}
boot().catch(e=>{window.__deskError={message:String(e),stack:e.stack,contextMeta};note("ERROR "+e);registry?.dispose();});
