// Native-engine kitchen slice entry. Only diagnostic fixture mode may use Canvas oracle.
import {createVisibleGate,createNativeFrameScheduler,createNativeProfiler} from "./native-frame-lifecycle.js";
import {previewLayout,pointerWorld,guideCss,createPreviewResizeController} from "./native-preview-layout.js";
import {initPixiSlice,assertPhysicalGl} from "./pixi-native-renderer-shapes.js";
import {createKitchenGpuScene,createKitchenCommands,KITCHEN_TEXTURES,KITCHEN_MAP_SHA,KITCHEN_DEPTH_SHA,KITCHEN_MASK_SHA,KITCHEN_ROIS,kitchenClipBoxes} from "./kitchen-gpu-scene.js";
import {CROPPED_KITCHEN_TEXTURES,createKitchenCroppedCommands} from "./kitchen-static-crops.js";
import {paintOrderedCommands,rectQuad} from "./gpu-command-stream.js";
const qs=new URLSearchParams(location.search),fixture=qs.get("fixture")==="1",oracle=fixture&&qs.get("backend")==="canvas",correctnessOnly=(fixture||(location.protocol==="http:"&&location.hostname==="127.0.0.1"&&qs.get("diagnosticInteraction")==="1"))&&qs.get("correctnessOnly")==="1",rawNative=qs.get("backend")==="raw",liveRawPreview=rawNative&&(!fixture||(location.protocol==="http:"&&location.hostname==="127.0.0.1"&&qs.get("diagnosticInteraction")==="1"&&qs.get("fixtureDensity")==="1"));
const croppedRaw=rawNative&&!oracle&&qs.get("cropStatic")==="1",activeTextures=croppedRaw?CROPPED_KITCHEN_TEXTURES:KITCHEN_TEXTURES;
const canvas=document.querySelector("#stage"),freeButton=document.querySelector("#free"),status=document.querySelector("#status"),controls=document.querySelector("#controls"),next=document.querySelector("#next"),reset=document.querySelector("#reset"),caption=document.querySelector("#caption");
const base=new URL("./",location.href),gate=createVisibleGate(document);
const profiler=qs.get("profile")==="1"&&!fixture?createNativeProfiler({initiallyHidden:document.hidden}):null;
if(profiler)document.addEventListener("visibilitychange",()=>profiler.visibility(document.hidden));
const boot={initiallyHidden:document.hidden,vendorImports:0,fetches:0,bodyReads:0,digests:0,decodeStarts:0,rawPreflights:0,rendererBuilds:0,contextLosses:0,contextRestores:0,recoveryBuilds:0,renderSubmissions:0,fixtureSimulationSteps:0};
let scheduler=null,previewController=null,contextBlocked=false,contextUnusable=false,contextEpoch=0,restoreRequested=0,restoreNative=null;
window.__kitchenLifecycle=()=>({boot:{...boot},visibility:gate.snapshot(),scheduler:scheduler?.snapshot()??null,contextBlocked,contextUnusable,hidden:document.hidden,...(liveRawPreview?{preview:previewController?.snapshot()??null}:{})});
freeButton.disabled=true;reset.disabled=true;next.disabled=true;
reset.addEventListener("click",()=>{if(contextBlocked||contextUnusable)location.reload();});
function holdContext(message,permanent=false){
 contextBlocked=true;if(permanent)contextUnusable=true;
 previewController?.park();scheduler?.block();window.__kitchenReady=null;window.__kitchenError=message;
 status.textContent=message;next.disabled=true;freeButton.disabled=true;reset.disabled=false;
 document.querySelector("#target").hidden=true;canvas.style.cursor="default";
}
canvas.addEventListener("webglcontextlost",event=>{
 event.preventDefault();boot.contextLosses++;contextEpoch++;
 // Mark not-ready immediately. Raw owns its own deletion of invalid GL
 // resources. Pixi's original wrapper permanently marks lost, so don't
 // assume library restoration is safe or silently rebuild its listeners.
 holdContext("HOLD — native context lost; waiting for restoration",!restoreNative||fixture);
});
canvas.addEventListener("webglcontextrestored",()=>{
 boot.contextRestores++;
 if(contextUnusable||!restoreNative){holdContext("HOLD — native context restored; reset to reload",true);return;}
 const ticket=contextEpoch;
 if(restoreRequested===ticket)return;restoreRequested=ticket;
 // A browser can restore a parked tab. Wait for foreground before any
 // reallocation, and never rebuild for an ordinary visibility switch.
 (async()=>{
   await gate.wait();
   if(contextUnusable||!contextBlocked||ticket!==contextEpoch)return;
   try{restoreNative();boot.recoveryBuilds++;contextBlocked=false;scheduler.unblock();scheduler.dirty();}
   catch(error){holdContext("HOLD — context recovery failed: "+error.message,true);}
 })();
});

