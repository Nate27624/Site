// Native-engine kitchen slice entry. Only diagnostic fixture mode may use Canvas oracle.
import * as Pixi from "./pixi.vendor.mjs";
import {initPixiSlice,assertPhysicalGl} from "./pixi-native-renderer-shapes.js";
import {createKitchenGpuScene,createKitchenCommands,KITCHEN_TEXTURES,KITCHEN_MAP_SHA,KITCHEN_DEPTH_SHA,KITCHEN_MASK_SHA,KITCHEN_ROIS,kitchenClipBoxes} from "./kitchen-gpu-scene.js";
import {paintOrderedCommands,rectQuad} from "./gpu-command-stream.js";
const qs=new URLSearchParams(location.search),fixture=qs.get("fixture")==="1",oracle=fixture&&qs.get("backend")==="canvas",correctnessOnly=fixture&&qs.get("correctnessOnly")==="1",rawNative=qs.get("backend")==="raw";
const canvas=document.querySelector("#stage"),freeButton=document.querySelector("#free"),status=document.querySelector("#status"),controls=document.querySelector("#controls"),next=document.querySelector("#next"),reset=document.querySelector("#reset"),caption=document.querySelector("#caption");
const base=new URL("./",location.href);
const points=[[255,210],[277,230],[299,207],[319,207],[341,215],[270.8683401639344,328.8713756443299],[304.34746413934425,321.7313949742268],[338.5705686475414,313.8774162371134],[300,230],[340,270],[355,290],[360,320],[365,335],[360,340],[350,350],[355,335],[320,250]];
const frames=[6,24,42,60,78,126,186,246,306,360,390,420,450,480,510,540,570],labels=["Pan 1","Pan 2","Pan 3","Pan 4","Fridge","Stool 1","Stool 2","Stool 3","Leave seat","Move toward floor","Move","Roll","Roll","Roll","Roll","Roll","Lift off"];
const seal=Object.freeze({source:"c75cf3221d10c9365889d8c5d1638bd71c513ec4",stage:"bbb348f9ba1a1ebb9785d4503475fe9cee9d885e4b4f6d7e4a767ef9374fc98c"});
const unit=791/862, fullProjection=[1.206186104263341,1.2053364269141533,198.94293793503476,63.8828306264501], fullBoxes=kitchenClipBoxes(fullProjection,2019,1039);
const crop=[455,246,710,519],width=crop[2]-crop[0],height=crop[3]-crop[1],sx=fullProjection[0],sy=fullProjection[1],ox=fullProjection[2]-crop[0],oy=fullProjection[3]-crop[1],
 projection=[sx,sy,ox,oy],camera=[sx,0,0,sy,ox,oy],skyScale=Math.max(1536/1344,791/756)/unit;
