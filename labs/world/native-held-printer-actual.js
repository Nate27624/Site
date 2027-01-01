// Private isolated printer projected-raster qualification. Not a normal entry.
import {createNativeAssetRegistry} from "./native-asset-registry.js";
import {createLeasedHeldPrinterSource,heldPrinterProjection,HELD_PRINTER_SOURCE_CAP} from "./native-held-printer-source.js";
import {createProjectedActorOwner,PROJECTED_TARGET_LIMITS} from "./native-projected-actor-owner.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {measurePrivateBootView} from "./native-static-projected-boot.js";
import {paintInBox} from "./painter-slots.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
const need=(v,m)=>{if(!v)throw Error(m);},F=Object.freeze;
need(["127.0.0.1","localhost"].includes(location.hostname),"Loopback-only private printer fixture");
const key="personalrealm.workshop-print.v1",START=1700000000000,minutes=[34,42,28,37,39,41],names=["Robot","Rocket","Koi","Planter","Gem","Planet"];
const exactManifest="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630",req={fixture:{id:"held-original-printer-mask-source",inputKeys:["worldMap","printerHit"],effects:[],hooks:[]},effects:{},hooks:{},capabilities:["sprite"]};
const stage=new URL("../",location.href),hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),v=>v.toString(16).padStart(2,"0")).join("");
async function verified(path,sha,bytes){const r=await fetch(new URL(path,stage),{redirect:"error"});need(r.ok,"Missing pinned "+path);const b=new Uint8Array(await r.arrayBuffer());need((bytes===undefined||b.length===bytes)&&await hash(b)===sha,"Pinned bytes mismatch "+path);return b;}
async function registry(){
 const reg=createNativeAssetRegistry({stageRoot:stage.href,manifestURL:"frozen-art-manifest.json",privateHeldPrinterMaskSource:true,decode:()=>{throw Error("No registry texture decode in isolated mask fixture");}});
 const assets=await reg.load(req);need(assets.snapshot().decoded===0&&!assets.snapshot().uploaded&&assets.heldPrinterMaskSnapshot().bytes===8505,"Exact mask-only registry");return {reg,assets};
}
function makeCanvas(w,h){const c=new OffscreenCanvas(w,h);const g=c.getContext("2d",{alpha:true,colorSpace:"srgb"});need(g&&typeof g.reset==="function","Original supported Canvas2D reset");return [c,g];}
function metrics(a,b,w,h,rect,support=null){need(a.length===b.length&&a.length===w*h*4,"Exact buffer extent");let rgb=0,alpha=0,gt1=0,gt5=0,changed=0,outside=0,first=null,opaque=0;
 for(let i=0;i<a.length;i+=4){let rgbDiff=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2])),ad=Math.abs(a[i+3]-b[i+3]),diff=Math.max(rgbDiff,ad),p=i/4,x=p%w,y=Math.floor(p/w),inside=x>=rect[0]&&y>=rect[1]&&x<rect[0]+rect[2]&&y<rect[1]+rect[3]&&(!support||support[i+3]!==0);rgb=Math.max(rgb,rgbDiff);alpha=Math.max(alpha,ad);if(diff){changed++;if(!first)first=[x,y,...a.slice(i,i+4),...b.slice(i,i+4)];}if(diff>1)gt1++;if(diff>5)gt5++;if(!inside)outside=Math.max(outside,diff);if(a[i+3]===255&&b[i+3]===255&&inside)opaque++;}
 return {rgb,alpha,gt1,gt5,changed,outside,first,opaque};
}
function crop(a,w,rect){const [x,y,rw,rh]=rect,b=new Uint8Array(rw*rh*4);for(let j=0;j<rh;j++)b.set(a.subarray(((y+j)*w+x)*4,((y+j)*w+x+rw)*4),j*rw*4);return b;}
function b64(b){let s="";for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);}
function glPorts(gl){
 const ensure=()=>need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"Actual WebGL2 error");
 function texture(c){const tex=gl.createTexture(),fbo=gl.createFramebuffer();need(tex&&fbo,"Private comparator allocation");gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);need(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"Private comparator framebuffer");ensure();return {tex,fbo};}
 function release(q){gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(q.fbo);gl.deleteTexture(q.tex);}
 function transferred(c){const q=texture(c),b=new Uint8Array(c.width*c.height*4);try{gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,b);ensure();return b;}finally{release(q);}}
 function restore(){gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.DITHER);gl.disable(gl.DEPTH_TEST);gl.disable(gl.STENCIL_TEST);gl.colorMask(true,true,true,true);gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);}
 function seed(c){const q=texture(c);try{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,q.fbo);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);gl.disable(gl.SCISSOR_TEST);gl.blitFramebuffer(0,0,c.width,c.height,0,c.height,c.width,0,gl.COLOR_BUFFER_BIT,gl.NEAREST);ensure();}finally{release(q);restore();}}
 function clear(){restore();gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);}
 function rendered(){restore();const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,b=new Uint8Array(w*h*4),r=new Uint8Array(b.length);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);ensure();for(let y=0;y<h;y++)r.set(b.subarray((h-y-1)*w*4,(h-y)*w*4),y*w*4);return r;}
 return {ensure,restore,seed,clear,rendered,transferred};
}
async function run(index){
 need(Number.isSafeInteger(index)&&index>=0&&index<6,"Model index");
 const pristine=await import(new URL("original/workshop-printer-view.js",stage).href);
 const manifest=JSON.parse(new TextDecoder().decode(await verified("frozen-art-manifest.json",exactManifest))),rows=new Map(manifest.files.map(r=>[r.destination,r]));
 let binding=await registry(),map=binding.assets.json("worldMap");const box=map.boxes.printer;
 const planes=[];outer: for(const group of ["base","pond","house","sofa","table"])for(const s of map.painterBands[group]){if(s.effect==="printer")break outer;if(s.plate){const r=rows.get("test/"+s.plate+".webp");need(r,"Missing backing plate");const b=await verified(r.destination,r.sha256,r.bytes),im=await createImageBitmap(new Blob([b],{type:"image/webp"}));need(im.width===r.dimensions[0]&&im.height===r.dimensions[1],"Exact backing dimensions");const [_,l,t,rgt,bottom]=map.layers.find(l=>l[0]===s.plate);planes.push({id:s.plate,im,rect:[l,t,rgt-l,bottom-t]});}}
 need(planes.at(-1).id==="table-consolidated-2","Exact prior static backing order");
 const canvas=document.querySelector("canvas"),gl=canvas.getContext("webgl2",{alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:true,antialias:false,depth:false,stencil:false});need(gl,"Actual WebGL2 unavailable");
 const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);need(/SwiftShader/i.test(renderer),"Correctness-only SwiftShader expected");
 const gpu=glPorts(gl),scratch=makeCanvas(1,1),ref=makeCanvas(1,1),back=makeCanvas(1,1),[sourceCanvas,sourceG]=scratch,[referenceCanvas,referenceG]=ref,[backCanvas,backG]=back;
 const value=JSON.stringify({index,start:START}),storage={value,reads:0,writes:0,getItem(k){need(k===key,"Printer storage key");this.reads++;return this.value;},setItem(k,v){need(k===key,"Printer storage key");this.writes++;this.value=v;}};
 localStorage.setItem(key,value);const originalControl=document.createElement("button"),heldControl=document.createElement("button"),reduced={matches:false};let literal=null;
 pristine.registerWorkshopPrinter({labPart(id,label,host,crop,outline,anim){need(id==="lab-core"&&host.join(",")==="975,577,81,105"&&crop.join(",")==="340,69,106,148","Pristine original registration");literal=anim.effect;},getContext:()=>referenceG,lookup:()=>originalControl,motion:{checked:true},reduce:reduced,requestRepaint:()=>{},halo:(...args)=>paintRadialHalo(referenceG,...args),...worldPaintHelpers(referenceG)});
 need(typeof literal==="function","Original literal paint unavailable");
 const source=createLeasedHeldPrinterSource({assets:binding.assets,context:sourceG,control:heldControl,storage});
 let pending=null,consumed=0;
 // Exact existing ordered projected target GPU code, one isolated target with
 // explicit diagnostic bounds. This is NOT a normal aggregate budget increase.
 const owner=createProjectedActorOwner(gl,{"printer-isolated":{bounds:()=>[box[0],box[1],box[0]+box[2],box[1]+box[3]],maxWorldWidth:81,maxWorldHeight:105,apron:2,signature:s=>s.signature,paint(g,state){need(g===sourceG&&state.token&&state.token===pending,"Exact consumed source plan");const x=source.consume(state.token);need(x.painted,"Source lease paint failed");pending=null;consumed++;}}},{makeCanvas:()=>sourceCanvas,makeProgram:createSceneProgram,limits:{...PROJECTED_TARGET_LIMITS,maxTargets:1,maxDim:147,maxTargetPixels:16905,maxResidentPixels:16905,maxDirtyPixelsPerFrame:16905,maxUploadBytesPerFrame:67620,maxPaintMsPerFrame:1000,maxPaintMsTotal60:10000,maxUploadCallMsPerFrame:1000,maxTotalCpuMsPerFrame:2000,maxPrepareMsPerFrame:3000}});
 let revision=-1,oldLease=null,measureKey=null,baseRaw=null,records=[];
 function direct(t,wall,projection,context){
  referenceG.reset();if(context)referenceG.drawImage(backCanvas,0,0);referenceG.setTransform(projection[0],0,0,projection[1],projection[2],projection[3]);
  const actualNow=Date.now;
  try{Date.now=()=>wall;paintInBox(referenceG,box,81,105,()=>{referenceG.lineJoin=referenceG.lineCap="round";referenceG.scale(81/106,105/148);referenceG.translate(-340,-69);literal(t,Infinity,()=>{});});}finally{Date.now=actualNow;}
  return gpu.transferred(referenceCanvas);
 }
 function renderCase(phase,t,wall,measurement,still){
  const v=measurement.view,w=v.width,h=v.height,p=heldPrinterProjection(map,measurement),rect=p.rect;
  need(rect[0]>=0&&rect[1]>=0&&rect[0]+rect[2]<=w&&rect[1]+rect[3]<=h,"Actual printer support fits");
  if(measurement.key!==measureKey){
   canvas.width=w;canvas.height=h;referenceCanvas.width=w;referenceCanvas.height=h;backCanvas.width=w;backCanvas.height=h;backG.reset();backG.setTransform(v.projection[0],0,0,v.projection[1],v.projection[2],v.projection[3]);for(const plane of planes)backG.drawImage(plane.im,...plane.rect);baseRaw=gpu.transferred(backCanvas);measureKey=measurement.key;
  }
  reduced.matches=still;
  const c=F({revision:++revision,t,wallMs:wall,reduced:still,visible:true}),row=source.advance(c),signature=F([row.frame.index,row.descriptor.layer,row.descriptor.done,still,row.descriptor.done||still?0:t]);
  pending=source.plan(measurement);const cmd=F({kind:"projected-authored-target",key:"printer-isolated",state:F({signature,token:pending})});
  const before=owner.snapshot();gpu.restore();need(owner.prepare([cmd],v.projection,{restoreParent:gpu.restore})&&!pending,"Actual existing target prepare");const after=owner.snapshot();need(sourceCanvas.width===rect[2]&&sourceCanvas.height===rect[3]&&after.residentPixels===p.pixels&&after.lastUploadBytes<=HELD_PRINTER_SOURCE_CAP.maxRgbaBytes,"Exact independent projection cap");
  gpu.clear();owner.sample(cmd,w,h);const actualRaw=gpu.rendered(),localRaw=gpu.transferred(sourceCanvas),actualLocal=crop(actualRaw,w,rect),local=metrics(localRaw,actualLocal,rect[2],rect[3],[0,0,rect[2],rect[3]]);
  const reference=direct(t,wall,v.projection,false),raw=metrics(reference,actualRaw,w,h,rect,reference);
  gpu.seed(backCanvas);const seed=gpu.rendered(),seedDiff=metrics(baseRaw,seed,w,h,[0,0,w,h]);need(seedDiff.changed===0,"Actual backdrop seed changed before printer");
  owner.sample(cmd,w,h);const contextual=gpu.rendered(),expectedContext=direct(t,wall,v.projection,true),context=metrics(expectedContext,contextual,w,h,rect,reference),sourceMeta={name:row.descriptor.name,progress:row.frame.progress,remaining:row.frame.remaining,layer:row.descriptor.layer,done:row.descriptor.done};
  need(sourceMeta.name===names[index]&&originalControl.dataset.printModel===sourceMeta.name&&Number(originalControl.dataset.printLayer)===sourceMeta.layer&&originalControl.dataset.printState===(sourceMeta.done?"complete":"printing")&&heldControl.dataset.printState===originalControl.dataset.printState,"Original actual document job/descriptor mismatch");
  const baseCrop=crop(baseRaw,w,rect),supportCrop=crop(reference,w,rect);let supportPixels=0,opaqueBacking=0;for(let i=3;i<supportCrop.length;i+=4)if(supportCrop[i]){supportPixels++;if(baseCrop[i]===255)opaqueBacking++;}
  need(supportPixels>0,"Empty printer effect");
  const result={phase,projection:v.projection,rect,source:sourceMeta,storage:{reads:storage.reads,writes:storage.writes},uploads:after.uploads-before.uploads,owner:after,local,raw,context,seed:seedDiff,opaqueBacking,supportPixels,passed:local.changed===0&&raw.rgb<=1&&raw.alpha===0&&raw.outside===0&&context.rgb<=1&&context.alpha===0&&context.outside===0,cut:{actual:b64(actualLocal),source:b64(localRaw),reference:b64(supportCrop),contextActual:b64(crop(contextual,w,rect)),contextReference:b64(crop(expectedContext,w,rect)),base:b64(baseCrop)}};
  records.push(result);return result;
 }
 try{
  const desktop=measurePrivateBootView({w:1920,h:1080,dpr:1}),compact=measurePrivateBootView({w:390,h:844,dpr:2}),duration=minutes[index]*60000;
  renderCase("desktop-active",.123,START+duration*.43,desktop,false);
  renderCase("desktop-motion",.537,START+duration*.43+34,desktop,false);
  if(index===1)renderCase("compact-resize-active",.871,START+duration*.43+68,compact,false);
  renderCase("compact-reduced",1.123,START+duration*.7,compact,true);
  renderCase("compact-complete",2.123,START+duration+1,compact,false);
  const repeated=renderCase("compact-complete-still",2.4,START+duration+900,compact,false);need(repeated.uploads===0,"Completed print must not upload again");
  // Controlled generation retirement, not a claim of real hidden-page switch.
  if(index===1){oldLease=binding.assets;source.retire();owner.park();binding.reg.dispose();need(oldLease.heldPrinterMaskSnapshot().bytes===0&&owner.snapshot().residentPixels===0,"Retired source/GL allocation");binding=await registry();source.rebind(binding.assets);renderCase("desktop-completed-fresh-registry",2.8,START+duration+1800,desktop,false);}
  need(storage.reads===1&&storage.writes===1&&storage.value===value&&localStorage.getItem(key)===value,"Original one document job persisted");
  return {index,name:names[index],renderer,records,consumed,storage:{reads:storage.reads,writes:storage.writes},sourceLease:binding.assets.heldPrinterMaskSnapshot(),controlledRecovery:!!oldLease,passed:records.every(r=>r.passed),actualRuntimeWriter:false,actualRoute:false,physicalVerified:false,combinedBudgetQualified:false};
 }finally{owner.dispose();source.dispose();binding.reg.dispose();for(const p of planes)p.im.close();need(owner.snapshot().residentPixels===0&&binding.assets.heldPrinterMaskSnapshot().bytes===0,"Final resource retirement");}
}
window.__PRINTER_ACTUAL=run;
