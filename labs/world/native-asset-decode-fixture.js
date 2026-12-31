// Actual browser correctness diagnostic only. Never include this entry in live routes.
import {createNativeAssetRegistry} from "./native-asset-registry.js";
import {createOrderedGpuBackend} from "./gpu-packed-backend.js";
import {createKitchenGpuScene,createKitchenCommands} from "./kitchen-gpu-scene.js";
import {NATIVE_ASSET_ALIASES} from "./native-asset-contract.js";
const assert=(ok,why)=>{if(!ok)throw Error(why);};
assert(location.protocol==="http:"&&location.hostname==="127.0.0.1"&&new URLSearchParams(location.search).get("diagnostic")==="1","Loopback-only correctness fixture");
const keys=Object.freeze(["sky","house-3","sofa-0","kitchen-pan-0","playerCompact"]);
const options={fixture:{id:"registry-decoder-equivalence",inputKeys:[...keys,"worldMap","depthBytes","stool-0Hit","stool-1Hit","stool-2Hit"]},capabilities:["sprite"]};
const root=new URL("../art/",location.href).href,manifestURL="native-manifest.json";
const canvas=document.querySelector("canvas"),width=255,height=273;
const project=[1.206186104263341,1.2053364269141533,198.94293793503476-455,63.8828306264501-246];
const unit=791/862,skyScale=Math.max(1536/1344,791/756)/unit;
const samples=[0,6,12,24,42,60,78,90];
const maps={straight:new Map(),texture:new Map(),composite:new Map()};
const boot={factory:0,contexts:0,uploadsObserved:0,readbacks:0,draws:0,decodedReads:0};
let loaded=null,arm=null,finished=null,running=false,hiddenAttempt=null;
function bytes64(bytes){const parts=[];for(let i=0;i<bytes.length;i+=0x8000)parts.push(String.fromCharCode(...bytes.subarray(i,i+0x8000)));return btoa(parts.join(""));}
function gate(){assert(!document.hidden,"Test work blocked in hidden tab");}
function sourceMime(path){return path.endsWith(".webp")?"image/webp":"image/png";}
async function originalHTMLDecode(bytes,path){
 const url=URL.createObjectURL(new Blob([bytes],{type:sourceMime(path)})),im=new Image();
 try{im.src=url;await im.decode();assert(im.naturalWidth===im.width&&im.naturalHeight===im.height,"Original HTMLImage dimensions");return im;}
 finally{URL.revokeObjectURL(url);}
}
function captureDecoded(images,sizes){
 // Test-only straight RGBA readback. No Canvas bridge in production registry.
 for(const key of keys){
  gate();const source=images[key],[w,h]=sizes[key];
  assert((source.naturalWidth??source.width)===w&&(source.naturalHeight??source.height)===h,"Decoded dimensions "+key);
  const c=document.createElement("canvas");c.width=w;c.height=h;
  const g=c.getContext("2d",{alpha:true,willReadFrequently:true});assert(g,"Decode diagnostic Canvas unavailable");
  g.drawImage(source,0,0);maps.straight.set(key,{w,h,bytes:new Uint8Array(g.getImageData(0,0,w,h).data)});boot.decodedReads++;
  c.width=c.height=1;
 }
}
function createBackend({images,sizes,hidden}){
 gate();assert(!hidden(),"Hidden factory");boot.factory++;
 captureDecoded(images,sizes);gate();
 canvas.width=width;canvas.height=height;boot.contexts++;
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:false});
 assert(gl,"Diagnostic WebGL2 unavailable");
 const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):"unknown (correctness only)";
 const original=gl.texSubImage2D,sourceKeys=new Map(Object.entries(images).map(([k,v])=>[v,k])),uploads=new Map();
 // Capture the exact real backend atlas object and uploaded source rectangle.
 // No altered upload arguments, no additional texture upload for diagnostics.
 const spy=function(...args){
  gate();assert(!hidden(),"Hidden atlas upload");
  const key=sourceKeys.get(args[6]);assert(key&&args.length===7&&!uploads.has(key),"Unexpected atlas upload");
  const result=original.apply(this,args),texture=gl.getParameter(gl.TEXTURE_BINDING_2D);
  assert(texture,"No bound uploaded atlas");uploads.set(key,{texture,x:args[2],y:args[3]});boot.uploadsObserved++;
  return result;
 };
 gl.texSubImage2D=spy;assert(gl.texSubImage2D===spy,"Unable to observe actual upload");
 let backend;
 try{backend=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>({ok:true,gl,renderer}),hidden,maxCommands:32});}
 finally{gl.texSubImage2D=original;}
 assert(backend?.ok,"Actual packed backend: "+backend?.reason);assert(uploads.size===keys.length,"Missing upload observations");
 try{
  const fbo=gl.createFramebuffer();assert(fbo,"Diagnostic read framebuffer unavailable");
  const beforeRead=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),beforeDraw=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
  try{
   for(const key of keys){
    gate();const {texture,x,y}=uploads.get(key),[w,h]=sizes[key],bytes=new Uint8Array(w*h*4);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
    assert(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"Actual atlas FBO unreadable");
    gl.readPixels(x,y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);assert(gl.getError()===gl.NO_ERROR,"Actual atlas pixel read failed");
    maps.texture.set(key,{w,h,bytes});boot.readbacks++;
   }
  }finally{
   gl.bindFramebuffer(gl.READ_FRAMEBUFFER,beforeRead);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,beforeDraw);gl.deleteFramebuffer(fbo);
  }
  arm={backend,gl,renderer};
  return backend;
 }catch(error){backend.dispose();throw error;}
}
async function run(mode){
 gate();assert(!running&&!finished&&["html","bitmap"].includes(mode),"One explicit source arm per page");running=true;
 const registry=createNativeAssetRegistry({stageRoot:root,manifestURL,...(mode==="html"?{decode:originalHTMLDecode}:{})});
 try{
  loaded=await registry.load(options);
  const map=loaded.json("worldMap"),scene=createKitchenGpuScene(map,{stoolMasks:[0,1,2].map(i=>loaded.bytes("stool-"+i+"Hit")),depthBytes:loaded.bytes("depthBytes")});
  const makeCommands=createKitchenCommands(map),sizes=loaded.textureSizes,stills=false,seen=new Set(),states=[];
  const backend=loaded.upload(createBackend);
  const afterUpload=loaded.snapshot();assert(afterUpload.decoded===keys.length&&afterUpload.uploaded&&!afterUpload.fullWorld,"Registry upload witness");
  for(let n=0;n<=samples.at(-1);n++){
   gate();const t=n/60;
   if(n===6)assert(scene.action([255,210],t,stills,unit)==="kitchen","Original pan hit");
   if(n===42)scene.move([300,230],t,stills,unit);
   if(n===60)scene.move([340,270],t,stills,unit);
   if(n===78)scene.move([355,290],t,stills,unit);
   const state=scene.frame(t,n?1/60:0,stills,unit);
   if(!samples.includes(n))continue;
   // Exact authored sprite commands in original painter order. Scope is
   // deliberately selected assets only; no complete kitchen visual claim.
   const commands=makeCommands(state,skyScale).filter(c=>keys.includes(c.key));
   for(const c of commands)seen.add(c.key);
   assert(backend.draw(commands,project,[[0,0,width,height]]),"Actual authored sprite draw rejected");boot.draws++;
   const pixels=new Uint8Array(width*height*4);arm.gl.readPixels(0,0,width,height,arm.gl.RGBA,arm.gl.UNSIGNED_BYTE,pixels);
   assert(arm.gl.getError()===arm.gl.NO_ERROR,"Actual composed pixel read failed");
   maps.composite.set(String(n),{w:width,h:height,bytes:pixels});states.push({frame:n,state,commands});
  }
  assert(keys.every(k=>seen.has(k)),"Not all selected assets rendered");
  finished={mode,scope:"selected exact authored kitchen textures; no whole-world or hardware/performance claim",renderer:arm.renderer,dimensions:sizes,keys,aliases:Object.fromEntries(keys.map(k=>[k,NATIVE_ASSET_ALIASES[k].path])),registry:afterUpload,raw:backend.snapshot(),boot:{...boot},states};
  return finished;
 }catch(e){loaded?.dispose();throw e;}
}
async function hiddenInitial(){
 assert(document.hidden,"Genuine hidden tab required");assert(!running&&!finished,"No prior rendering");
 let fetches=0,decodes=0;const r=createNativeAssetRegistry({stageRoot:root,manifestURL,fetchBytes:async()=>{fetches++;throw Error("Unexpected hidden fetch");},decode:async()=>{decodes++;throw Error("Unexpected hidden decode");}});
 let rejected=null;try{await r.load(options);}catch(e){rejected=String(e);}
 assert(rejected&&fetches===0&&decodes===0&&boot.contexts===0&&boot.factory===0,"Hidden cold gate failure");
 return {hidden:document.hidden,fetches,decodes,boot:{...boot},rejected};
}
function beginMidFetch(){
 gate();assert(!hiddenAttempt&&!running,"One visibility transition per page");let wake,held=false,fetches=0,decodes=0,aborts=0,result=null;
 const wait=new Promise(r=>wake=r),r=createNativeAssetRegistry({stageRoot:root,manifestURL,
  fetchBytes:async(url,{signal})=>{fetches++;signal.addEventListener("abort",()=>aborts++,{once:true});
   const response=await fetch(url,{signal,credentials:"same-origin",cache:"force-cache",redirect:"error"});assert(response.ok,"Manifest HTTP");
   const bytes=new Uint8Array(await response.arrayBuffer());held=true;await wait;return bytes;
  },decode:async()=>{decodes++;throw Error("Unexpected decode after hide");}});
 const promise=r.load(options).then(()=>{result="UNEXPECTED SUCCESS";},e=>{result=String(e);});
 hiddenAttempt={snapshot:()=>({hidden:document.hidden,held,fetches,decodes,aborts,result,boot:{...boot}}),release:async()=>{assert(document.hidden,"Genuine hidden transition required");wake();await promise;return hiddenAttempt.snapshot();}};
}
window.__registryFixture=Object.freeze({run,hiddenInitial,beginMidFetch,hiddenStatus:()=>hiddenAttempt?.snapshot()??null,releaseMidFetch:()=>hiddenAttempt.release(),capture(kind,key){gate();const x=maps[kind]?.get(String(key));assert(x,"Unknown diagnostic pixel capture");return {w:x.w,h:x.h,base64:bytes64(x.bytes)};},get boot(){return {...boot};}});