const relative=r=>[r[0]-crop[0],r[1]-crop[1],r[2]-crop[0],r[3]-crop[1]],boxes={verify:fullBoxes.verify.map(relative),render:fullBoxes.render.map(relative),disjoint:fullBoxes.disjoint.map(relative),full:fullBoxes,crop};
function failure(error){status.textContent="HOLD — "+error.message;next.disabled=true;reset.disabled=false;window.__kitchenError=String(error);throw error;}
async function verified(path,sha){
 const url=new URL(path,base);if(url.origin!==location.origin)throw Error("Foreign art");
 const r=await fetch(url,{cache:"no-store"});if(!r.ok)throw Error(path+" "+r.status);
 const bytes=await r.arrayBuffer(),got=[...new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))].map(v=>v.toString(16).padStart(2,"0")).join("");
 if(got!==sha)throw Error("Artwork hash mismatch "+path);
 return bytes;
}
async function image(path,w,h,sha){
 const bytes=await verified(path,sha),blob=new Blob([bytes],{type:path.endsWith(".png")?"image/png":"image/webp"});
 const url=URL.createObjectURL(blob),im=new Image();
 try{im.src=url;await im.decode();if(im.naturalWidth!==w||im.naturalHeight!==h)throw Error("Image dimensions "+path);return im;}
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
 if(Pixi.VERSION!=="8.24.0")throw Error("Pinned Pixi version changed");
 let rawModule=null,rawPreflight=null;
 if(rawNative){rawModule=await import("./raw-native-kitchen-backend.mjs");rawPreflight=rawModule.preflightRawKitchen(canvas,{correctnessOnly,identify:assertPhysicalGl});}
 const [mb,depth,...masks]=await Promise.all([verified("world.json",KITCHEN_MAP_SHA),verified("world-depth-alpha.bin",KITCHEN_DEPTH_SHA),...Array.from({length:3},(_,i)=>verified("stool-"+i+"-hit.bin",KITCHEN_MASK_SHA))]);
 const map=JSON.parse(new TextDecoder().decode(mb)),images=Object.fromEntries(await Promise.all(Object.entries(KITCHEN_TEXTURES).map(async([k,v])=>[k,await image(...v)])));
 const makeScene=()=>createKitchenGpuScene(map,{stoolMasks:masks.map(m=>new Uint8Array(m)),depthBytes:new Uint8Array(depth)});
 const build=createKitchenCommands(map);let scene=makeScene(),frame=-1,idx=0,running=false,raf=0,last=0,acc=0,state=null,commands=null,draw,witness,free=false,press=null;
 let still=matchMedia("(prefers-reduced-motion: reduce)").matches;
 if(fixture)still=qs.get("reduced")==="1";
 if(oracle){
  const g=canvas.getContext("2d",{alpha:false});canvas.width=width;canvas.height=height;
  draw=cs=>{g.setTransform(1,0,0,1,0,0);g.fillStyle="#000";g.fillRect(0,0,width,height);g.setTransform(...camera);paintOrderedCommands(g,images,cs);};
  witness={backend:"canvas-reference",correctnessOnly:true};
 }else if(rawNative){
  const sizes=Object.fromEntries(Object.entries(KITCHEN_TEXTURES).map(([key,[uri,w,h]])=>[key,[w,h]]));
  const raw=rawModule.createRawKitchenArm(canvas,images,sizes,{preflight:rawPreflight,width,height,project:projection,wheelEdgeAA:fixture&&qs.get("wheelAA")==="1"});
  draw=raw.draw;witness=raw.witness;window.__kitchenRawCounters=raw.snapshot;
 }else{
  const assets=Object.fromEntries(Object.entries(images).map(([k,resource])=>[k,new Pixi.Texture({source:new Pixi.ImageSource({resource,resolution:1,scaleMode:"linear",autoGenerateMipmaps:false})})]));
  const engine=await initPixiSlice(Pixi,{canvas,assets,prepareCommands:framesFor(map),capacity:48,width,height,resolution:1,camera,correctnessOnly});
  draw=engine.draw;witness={...engine.witness,backend:"pixi-native",version:Pixi.VERSION,framesPrepared:engine.sprites.frameCount(),shadowAtlasBytes:engine.sprites.shadowAtlas.bytes};
 }
 canvas.style.width=(fixture?width:width*1.7)+"px";canvas.style.height=(fixture?height:height*1.7)+"px";document.querySelector('#viewport').style.width=canvas.style.width;document.querySelector('#viewport').style.height=canvas.style.height;
 // Only the audited two-rectangle support is visible, not a pretend full world.
 // This is one canvas; the bounding region is cleared/drawn once by either backend.
 const [a,b]=boxes.verify;const css=(x,y)=>[100*x/width,100*y/height].map(v=>v+"%").join(" ");
 canvas.style.clipPath="polygon("+[css(a[0],a[1]),css(a[2],a[1]),css(a[2],a[3]),css(b[2],a[3]),css(b[2],b[3]),css(b[0],b[3]),css(b[0],a[3]),css(a[0],a[3])].join(",")+")";
 function activate(i,t){
  if(i!==idx||i>=points.length)throw Error("Wrong guided interaction");
  const got=i>=8?(scene.move(points[i],t,still,unit),null):scene.action(points[i],t,still,unit);
  const want=i<5?"kitchen":i<8?"stool-"+(i-5):null;if(got!==want)throw Error("Native hit divergence "+i+" "+got);idx++;
 }
 function step(target,scripted){
  if(target!==frame+1)throw Error("Nonconsecutive simulation time");
  frame=target;let t=frame/60;
  if(scripted&&idx<frames.length&&frame===frames[idx])activate(idx,t);
  state=scene.frame(t,frame===0?0:1/60,still,unit);commands=build(state,skyScale);draw(commands);
 }
 function play(){
  if(running||document.hidden||fixture||(!free&&frame===(idx<frames.length?frames[idx]-1:599)))return;running=true;last=0;acc=0;raf=requestAnimationFrame(loop);
 }
 function pause(){running=false;cancelAnimationFrame(raf);last=0;acc=0;}
 function loop(ts){
  if(!running||document.hidden){pause();return;}
  try{
   if(!last)last=ts;acc+=Math.min(50,ts-last);last=ts;
   while(acc>=1000/60){if(!free&&frame===(idx<frames.length?frames[idx]-1:599)){pause();describe();return;}step(frame+1,false);acc-=1000/60;}
   raf=requestAnimationFrame(loop);
  }catch(error){pause();failure(error);}
 }
 function describe(){
  if(free){caption.textContent="Move the pointer within the supported kitchen, click pans, fridge or stools. Unsupported edges retain the last visible player.";next.disabled=true;document.querySelector("#target").hidden=true;freeButton.textContent="Guided replay";return;}
  freeButton.textContent="Free pointer";
  caption.textContent=idx<points.length?"Click the glowing target or Next: "+labels[idx]:"Sequence complete. Reset to replay.";
  next.textContent=idx<points.length?"Next: "+labels[idx]:"Complete";const waiting=idx<points.length&&frame===frames[idx]-1;next.disabled=!waiting;
  const p=points[idx],target=document.querySelector("#target");
  target.hidden=!p||!waiting;if(p){const zoom=fixture?1:1.7;target.style.left=((p[0]*sx+ox)*zoom)+"px";target.style.top=((p[1]*sy+oy)*zoom)+"px";}
 }
 function interactiveNext(){
  try{if(idx>=points.length||frame!==frames[idx]-1)return;activate(idx,(frame+1)/60);step(frame+1,false);describe();play();}
  catch(error){pause();failure(error);}
 }
 function restart(){
  pause();scene=makeScene();frame=-1;idx=0;press=null;window.__kitchenError=null;canvas.style.cursor="default";step(0,false);describe();play();
 }
 function inputPoint(event){const rect=canvas.getBoundingClientRect();return [((event.clientX-rect.left)*width/rect.width-ox)/sx,((event.clientY-rect.top)*height/rect.height-oy)/sy];}
 function input(event,action){
  if(!free||fixture||document.hidden||event.isPrimary===false||!event.isTrusted)return;
  const p=inputPoint(event),t=(frame+1)/60;
  if(!(action?scene.canAction(p,t,still,unit):scene.canMove(p,t,still,unit))){canvas.style.cursor="default";caption.textContent="Outside supported depth or sprite bounds. The player stays visible at the last valid point.";return;}
  try{if(action)scene.action(p,t,still,unit);else scene.move(p,t,still,unit);canvas.style.cursor="none";caption.textContent="Native kitchen pointer — supported region";play();}
  catch(error){pause();failure(error);}
 }
 canvas.addEventListener("pointermove",event=>input(event,false));
 canvas.addEventListener("pointerdown",event=>{if(free&&event.isTrusted&&event.isPrimary!==false&&event.button===0)press={id:event.pointerId,x:event.clientX,y:event.clientY};});
 canvas.addEventListener("pointerup",event=>{if(press&&press.id===event.pointerId&&Math.hypot(press.x-event.clientX,press.y-event.clientY)<8)input(event,true);press=null;});
 for(const name of ["pointercancel","pointerleave"])canvas.addEventListener(name,()=>{press=null;canvas.style.cursor="default";});
 freeButton.addEventListener("click",()=>{free=!free;restart();});
 document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();else play();});
 document.querySelector("#target").addEventListener("click",interactiveNext);
 next.addEventListener("click",interactiveNext);reset.addEventListener("click",restart);
 if(fixture)controls.hidden=true;
 status.textContent=oracle?"Canvas reference only":witness.physicalCandidate?(rawNative?"Raw WebGL2 native GPU • guided kitchen slice":"PixiJS native GPU • guided kitchen slice"):"Diagnostic renderer only • no performance claim";
 step(0,false);describe();if(!fixture)play();
 window.__kitchenFixture=fixture?Object.freeze({seal,witness,boxes,width,height,projection,stepTo(n){if(!Number.isInteger(n)||n<frame||n>599)throw Error("Invalid test frame");while(frame<n)step(frame+1,true);return {frame,idx,state,commands};},snapshot(){return {frame,idx,state,commands};}}):undefined;
 window.__kitchenReady={seal,witness,width,height,scope:"guided kitchen component; not whole world"};
 if(qs.get("witness")==="1"&&!fixture)window.__kitchenLiveSnapshot=()=>structuredClone({frame,idx,free,state,commands});
}
start().catch(failure);
