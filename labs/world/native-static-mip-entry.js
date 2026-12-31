// Independent exact c75 static plate sampling diagnostic (loopback only).
import {createOrderedGpuBackend} from "./gpu-packed-backend.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {NATIVE_PLATES,NATIVE_ASSET_ALIASES,C75_MANIFEST_SHA} from "./native-asset-contract.js";
const params=new URLSearchParams(location.search),loopback=["127.0.0.1","localhost","::1","[::1]"].includes(location.hostname);
if(!loopback||params.get("diagnostic")!=="1")throw Error("Static diagnostic only on loopback");
const mode=params.get("mode"),software=params.get("softwareCorrectness")==="1";
if(!["canvas","linear","mip"].includes(mode))throw Error("Invalid static mode");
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
 const sizes={},images={};
 for(const key of keys){
  check(!document.hidden,"No hidden decode");
  const path=NATIVE_ASSET_ALIASES[key].path,row=rows.get(path);check(row&&row.dimensions?.length===2,"Missing texture "+key);
  const bytes=await verified(path,row.sha256,row.bytes),im=new Image(),url=URL.createObjectURL(new Blob([bytes],{type:"image/webp"}));
  try{check(!document.hidden,"No hidden decode");im.src=url;await im.decode();check(im.naturalWidth===row.dimensions[0]&&im.naturalHeight===row.dimensions[1],"Texture size "+key);}finally{URL.revokeObjectURL(url);}
  sizes[key]=row.dimensions;images[key]=im;
 }
 const decoded=performance.now();
 const slots=createNativeScenePlan(map).filter(s=>s.kind==="plate"||s.id==="sky");
 check(slots.length===10&&new Set(slots.map(s=>s.id)).size===10&&slots[0].id==="sky","Actual source painter slots");
 const plateRects=Object.fromEntries(map.layers.map(([n,l,t,r,b])=>[n,[l/1.5-28,t/1.5-53,(r-l)/1.5,(b-t)/1.5]]));
 const rect=id=>id==="sky"?[672-672*v.skyScale,378-378*v.skyScale,1344*v.skyScale,756*v.skyScale]:plateRects[id];
 const commands=slots.map(s=>{const id=s.id,[x,y,w,h]=rect(id),[sw,sh]=sizes[id];return {key:id,source:[0,0,sw,sh],quad:[x,y,x+w,y,x,y+h,x+w,y+h],alpha:1,parentLocal:null};});
 let raw,renderer=null,snap=null,physicalCandidate=null,gl=null,setupMs,drawMs;
 if(mode==="canvas"){
  const t=performance.now(),g=c.getContext("2d",{alpha:false});check(g,"No reference Canvas");
  setupMs=performance.now()-t;const u=performance.now();g.fillStyle="#101829";g.fillRect(0,0,c.width,c.height);g.setTransform(v.projection[0],0,0,v.projection[1],v.projection[2],v.projection[3]);
  for(const s of slots)g.drawImage(images[s.id],...rect(s.id));
  raw=g.getImageData(0,0,c.width,c.height).data;drawMs=performance.now()-u;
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
  const backend=createOrderedGpuBackend(c,images,sizes,{preflight,diagnosticStaticMip:mode==="mip",maxCommands:10,maxPixels:12_000_000});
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
 window.__staticMip=Object.freeze({mode,software,physicalCandidate,renderer,view:v,slots:slots.map(s=>s.id),sizes,smoothing:mode==="canvas"?{enabled:true,quality:"low"}:null,sourceDecodeMs:decoded-start,setupMs,drawMs,native:snap,metricsClassification:"one-frame diagnostic setup/draw/readback only; not FPS or deployment"});
};
paint().catch(e=>window.__staticMipError=String(e?.stack??e));
