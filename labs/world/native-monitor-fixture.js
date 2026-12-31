// Test-only loopback fixture. Actual c75 Canvas source vs actual packed native
// target backend. Explicit correctness only; no physical presentation timing.
import {createNativeAssetRegistry,parseFrozenManifest} from "./native-asset-registry.js";
import {createOrderedGpuBackend} from "./gpu-packed-backend.js";
import {createLinearShapeGpuProgram} from "./gpu-native-shapes.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {rectQuad} from "./gpu-command-stream.js";
import {createMonitorMotion,monitorRegions,monitorBox,monitorHit} from "./monitor-motion.js";
import {createMonitorNativeController,MONITOR_CAPABILITIES,MONITOR_TARGET,MONITOR_SIZE,MONITOR_SLOT} from "./native-monitor-provider.js";
const loopback=["localhost","127.0.0.1","[::1]"].includes(location.hostname);
const q=new URLSearchParams(location.search);
const check=(ok,why)=>{if(!ok)throw Error(why)};
const note=(s)=>document.querySelector("#status").textContent=s;
const stageRoot=new URL("../",location.href),manifestURL=new URL("native-assets/full-world-manifest.json",stageRoot);
const keys=["worldMap","sky","base-0","base-consolidated-0","deskMonitors"];
const sourcePaths={sky:"assets/layered/sky.webp","base-0":"test/base-0.webp","base-consolidated-0":"test/base-consolidated-0.webp",deskMonitors:"test/desk-monitors.webp"};
const software=/swiftshader|llvmpipe|softpipe|basic render driver|software rasterizer|warp|software adapter/i;
const knownHardware=/intel|amd|radeon|nvidia|apple|adreno|mali|powervr|qualcomm|iris|geforce|arc|tegra/i;
const canvas=document.querySelector("#gpu"),refCanvas=document.querySelector("#reference");
const expectedSource={sourceOnly:false,correctnessOnly:true,performanceMeasured:false,releaseQualified:false};
const stageBounds=[896,284,200,96];
const views=[{id:"unit",scale:1,fx:0,fy:0},{id:"fractional",scale:2.5,fx:.37,fy:.61}];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
let gl=null,backend=null,registry=null,sourceSurface=null,targetFbo=null,physicalCandidate=false,renderer="",contextMeta=null,actualReads=0;
let actor=null,reference=null,activationSerial=0,lastClick=null,armed=null,simTime=0,reduced=false,view=null;
let map=null,refImages={},baselines=new Map(),previousRevision=null,statsAtBoot=null;
const readHex=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),v=>v.toString(16).padStart(2,"0")).join("");
async function referenceImage(path,row){
 const url=new URL(path,stageRoot),res=await fetch(url,{redirect:"error",cache:"force-cache"});check(res.ok,"Reference HTTP "+path);
 const b=await res.arrayBuffer();check(b.byteLength===row.bytes&&await readHex(b)===row.sha256,"Reference art bytes "+path);
 const objectURL=URL.createObjectURL(new Blob([b],{type:path.endsWith(".webp")?"image/webp":"image/png"}));
 try{const im=new Image();im.src=objectURL;await im.decode();check(same([im.naturalWidth,im.naturalHeight],row.dimensions),"Reference art size "+path);return im;}
 finally{URL.revokeObjectURL(objectURL);}
}
function preflight(c,hidden){
 if(hidden())return {ok:false,reason:"hidden"};
 const softwareAllowed=loopback&&q.get("correctnessOnly")==="1";
 // Stencil attachment is needed for the authored screen clips. Preserve is
 // test-only for readback/screenshot evidence, never a performance proxy.
 const context=c.getContext("webgl2",{alpha:false,premultipliedAlpha:true,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:true,failIfMajorPerformanceCaveat:!softwareAllowed});
 if(!context)return {ok:false,reason:"context-unavailable"};
 const info=context.getExtension("WEBGL_debug_renderer_info");renderer=info?String(context.getParameter(info.UNMASKED_RENDERER_WEBGL)):"";
 physicalCandidate=!!renderer&&!software.test(renderer)&&knownHardware.test(renderer);
 contextMeta={renderer,physicalCandidate,softwareAllowed,attributes:context.getContextAttributes(),stencilBits:context.getParameter(context.STENCIL_BITS)};
 if(!physicalCandidate&&!(softwareAllowed&&software.test(renderer))){context.getExtension("WEBGL_lose_context")?.loseContext();return {ok:false,reason:"unidentified-or-software",renderer};}
 if(contextMeta.stencilBits<7)return {ok:false,reason:"stencil-unavailable",renderer};
 gl=context;
 // Test-only FBO handle witness. Do not modify production target owner or
 // insert readbacks into its rendering path. Exactly one native target exists.
 const attach=gl.framebufferTexture2D.bind(gl),del=gl.deleteFramebuffer.bind(gl);
 gl.framebufferTexture2D=(...args)=>{const f=gl.getParameter(gl.FRAMEBUFFER_BINDING);check(f,"No native target FBO");targetFbo=f;return attach(...args);};
 gl.deleteFramebuffer=f=>{if(f===targetFbo)targetFbo=null;return del(f);};
 return {ok:true,gl,renderer};
}
function plate(id){
 const layer=map.layers.find(a=>a[0]===id);check(layer,"Missing native plate "+id);const [,l,t,r,b]=layer;
 return [l/1.5-28,t/1.5-53,(r-l)/1.5,(b-t)/1.5];
}
function baseCommands(){
 return ["sky","base-0","base-consolidated-0"].map(id=>{const im=refImages[id],box=id==="sky"?[0,0,1344,756]:plate(id);
  return {key:id,source:[0,0,im.naturalWidth,im.naturalHeight],quad:rectQuad(box),alpha:1,parentLocal:null};
 });
}
function configure(v){
 const [x,y,w,h]=stageBounds,width=Math.round(w*v.scale),height=Math.round(h*v.scale);
 for(const c of [canvas,refCanvas]){if(c.width!==width)c.width=width;if(c.height!==height)c.height=height;c.style.width=w+"px";c.style.height=h+"px";}
 view={...v,width,height,projection:[v.scale,v.scale,-x*v.scale+v.fx,-y*v.scale+v.fy],rects:[[0,0,width,height]]};
 return view;
}
function paintReference(active,v){
 const ctx=refCanvas.getContext("2d",{willReadFrequently:true,alpha:false});ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle="#101829";ctx.fillRect(0,0,v.width,v.height);
 const [sx,sy,ox,oy]=v.projection;ctx.setTransform(sx,0,0,sy,ox,oy);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="low";
 for(const id of ["sky","base-0","base-consolidated-0"])ctx.drawImage(refImages[id],...(id==="sky"?[0,0,1344,756]:plate(id)));
 if(active)check(reference.paint(ctx)===3,"Original monitor crops missing");
 return new Uint8Array(ctx.getImageData(0,0,v.width,v.height).data);
}
function flipped(b,w,h){const out=new Uint8Array(b.length),stride=w*4;for(let y=0;y<h;y++)out.set(b.subarray((h-1-y)*stride,(h-y)*stride),y*stride);return out;}
function readGL(w,h,fbo=null){
 gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
 try{check(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"Readback incomplete framebuffer");const b=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);check(gl.getError()===gl.NO_ERROR,"Diagnostic readback GL error");actualReads++;return {top:flipped(b,w,h),bottom:b};}
 finally{gl.bindFramebuffer(gl.FRAMEBUFFER,null);}
}
function premul(b){const a=new Uint8Array(b);for(let i=0;i<a.length;i+=4)for(let k=0;k<3;k++)a[i+k]=Math.round(a[i+k]*a[i+3]/255);return a;}
function diff(a,b,w,h,include=null){
 check(a.length===b.length&&a.length===w*h*4,"Pixel extent mismatch");let peak=0,rgbPeak=0,alphaPeak=0,changed=0,over5=0,sum=0,count=0,first=null;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(include&&!include(x,y))continue;const i=(y*w+x)*4;let p=0;
  for(let c=0;c<4;c++){const d=Math.abs(a[i+c]-b[i+c]);p=Math.max(p,d);if(c<3)rgbPeak=Math.max(rgbPeak,d);else alphaPeak=Math.max(alphaPeak,d);}
  peak=Math.max(peak,p);count++;sum+=p;if(p)changed++;if(p>5){over5++;first??=[x,y];}
 }
 return {peak,rgbPeak,alphaPeak,changed,over5,mean:count?sum/count:0,count,first};
}
function sourceInCrop(x,y,c){return x>=c[0]&&x<c[0]+c[2]&&y>=c[1]&&y<c[1]+c[3];}
function outputProjected(v,c){
 const [sx,sy,ox,oy]=v.projection,[x,y,w,h]=c;
 return [sx*(monitorBox[0]+x*monitorBox[2]/514)+ox,sy*(monitorBox[1]+y*monitorBox[3]/191)+oy,sx*w*monitorBox[2]/514,sy*h*monitorBox[3]/191];
}
function outside(v,x,y){return !monitorRegions.map(c=>outputProjected(v,c)).some(([a,b,w,h])=>x>=Math.floor(a)-1&&y>=Math.floor(b)-1&&x<Math.ceil(a+w)+1&&y<Math.ceil(b+h)+1);}
function base64(a){let s="";for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384));return btoa(s);}
function display(raw,w,h,premultiplied=false){
 const c=document.createElement("canvas");c.width=w;c.height=h;const ctx=c.getContext("2d"),out=new Uint8ClampedArray(raw);
 if(premultiplied)for(let i=0;i<out.length;i+=4)for(let k=0;k<3;k++)out[i+k]=out[i+3]?Math.min(255,Math.round(out[i+k]*255/out[i+3])):0;
 ctx.putImageData(new ImageData(out,w,h),0,0);return c.toDataURL("image/png");
}
function clickWorld(e){
 const b=canvas.getBoundingClientRect(),x=(e.clientX-b.left)*canvas.width/b.width,y=(e.clientY-b.top)*canvas.height/b.height;
 const [sx,sy,ox,oy]=view.projection;return [(x-ox)/sx,(y-oy)/sy];
}
canvas.addEventListener("pointerdown",e=>{armed=e.isTrusted&&e.isPrimary&&e.button===0&&monitorHit(...clickWorld(e))?{id:e.pointerId,up:false}:null;});
canvas.addEventListener("pointerup",e=>{if(armed&&e.isTrusted&&e.isPrimary&&e.button===0&&e.pointerId===armed.id&&monitorHit(...clickWorld(e)))armed.up=true;else armed=null;});
canvas.addEventListener("pointercancel",()=>armed=null);
canvas.addEventListener("click",e=>{
 const a=armed;armed=null;const world=clickWorld(e),valid=!!(a?.up&&e.isTrusted&&e.button===0&&(!Number.isInteger(e.pointerId)||e.pointerId===a.id)&&monitorHit(...world));
 let accepted=false;if(valid&&!reduced){accepted=actor.activate(simTime,reduced);if(accepted){reference.activate(simTime);activationSerial++;}}
 lastClick={trusted:e.isTrusted,valid,accepted,world,serial:activationSerial,t:simTime,reduced};
});
function sample(p){
 check(!document.hidden,"Hidden fixture sample");check(Number.isFinite(p.t)&&p.t>=simTime&&typeof p.reduced==="boolean","Nonmonotonic source phase");
 simTime=p.t;reduced=p.reduced;const row=actor.update({t:simTime,reduced,visible:true});reference.update(simTime,reduced);
 const active=!reduced,afterActor=actor.snapshot();check(afterActor.revision===reference.snapshot().revision,"Original monitor cadence changed");
 const before=backend.snapshot(), expectedBuild=active&&(previousRevision!==afterActor.revision||before.nativeTargets.targetCount===0)?1:0;
 const viewResults=[],rawArtifacts={};let rawResult=null,rawTop=null,refRaw=null,rawStable=true,orientation=null,allPass=true;
 if(active){
  check(row.commands.length===3&&row.commands.every((c,i)=>c.commands===row.commands[0].commands&&same(c.source,monitorRegions[i])),"Monitor target crop/order/reuse identity");
  check(sourceSurface?.width===514&&sourceSurface?.height===191,"Original monitor source target missing");
  refRaw=new Uint8Array(sourceSurface.getContext("2d",{willReadFrequently:true}).getImageData(0,0,514,191).data);
 }else check(row.commands.length===0,"Reduced overlay must be inactive");
 for(const spec of views){
  const v=configure(spec),ref=paintReference(active,v);
  check(backend.draw([...baseCommands(),...row.commands],v.projection,v.rects)===true,"Native monitor submit rejected");
  const gpu=readGL(v.width,v.height).top,baseline=baselines.get(v.id);check(baseline,"Missing static baseline");
  const full=diff(ref,gpu,v.width,v.height),outsideGPU=diff(gpu,baseline.gpu,v.width,v.height,(x,y)=>outside(v,x,y)),outsideRef=diff(ref,baseline.ref,v.width,v.height,(x,y)=>outside(v,x,y));
  const crops=monitorRegions.map(c=>{const b=outputProjected(v,c);return diff(ref,gpu,v.width,v.height,(x,y)=>x>=Math.floor(b[0])&&y>=Math.floor(b[1])&&x<Math.ceil(b[0]+b[2])&&y<Math.ceil(b[1]+b[3]));});
  const pass=full.peak<=5&&outsideGPU.peak===0&&outsideRef.peak===0;
  allPass&&=pass;viewResults.push({id:v.id,width:v.width,height:v.height,full,crops,outsideGPU,outsideRef,pass});
  if(!pass||p.evidence){rawArtifacts[v.id]={reference:display(ref,v.width,v.height),native:display(gpu,v.width,v.height),baselineReference:display(baseline.ref,v.width,v.height),baselineNative:display(baseline.gpu,v.width,v.height)};}
  if(active){check(targetFbo,"Actual GPU native target framebuffer absent");const cap=readGL(514,191,targetFbo);
   if(rawTop){rawStable&&=diff(rawTop,cap.top,514,191).peak===0;}
   else{
    rawTop=cap.top;const rp=premul(refRaw),raw=diff(rp,cap.top,514,191),outsideRaw=diff(rp,cap.top,514,191,(x,y)=>!monitorRegions.some(c=>sourceInCrop(x,y,c)));
    const cropMetrics=monitorRegions.map(c=>diff(rp,cap.top,514,191,(x,y)=>sourceInCrop(x,y,c)));
    orientation={normal:raw.mean,bottomUp:diff(rp,cap.bottom,514,191).mean};
    rawResult={raw,cropMetrics,outsideRaw,pass:raw.peak<=5&&outsideRaw.peak===0};
    allPass&&=rawResult.pass;
   }
  }else check(!targetFbo,"Reduced stale target FBO retained");
 }
 const after=backend.snapshot(),a=after.nativeTargets,b=before.nativeTargets;
 const counterPass=a.builds-b.builds===expectedBuild&&a.reuses-b.reuses===(active?views.length-expectedBuild:0)&&a.draws-b.draws===(active?views.length*3:0)&&a.targetCount===(active?1:0)&&a.residentPixels===(active?514*191:0)&&a.cpuPixelUploads===0&&a.cpuReadbacks===0&&after.uploads===statsAtBoot.uploads&&after.uploadedPixels===statsAtBoot.uploadedPixels;
 allPass&&=counterPass&&rawStable;
 if(active&&(!allPass||p.evidence)){rawArtifacts.target={referencePNG:display(refRaw,514,191),nativePNG:display(rawTop,514,191,true),referenceStraightRGBA:base64(refRaw),nativePremultRGBA:base64(rawTop)};}
 previousRevision=active?afterActor.revision:null;
 return {name:p.name,t:simTime,reduced,active,activationSerial,revision:afterActor.revision,referenceRevision:reference.snapshot().revision,views:viewResults,raw:rawResult,orientation,rawStable,counterPass,baseCounters:before,afterCounters:after,expectedBuild,pass:allPass,artifacts:rawArtifacts};
}
async function boot(){
 check(loopback&&q.get("fixture")==="1","Test-only loopback monitor fixture");configure(views[0]);
 const mr=await fetch(manifestURL,{redirect:"error"});check(mr.ok,"Manifest HTTP");
 const m=await parseFrozenManifest(new Uint8Array(await mr.arrayBuffer())),rows=new Map(m.files.map(r=>[r.destination,r]));
 for(const [k,p] of Object.entries(sourcePaths))refImages[k]=await referenceImage(p,rows.get(p));
 registry=createNativeAssetRegistry({stageRoot:stageRoot.href,manifestURL:manifestURL.href});
 const assets=await registry.load({fixture:{id:"monitor-source-gpu",inputKeys:keys},capabilities:MONITOR_CAPABILITIES});
 map=assets.json("worldMap");const plan=createNativeScenePlan(map),i=plan.findIndex(s=>s.key===MONITOR_SLOT);
 check(i>0&&plan[i-1].id==="base-consolidated-0","Original monitor painter order");
 // Preflight may HOLD; renderer identity recorded separately and no timing measured.
 let result=null;try{backend=assets.upload(x=>{result=createOrderedGpuBackend(canvas,x.images,x.sizes,{preflight,hidden:x.hidden,shapeFactory:createLinearShapeGpuProgram,enableStencilScopes:true,maxCommands:256,nativeTargets:{[MONITOR_TARGET]:{width:514,height:191,stencil:true}}});return result;});}
 catch(e){if(result?.ok===false){window.__monitorHold={...expectedSource,reason:result.reason,renderer:result.renderer??renderer,contextMeta};note("HOLD: "+result.reason);return;}throw e;}
 check(MONITOR_CAPABILITIES.every(k=>backend.capabilities.includes(k)),"Actual native monitor capabilities missing");
 actor=createMonitorNativeController(map,{capabilities:backend.capabilities,textureSizes:assets.textureSizes});
 reference=createMonitorMotion(refImages.deskMonitors,{makeCanvas(w,h){sourceSurface=document.createElement("canvas");sourceSurface.width=w;sourceSurface.height=h;return sourceSurface;}});
 statsAtBoot=backend.snapshot();check(statsAtBoot.uploads===4,"Unexpected texture upload count");check(statsAtBoot.nativeTargets.targetCount===0,"Unexpected initial native target");
 const baselineMetrics=[];
 for(const spec of views){const v=configure(spec),ref=paintReference(false,v);check(backend.draw(baseCommands(),v.projection,v.rects),"Static base GPU draw");const gpu=readGL(v.width,v.height).top;baselines.set(v.id,{ref,gpu});baselineMetrics.push({id:v.id,...diff(ref,gpu,v.width,v.height)});}
 window.__monitorFixture={sample,clickState:()=>({lastClick,activationSerial}),pointFor:([x,y])=>{const b=canvas.getBoundingClientRect(),[sx,sy,ox,oy]=view.projection;return [b.left+(x*sx+ox)*b.width/canvas.width,b.top+(y*sy+oy)*b.height/canvas.height];},
  report:()=>({...expectedSource,physicalCandidate,renderer,contextMeta,sourceSize:MONITOR_SIZE,crops:monitorRegions,selectedAssets:keys,statsAtBoot,baselineMetrics,readbacks:actualReads,backend:backend.snapshot()})};
 window.__monitorReady=true;note("Monitor source / native target correctness fixture (no timing)");
}
boot().catch(e=>{window.__monitorError={message:String(e),stack:e.stack,contextMeta};note("ERROR "+e);registry?.dispose();});
