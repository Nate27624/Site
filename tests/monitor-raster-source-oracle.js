import {createMonitorMotion} from "./monitor-motion.js";
const W=514,H=191,check=(ok,m)=>{if(!ok)throw Error(m)},url=new URL("./desk-monitors.webp",location.href),status=document.querySelector("#status");
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),v=>v.toString(16).padStart(2,"0")).join("");
function makeArm(image,kind){let surface=null;const actor=createMonitorMotion(image,{makeCanvas(w,h){check(w===W&&h===H,"Source dimensions");if(kind==="html"){surface=document.createElement("canvas");surface.width=w;surface.height=h;}else surface=new OffscreenCanvas(w,h);return surface;}});
 return {sample(p){actor.activate(p.activation);actor.update(p.t,false);return new Uint8Array(surface.getContext("2d").getImageData(0,0,W,H).data);},release(){actor.release();surface=null;}};}
function compare(a,b){let peak=0,alphaPeak=0,over5=0,alphaOver5=0,opaque=0,opaqueOver5=0,changed=0,first=null;
 for(let i=0;i<a.length;i+=4){let aa=a[i+3],ba=b[i+3],d=Math.abs(aa-ba);alphaPeak=Math.max(alphaPeak,d);alphaOver5+=d>5;for(let j=0;j<3;j++)d=Math.max(d,Math.abs(Math.round(a[i+j]*aa/255)-Math.round(b[i+j]*ba/255)));peak=Math.max(peak,d);changed+=d>0;over5+=d>5;if(d>5&&first===null)first=[i/4%W,Math.floor(i/4/W)];if(aa===255){opaque++;opaqueOver5+=d>5;}}
 return {peak,alphaPeak,over5,alphaOver5,opaque,opaqueOver5,changed,first};}
const b64=a=>{let s="";for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384));return btoa(s);};
async function boot(){
 check(["127.0.0.1","localhost"].includes(location.hostname)&&typeof OffscreenCanvas==="function","Loopback OffscreenCanvas source check only");
 const raw=await (await fetch(url,{redirect:"error"})).arrayBuffer();check(await digest(raw)==="37bb7fcfc6e94d6186592321972b5a2440eab5ae8fb34829a6590c00b2ecea82","Exact original monitor bytes");
 const blob=new Blob([raw],{type:"image/webp"}),im=new Image(),src=URL.createObjectURL(blob);try{im.src=src;await im.decode();}finally{URL.revokeObjectURL(src);}
 const bitmap=await createImageBitmap(blob,{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});
 check(im.naturalWidth===771&&im.naturalHeight===287&&bitmap.width===771&&bitmap.height===287,"Exact decoded dimensions");
 const arms={previousOracle:makeArm(im,"html"),originalProduction:makeArm(im,"offscreen"),pilotSource:makeArm(bitmap,"offscreen")};
 const phases=[{t:0,activation:-10},{t:.4,activation:1/15},{t:8/15,activation:1/15}];let index=0;
 window.__monitorSourceOracle={sample(i){check(i===index&&i<phases.length,"Exact captured phases in order");index++;const pose=phases[i],rasters=Object.fromEntries(Object.entries(arms).map(([k,a])=>[k,a.sample(pose)]));return {pose,comparisons:{priorVsOriginal:compare(rasters.previousOracle,rasters.originalProduction),originalVsPilot:compare(rasters.originalProduction,rasters.pilotSource),priorVsPilot:compare(rasters.previousOracle,rasters.pilotSource)},rasters:Object.fromEntries(Object.entries(rasters).map(([k,a])=>[k,b64(a)]))};},dispose(){for(const a of Object.values(arms))a.release();bitmap.close();}};
 window.__MONITOR_SOURCE_READY=true;status.textContent="Three-arm source oracle ready";
}
boot().catch(e=>{window.__MONITOR_SOURCE_ERROR=String(e);status.textContent=String(e);});