const points=[[255,210],[277,230],[299,207],[319,207],[341,215],[270.8683401639344,328.8713756443299],[304.34746413934425,321.7313949742268],[338.5705686475414,313.8774162371134],[300,230],[340,270],[355,290],[360,320],[365,335],[360,340],[350,350],[355,335],[320,250]];
const frames=[6,24,42,60,78,126,186,246,306,360,390,420,450,480,510,540,570],labels=["Pan 1","Pan 2","Pan 3","Pan 4","Fridge","Stool 1","Stool 2","Stool 3","Leave seat","Move toward floor","Move","Roll","Roll","Roll","Roll","Roll","Lift off"];
const seal=Object.freeze({source:"c75cf3221d10c9365889d8c5d1638bd71c513ec4",stage:"bbb348f9ba1a1ebb9785d4503475fe9cee9d885e4b4f6d7e4a767ef9374fc98c"});
const unit=791/862, fullProjection=[1.206186104263341,1.2053364269141533,198.94293793503476,63.8828306264501], fullBoxes=kitchenClipBoxes(fullProjection,2019,1039);
const crop=[455,246,710,519],width=crop[2]-crop[0],height=crop[3]-crop[1],sx=fullProjection[0],sy=fullProjection[1],ox=fullProjection[2]-crop[0],oy=fullProjection[3]-crop[1],
 projection=[sx,sy,ox,oy],camera=[sx,0,0,sy,ox,oy],skyScale=Math.max(1536/1344,791/756)/unit;
