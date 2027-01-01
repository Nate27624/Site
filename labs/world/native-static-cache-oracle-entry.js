// Independent exact c75 static plate sampling diagnostic (loopback only).
import {createViewportPlateCache,viewportPlateBounds} from "./viewport-plate-cache.js";
import {plateSubrects} from "./plate-subrect.js";
import {createOrderedGpuBackend} from "./gpu-packed-backend.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {NATIVE_PLATES,NATIVE_ASSET_ALIASES,C75_MANIFEST_SHA} from "./native-asset-contract.js";
const params=new URLSearchParams(location.search),loopback=["127.0.0.1","localhost","::1","[::1]"].includes(location.hostname);
if(!loopback||params.get("diagnostic")!=="1")throw Error("Static diagnostic only on loopback");
const mode=params.get("mode"),software=params.get("softwareCorrectness")==="1";
if(!["canvas","linear","cache-image","cache-bitmap"].includes(mode))throw Error("Invalid static mode");
const root=new URL("../",location.href),mapSHA="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0";
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
const check=(x,msg)=>{if(!x)throw Error(msg);};
async function verified(path,h,n){const r=await fetch(new URL(path,root),{cache:"force-cache",redirect:"error",credentials:"same-origin"});check(r.ok,"Fetch "+path);const b=await r.arrayBuffer();check((n==null||b.byteLength===n)&&await sha(b)===h,"Byte pin "+path);return b;}
function projection(){
 const w=innerWidth,h=innerHeight,density=Math.min(devicePixelRatio,Math.sqrt(2100000/Math.max(1,w*h))),width=Math.max(1,Math.floor(w*density)),height=Math.max(1,Math.floor(h*density)),unit=Math.min((w-2*Math.min(26,Math.max(8,w*.012)))/1344,h/862),left=(w-1344*unit)/2,top=(h-756*unit)/2;
 return {w,h,width,height,unit,left,top,skyScale:Math.max(w/1344,h/756)/unit,projection:[width/w*unit,height/h*unit,width/w*left,height/h*top],rects:[[0,0,width,height]]};
}
const start=performance.now(),c=document.querySelector("canvas"),v=projection();c.width=v.width;c.height=v.height;
const paint=async()=>{
 const man=JSON.parse(new TextDecoder().decode(await verified("frozen-art-manifest.json",C75_MANIFEST_SHA)));
 check(man.files.length===83,"Exact source art count");
 const rows=new Map(man.files.map(r=>[r.destination,r]));const map=JSON.parse(new TextDecoder().decode(await verified("test/world.json",mapSHA,rows.get("test/world.json").bytes)));
 const keys=["sky",...NATIVE_PLATES];check(keys.length===10&&new Set(keys).size===10,"Exact static scope");
 const sizes={},images={},sources={};
 for(const key of keys){
  check(!document.hidden,"No hidden decode");
  const path=NATIVE_ASSET_ALIASES[key].path,row=rows.get(path);check(row&&row.dimensions?.length===2,"Missing texture "+key);
  const bytes=await verified(path,row.sha256,row.bytes),source=new Blob([bytes],{type:"image/webp"});
  let im;
  if(mode==="cache-bitmap")im=await createImageBitmap(source,{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});
  else {
   im=new Image();const url=URL.createObjectURL(source);
   try{check(!document.hidden,"No hidden decode");im.src=url;await im.decode();}finally{URL.revokeObjectURL(url);}
  }
  check((im.naturalWidth??im.width)===row.dimensions[0]&&(im.naturalHeight??im.height)===row.dimensions[1],"Texture size "+key);
  sizes[key]=row.dimensions;images[key]=im;sources[key]={path,sha256:row.sha256,bytes:row.bytes};
 }
 const decoded=performance.now();
 const slots=createNativeScenePlan(map).filter(s=>s.kind==="plate"||s.id==="sky");
 check(slots.length===10&&new Set(slots.map(s=>s.id)).size===10&&slots[0].id==="sky","Actual source painter slots");
 const plateRects=Object.fromEntries(map.layers.map(([n,l,t,r,b])=>[n,[l/1.5-28,t/1.5-53,(r-l)/1.5,(b-t)/1.5]]));
 const rect=id=>id==="sky"?[672-672*v.skyScale,378-378*v.skyScale,1344*v.skyScale,756*v.skyScale]:plateRects[id];
 const commands=slots.map(s=>{const id=s.id,[x,y,w,h]=rect(id),[sw,sh]=sizes[id];return {key:id,source:[0,0,sw,sh],quad:[x,y,x+w,y,x,y+h,x+w,y+h],alpha:1,parentLocal:null};});
 let raw,renderer=null,snap=null,physicalCandidate=null,gl=null,setupMs,drawMs,cacheWitness=null;
 const support=id=>id==="sky"?undefined:map.alphaSupport?.[id],viewport=[v.width,v.height];
 const canvasArm=mode!=="linear",cache=mode.startsWith("cache-")?createViewportPlateCache({enabled:true}):null;
 const cacheRows={};
 function plate(g,id,track=false){
  const im=images[id],r=rect(id);
  if(cache){const before=cache.snapshot(),q=cache.draw(g,im,r,v.projection,viewport,null,support(id)),after=cache.snapshot();
    if(track)cacheRows[id]={eligible:!!q,cacheBefore:before,cacheAfter:after,draw:q??null,supportEntries:support(id)?.length??0};
    if(q)return;
    // exact original full-frame fallback. plateSubrects draws the full native rect for null damage.
    for(const crop of plateSubrects(r,sizes[id][0],sizes[id][1],null))if(crop.full)g.drawImage(im,...r);else g.drawImage(im,...crop.source,...crop.dest);
  }else g.drawImage(im,...r);
 }
 if(canvasArm){
  const t=performance.now(),g=c.getContext("2d",{alpha:false});check(g,"No reference Canvas");
  setupMs=performance.now()-t;const u=performance.now();g.fillStyle="#101829";g.fillRect(0,0,c.width,c.height);g.setTransform(v.projection[0],0,0,v.projection[1],v.projection[2],v.projection[3]);
  for(const s of slots)plate(g,s.id,true);
  raw=g.getImageData(0,0,c.width,c.height).data;drawMs=performance.now()-u;
  if(cache)cacheWitness={rows:cacheRows,summary:cache.snapshot(),mode:"literal production viewport cache; default OffscreenCanvas(alpha:true), transferToImageBitmap, current alphaSupport; exact integer draw, full-frame damage null"};
 }else{
  const t=performance.now();
  const preflight=(canvas,hidden)=>{
   if(hidden())return {ok:false,reason:"Hidden"};
   gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:!software});
   if(!gl)return {ok:false,reason:"HOLD no live WebGL2 context"};
   const ext=gl.getExtension("WEBGL_debug_renderer_info");renderer=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):"unknown";
   const physical=Boolean(ext)&&!/swiftshader|llvmpipe|software|warp|basic render|unknown/i.test(renderer);
   if(!physical&&!software)return {ok:false,reason:"HOLD nonphysical/unknown renderer: "+renderer};
   physicalCandidate=physical&&!software;return {ok:true,gl,renderer};
  };
  const backend=createOrderedGpuBackend(c,images,sizes,{preflight,diagnosticStaticMip:false,maxCommands:10,maxPixels:12_000_000});
  check(backend.ok,backend.reason);gl.finish();setupMs=performance.now()-t;
  const u=performance.now();check(backend.draw(commands,v.projection,v.rects),"Native draw rejected");gl.finish();drawMs=performance.now()-u;
  const d=new Uint8Array(c.width*c.height*4);gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,d);check(gl.getError()===gl.NO_ERROR,"GPU error");
  raw=new Uint8ClampedArray(d.length);const stride=c.width*4;for(let y=0;y<c.height;y++)raw.set(d.subarray((c.height-1-y)*stride,(c.height-y)*stride),y*stride);
  snap=backend.snapshot();check(snap.uploads===10&&snap.lastCommands===10&&snap.frames===1,"Static native accounting");
 }
 // Encode raw witness before next browser compositor frame. No second visible GPU surface.
 const witness=document.createElement("canvas");witness.width=c.width;witness.height=c.height;
 witness.getContext("2d",{alpha:false}).putImageData(new ImageData(raw,c.width,c.height),0,0);
 window.__staticMipRaw=witness.toDataURL("image/png").slice("data:image/png;base64,".length);
 window.__staticMip=Object.freeze({mode,software,physicalCandidate,renderer,view:v,slots:slots.map(s=>s.id),sizes,sources,smoothing:canvasArm?{enabled:true,quality:"low"}:null,cache:cacheWitness,sourceDecodeMs:decoded-start,setupMs,drawMs,native:snap,metricsClassification:"one-frame diagnostic setup/draw/readback only; not FPS or deployment"});
 // Deliberately deferred until raw and compositor witnesses are persisted. A
 // separate detached transparent witness draws each actual cached bitmap via
 // the same owner and transform, cropping to original visible bounds.
 if(canvasArm)window.__capturePlateWitness=()=>{
  const rows={};
  for(const {id} of slots){
   const tmp=document.createElement("canvas");tmp.width=v.width;tmp.height=v.height;
   const g=tmp.getContext("2d",{alpha:true});
   g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,v.width,v.height);
   g.setTransform(v.projection[0],0,0,v.projection[1],v.projection[2],v.projection[3]);plate(g,id);
   const [x,y,w,h]=viewportPlateBounds(rect(id),v.projection,viewport);check(w>0&&h>0,"Empty plate "+id);
   const witness=document.createElement("canvas");witness.width=w;witness.height=h;
   witness.getContext("2d",{alpha:true}).putImageData(g.getImageData(x,y,w,h),0,0);
   rows[id]={bounds:[x,y,w,h],png:witness.toDataURL("image/png").split(",")[1]};tmp.width=tmp.height=1;witness.width=witness.height=1;
  }
  cache?.reset();if(mode==="cache-bitmap")for(const im of Object.values(images))im.close();
  return rows;
 };
};
paint().catch(e=>window.__staticMipError=String(e?.stack??e));