const relative=r=>[r[0]-crop[0],r[1]-crop[1],r[2]-crop[0],r[3]-crop[1]],boxes={verify:fullBoxes.verify.map(relative),render:fullBoxes.render.map(relative),disjoint:fullBoxes.disjoint.map(relative),full:fullBoxes,crop};
function failure(error){holdContext("HOLD — "+error.message,true);throw error;}
async function verified(path,sha){
 const url=new URL(path,base);if(url.origin!==location.origin)throw Error("Foreign art");
 await gate.wait();boot.fetches++;
 const r=await fetch(url,{cache:"no-store"});if(!r.ok)throw Error(path+" "+r.status);
 await gate.wait();boot.bodyReads++;
 const bytes=await r.arrayBuffer();await gate.wait();boot.digests++;
 const got=[...new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))].map(v=>v.toString(16).padStart(2,"0")).join("");
 if(got!==sha)throw Error("Artwork hash mismatch "+path);
 return bytes;
}
async function image(path,w,h,sha){
 const bytes=await verified(path,sha);await gate.wait();boot.decodeStarts++;
 const blob=new Blob([bytes],{type:path.endsWith(".png")?"image/png":"image/webp"});
 const url=URL.createObjectURL(blob),im=new Image();
 try{im.src=url;await im.decode();if(im.naturalWidth!==w||im.naturalHeight!==h)throw Error("Image dimensions "+path);await gate.wait();return im;}
 finally{URL.revokeObjectURL(url);}
}
function framesFor(map){
 const list=[],add=(key,source)=>list.push({key,source,quad:rectQuad([0,0,source[2],source[3]]),alpha:1,parentLocal:null});
 for(const [k,[path,w,h]] of Object.entries(KITCHEN_TEXTURES))add(k,[0,0,w,h]);
 for(const f of map.kitchenActors.fridge.entries)add("kitchenFridge",f.cell);
 for(const [i,a] of map.kitchenActors.pans.entries())for(const f of a.entries)add("kitchen-pan-"+i,f.cell);
 for(const [i,m] of map.stoolCompact.entries())for(const f of m.entries)add("stool-"+i,f.cell);
 for(const list of Object.values(map.playerCompact.entries))for(const f of list){if(!f?.cell)throw Error("Missing player frame");add("playerCompact",f.cell);}
 return list;
}
async function start(){
 // Initially hidden tabs do not start backend import, fetch, decode or context creation.
 await gate.wait();
 let Pixi=null,rawModule=null,rawPreflight=null;
 if(!oracle&&!rawNative){boot.vendorImports++;Pixi=await import("./pixi.vendor.mjs");if(Pixi.VERSION!=="8.24.0")throw Error("Pinned Pixi version changed");}
 if(rawNative&&!oracle){boot.vendorImports++;rawModule=liveRawPreview?await import("./raw-native-kitchen-preview-backend.mjs"):await import("./raw-native-kitchen-backend.mjs");await gate.wait();boot.rawPreflights++;rawPreflight=rawModule.preflightRawKitchen(canvas,{correctnessOnly,identify:assertPhysicalGl});}
 const [mb,depth,...masks]=await Promise.all([verified("world.json",KITCHEN_MAP_SHA),verified("world-depth-alpha.bin",KITCHEN_DEPTH_SHA),...Array.from({length:3},(_,i)=>verified("stool-"+i+"-hit.bin",KITCHEN_MASK_SHA))]);
 const map=JSON.parse(new TextDecoder().decode(mb)),images=Object.fromEntries(await Promise.all(Object.entries(activeTextures).map(async([k,v])=>[k,await image(...v)])));
 const makeScene=()=>createKitchenGpuScene(map,{stoolMasks:masks.map(m=>new Uint8Array(m)),depthBytes:new Uint8Array(depth)});
 await gate.wait();
 if(contextUnusable)throw Error("Native context lost during initialization; reload to retry");
 const build=croppedRaw?createKitchenCroppedCommands(map):createKitchenCommands(map);let scene=makeScene(),frame=-1,idx=0,state=null,commands=null,draw,witness,free=!fixture&&qs.get("free")==="1",press=null,ready=false,presented=null,rawGl=null,rawArm=null;
 if(fixture&&liveRawPreview)controls.hidden=true;
 const measurePreview=()=>previewLayout({
  // body.clientWidth is the actual layout box (including its existing 12px padding).
  // Root clientWidth can include a reserved scrollbar gutter until overflow.
  viewportWidth:Math.min(window.innerWidth,document.body?.clientWidth||window.innerWidth),
  viewportHeight:Math.min(window.innerHeight,document.documentElement?.clientHeight||window.innerHeight),
  dpr:window.devicePixelRatio||1
 });
 let cssLayout=liveRawPreview?measurePreview():null;
 const applyPreviewCss=next=>{
  cssLayout=next;canvas.style.width=next.cssWidth+"px";canvas.style.height=next.cssHeight+"px";
  const viewport=document.querySelector("#viewport");viewport.style.width=canvas.style.width;viewport.style.height=canvas.style.height;
  press=null;positionGuide();
 };
 const readyRecord=()=>({seal,witness,width,height,scope:"guided kitchen component; not whole world"});
 let still=matchMedia("(prefers-reduced-motion: reduce)").matches;
 if(fixture)still=qs.get("reduced")==="1";
 if(oracle){
  boot.rendererBuilds++;const g=canvas.getContext("2d",{alpha:false});canvas.width=width;canvas.height=height;
  draw=cs=>{g.setTransform(1,0,0,1,0,0);g.fillStyle="#000";g.fillRect(0,0,width,height);g.setTransform(...camera);paintOrderedCommands(g,images,cs);};
  witness={backend:"canvas-reference",correctnessOnly:true};
 }else if(rawNative){
  const sizes=Object.fromEntries(Object.entries(activeTextures).map(([key,[uri,w,h]])=>[key,[w,h]]));
  const installRaw=preflight=>{
   boot.rendererBuilds++;
   const raw=liveRawPreview?rawModule.createRawKitchenPreviewArm(canvas,images,sizes,{preflight,width,height,project:projection,backingWidth:cssLayout.backingWidth,backingHeight:cssLayout.backingHeight}):
    rawModule.createRawKitchenArm(canvas,images,sizes,{preflight,width,height,project:projection});
   rawArm=raw;rawGl=preflight.gl;
   draw=cs=>{
    if(rawGl.isContextLost())throw Error("Native context lost before draw");
    raw.draw(cs);
    if(rawGl.isContextLost())throw Error("Native context lost during draw");
   };witness=croppedRaw?Object.freeze({...raw.witness,staticCrop:true}):raw.witness;window.__kitchenRawCounters=raw.snapshot;
  };
  installRaw(rawPreflight);
  // The raw backend disposes its invalid resources on loss; rebuild once on
  // actual restoration, using the already verified/decoded sources and current state.
  if(!fixture)restoreNative=()=>{
   if(liveRawPreview)applyPreviewCss(measurePreview());
   boot.rawPreflights++;installRaw(rawModule.preflightRawKitchen(canvas,{correctnessOnly,identify:assertPhysicalGl}));
   if(liveRawPreview)previewController?.installed(cssLayout);
  };
 }else{
  const assets=Object.fromEntries(Object.entries(images).map(([k,resource])=>[k,new Pixi.Texture({source:new Pixi.ImageSource({resource,resolution:1,scaleMode:"linear",autoGenerateMipmaps:false})})]));
  boot.rendererBuilds++;const engine=await initPixiSlice(Pixi,{canvas,assets,prepareCommands:framesFor(map),capacity:48,width,height,resolution:1,camera,correctnessOnly});
  draw=cs=>{engine.draw(cs);if(engine.renderer.gl.isContextLost())throw Error("Native context lost during draw");};witness={...engine.witness,backend:"pixi-native",version:Pixi.VERSION,framesPrepared:engine.sprites.frameCount(),shadowAtlasBytes:engine.sprites.shadowAtlas.bytes};
 }
 await gate.wait();
 if(contextUnusable)throw Error("Native context lost during initialization; reload to retry");
 if(liveRawPreview)applyPreviewCss(cssLayout);
 else{canvas.style.width=(fixture?width:width*1.7)+"px";canvas.style.height=(fixture?height:height*1.7)+"px";document.querySelector('#viewport').style.width=canvas.style.width;document.querySelector('#viewport').style.height=canvas.style.height;}
 // Only the audited two-rectangle support is visible, not a pretend full world.
 // This is one canvas; the bounding region is cleared/drawn once by either backend.
 const [a,b]=boxes.verify;const css=(x,y)=>[100*x/width,100*y/height].map(v=>v+"%").join(" ");
 canvas.style.clipPath="polygon("+[css(a[0],a[1]),css(a[2],a[1]),css(a[2],a[3]),css(b[2],a[3]),css(b[2],b[3]),css(b[0],b[3]),css(b[0],a[3]),css(a[0],a[3])].join(",")+")";
 function activate(i,t){
  if(i!==idx||i>=points.length)throw Error("Wrong guided interaction");
  const got=i>=8?(scene.move(points[i],t,still,unit),null):scene.action(points[i],t,still,unit);
  const want=i<5?"kitchen":i<8?"stool-"+(i-5):null;if(got!==want)throw Error("Native hit divergence "+i+" "+got);idx++;
 }
 function advance(target,scripted){
  if(document.hidden||contextBlocked||target!==frame+1)throw Error("Invalid or hidden simulation step");
  frame=target;const t=frame/60;
  if(scripted&&idx<frames.length&&frame===frames[idx])activate(idx,t);
  state=scene.frame(t,frame===0?0:1/60,still,unit);
 }
 function present(){
  if(document.hidden||contextBlocked||state===null)throw Error("Invalid or hidden native submission");
  previewController?.commit();commands=build(state,skyScale);draw(commands);boot.renderSubmissions++;profiler?.submitted();presented={frame,idx,free,state,commands};
  // Successful render submission, not an assertion of compositor/physical display.
  if(!ready||!window.__kitchenReady){
   ready=true;window.__kitchenError=null;window.__kitchenReady=readyRecord();
   reset.disabled=false;freeButton.disabled=false;
   status.textContent=oracle?"Canvas reference only":witness.physicalCandidate?(rawNative?"Raw WebGL2 native GPU • guided kitchen slice":"PixiJS native GPU • guided kitchen slice"):"Diagnostic renderer only • no performance claim";
   describe();
  }
 }
 function step(target,scripted){
  // Explicit deterministic fixture preserves every source frame and draw.
  advance(target,scripted);boot.fixtureSimulationSteps++;present();
 }
 const atBarrier=()=>!free&&frame===(idx<frames.length?frames[idx]-1:599);
 scheduler=createNativeFrameScheduler({
  hidden:()=>document.hidden,request:requestAnimationFrame.bind(window),cancel:cancelAnimationFrame.bind(window),
  advance:()=>advance(frame+1,false),draw:present,canAdvance:()=>!fixture&&!atBarrier(),
  profile:profiler?profiler.record:null,onStop:describe,onError:error=>{
   if(rawGl?.isContextLost()&&restoreNative&&!contextUnusable){holdContext("HOLD — native context lost; waiting for restoration");return;}
   failure(error);
  }
 });
 function play(){if(!fixture&&!contextBlocked)scheduler.wake();}
 function pause(){scheduler.park();}
 function positionGuide(){
  const p=points[idx],target=document.querySelector("#target");if(!p)return;
  if(liveRawPreview){
   const [x,y]=guideCss(p,projection,cssLayout.cssWidth,cssLayout.cssHeight,width,height);
   target.style.left=x+"px";target.style.top=y+"px";
  }else{
   const zoom=fixture?1:1.7;target.style.left=((p[0]*sx+ox)*zoom)+"px";target.style.top=((p[1]*sy+oy)*zoom)+"px";
  }
 }
 function describe(){
  if(free){caption.textContent="Move the pointer within the supported kitchen, click pans, fridge or stools. Unsupported edges retain the last visible player.";next.disabled=true;document.querySelector("#target").hidden=true;freeButton.textContent="Guided replay";return;}
  freeButton.textContent="Free pointer";
  caption.textContent=idx<points.length?"Click the glowing target or Next: "+labels[idx]:"Sequence complete. Reset to replay.";
  next.textContent=idx<points.length?"Next: "+labels[idx]:"Complete";const waiting=idx<points.length&&frame===frames[idx]-1;next.disabled=!waiting;
  const p=points[idx],target=document.querySelector("#target");
  target.hidden=!p||!waiting;positionGuide();
 }
 function interactiveNext(){
  if(!ready||!window.__kitchenReady||fixture||document.hidden||contextBlocked)return;
  try{if(idx>=points.length||frame!==frames[idx]-1)return;activate(idx,(frame+1)/60);advance(frame+1,false);scheduler.resetClock();scheduler.dirty();describe();play();}
  catch(error){scheduler.block();failure(error);}
 }
 function restart(){
  if(!ready||!window.__kitchenReady||fixture||document.hidden||contextBlocked)return;
  pause();scene=makeScene();frame=-1;idx=0;press=null;window.__kitchenError=null;canvas.style.cursor="default";advance(0,false);scheduler.dirty();describe();play();
 }
 function inputPoint(event){const rect=canvas.getBoundingClientRect();return liveRawPreview?pointerWorld(event.clientX,event.clientY,rect,projection,width,height):[((event.clientX-rect.left)*width/rect.width-ox)/sx,((event.clientY-rect.top)*height/rect.height-oy)/sy];}
 function input(event,action){
  if(!ready||!window.__kitchenReady||contextBlocked||!free||fixture||document.hidden||event.isPrimary===false||!event.isTrusted)return;
  const p=inputPoint(event),t=(frame+1)/60;
  if(!(action?scene.canAction(p,t,still,unit):scene.canMove(p,t,still,unit))){canvas.style.cursor="default";caption.textContent="Outside supported depth or sprite bounds. The player stays visible at the last valid point.";return;}
  try{if(action)scene.action(p,t,still,unit);else scene.move(p,t,still,unit);canvas.style.cursor="none";caption.textContent="Native kitchen pointer — supported region";play();}
  catch(error){scheduler.block();failure(error);}
 }
 canvas.addEventListener("pointermove",event=>input(event,false));
 canvas.addEventListener("pointerdown",event=>{if(ready&&window.__kitchenReady&&!contextBlocked&&!document.hidden&&free&&event.isTrusted&&event.isPrimary!==false&&event.button===0)press={id:event.pointerId,x:event.clientX,y:event.clientY};});
 canvas.addEventListener("pointerup",event=>{if(press&&press.id===event.pointerId&&Math.hypot(press.x-event.clientX,press.y-event.clientY)<8)input(event,true);press=null;});
 for(const name of ["pointercancel","pointerleave"])canvas.addEventListener(name,()=>{press=null;canvas.style.cursor="default";});
 freeButton.addEventListener("click",()=>{if(!ready||!window.__kitchenReady||contextBlocked||document.hidden||fixture)return;free=!free;restart();});
 if(liveRawPreview&&!fixture){
  previewController=createPreviewResizeController({initial:cssLayout,measure:measurePreview,applyCss:applyPreviewCss,
   requestDraw:()=>scheduler.dirty(),resizeBacking:(w,h)=>rawArm.resizeBacking(w,h),canWork:()=>!document.hidden&&!contextBlocked});
  const resize=()=>previewController.refresh();
  window.addEventListener("resize",resize);
  // Client width/height can settle after the window event (scrollbar and
  // browser viewport emulation). Observe the root without a polling loop;
  // the controller defers writes to the existing settled resize path.
  if(typeof ResizeObserver==="function"){
   const rootObserver=new ResizeObserver(()=>previewController.observe());
   rootObserver.observe(document.body);
   // Preserve observer for this page, including a bfcache return.
  }
  // Layout viewport governs CSS. A DPR media-query change catches a desktop
  // browser moving between monitors even if its CSS viewport did not resize.
  let densityQuery=null;
  function watchDensity(){
   densityQuery?.removeEventListener?.("change",densityChanged);
   densityQuery=matchMedia("(resolution: "+(window.devicePixelRatio||1)+"dppx)");
   densityQuery.addEventListener?.("change",densityChanged);
  }
  function densityChanged(){watchDensity();resize();}
  watchDensity();
  previewController.refresh({immediate:true});
 }
 const resume=()=>{if(!fixture&&!contextBlocked&&!document.hidden){previewController?.refresh({immediate:true});scheduler.dirty();}};
 document.addEventListener("visibilitychange",()=>{if(document.hidden){previewController?.park();press=null;pause();}else resume();});
 window.addEventListener("pagehide",()=>{previewController?.park();press=null;pause();});
 window.addEventListener("pageshow",resume);
 document.querySelector("#target").addEventListener("click",interactiveNext);
 next.addEventListener("click",interactiveNext);reset.addEventListener("click",restart);
 if(fixture)controls.hidden=true;
 if(fixture){step(0,false);describe();}
 else{advance(0,false);scheduler.dirty();play();}
 window.__kitchenFixture=fixture?Object.freeze({seal,witness,boxes,width,height,projection,stepTo(n){if(document.hidden||contextBlocked||!Number.isInteger(n)||n<frame||n>599)throw Error("Invalid test frame");while(frame<n)step(frame+1,true);return {frame,idx,state,commands};},snapshot(){return {frame,idx,state,commands};}}):undefined;
 if(qs.get("witness")==="1"&&!fixture)window.__kitchenLiveSnapshot=()=>presented===null?null:structuredClone(presented);
 if(profiler){
   const sourceDecodedBytes=Object.values(activeTextures).reduce((sum,[,w,h])=>sum+w*h*4,0);
   window.__kitchenProfile=()=>{
    const raw=window.__kitchenRawCounters?.()??null;
    return {seal,witness,width,height,devicePixelRatio:window.devicePixelRatio,visibility:document.visibilityState,
     lifecycle:window.__kitchenLifecycle(),profiling:profiler.snapshot(),raw,
     memoryEstimate:{sourceDecodedBytes,nominalRgbaTextureBytes:raw?raw.allocatedPixels*4:sourceDecodedBytes+(witness.shadowAtlasBytes??0),
      ...(liveRawPreview?{nominalRgbaDrawingBufferBytes:raw?.backingWidth*raw?.backingHeight*4}:{}),
      disclaimer:"Source dimensions and nominal RGBA allocation only; excludes extra framebuffer/browser/driver copies, heap, and actual residency."}};
   };
   const exportButton=document.createElement("button");exportButton.type="button";exportButton.textContent="Export performance report";
   exportButton.addEventListener("click",()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(window.__kitchenProfile(),null,2)+"\n"],{type:"application/json"}));
    const link=document.createElement("a");link.href=url;link.download="realm-native-kitchen-profile.json";document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
   });controls.appendChild(exportButton);
 }
}
start().catch(failure);
