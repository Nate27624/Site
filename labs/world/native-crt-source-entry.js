// Actual Chromium isolated native source + bounded GPU CRT bridge fixture.
// No runtime release, no performance qualification, no external media/audio.
import {registerLoungeMedia as reference} from "../../src/rooms/lounge/media-reference.js";
import {createNativeLoungeMediaProvider} from "./native-lounge-media-provider.js";
import {createLoungeCat} from "./lounge-cat.js";
import {paintWiiProps as referenceProps} from "./wii-props-reference.js";
import {paintWiiProps as candidateProps} from "./wii-props.js";
import {createBoundedCrtTextureBridge} from "./gpu-crt-texture-bridge.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
const q=new URLSearchParams(location.search);
if(q.get("fixture")!=="1"||q.get("correctnessOnly")!=="1"||q.get("debug")!=="1"||location.protocol!=="http:"||!["127.0.0.1","localhost","[::1]"].includes(location.hostname))throw Error("Loopback-only CRT oracle");
const base=new URL("./",location.href),W=55,H=50;
const PINS={
 "world.json":"2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",
 "mountain-screen-hit.bin":"350d2fc3e62abbdb292c11fa39dc819d08dcd2150b909f71b362521e90ee8f23",
 "lounge-wii-console-hit.bin":"778f9d3160471c89a342d0a71273206d03e2fa6c2c2fba35be98fe30f3927af6",
 "media-console-hit.bin":"fbe2d0bd2305cad065eedc9f6cbfb2b4d35ed1ec48d814b5b4b3f41d592ce7e2"
};
const check=(x,m)=>{if(!x)throw Error(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const encode=b=>{let s="";for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)};
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
async function bytes(path){const u=new URL(path,base),r=await fetch(u,{cache:"no-store"});check(u.origin===location.origin&&r.ok,"Missing pinned source");const b=await r.arrayBuffer(),h=[...new Uint8Array(await crypto.subtle.digest("SHA-256",b))].map(v=>v.toString(16).padStart(2,"0")).join("");check(h===PINS[path],"Wrong source asset");return b}
function canvas(w,h,opaque=false){const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d",{alpha:!opaque});check(g,"Canvas source unavailable");g.lineCap=g.lineJoin="round";if(opaque){g.fillStyle="#172c38";g.fillRect(0,0,w,h)}return {c,g}}
const rgba=(g,w,h)=>encode(g.getImageData(0,0,w,h).data);
function setupReference(stage,reduce,random){
 let g=null,screen=null,now=0;
 reference({registerSprite(id,l,b,p){if(id==="mountain-screen")screen=p},registerAddition(){},getContext:()=>g,stage,motion:{checked:true},reduce,clockNow:()=>now*1000,contact(){},groundStain(){},halo:(...a)=>paintRadialHalo(g,...a),...Object.fromEntries(["oval","path","ramp"].map(k=>[k,(...a)=>worldPaintHelpers(g)[k](...a)]))});
 check(screen,"Original CRT source unavailable");
 return {paint(ctx,t,state){g=ctx;now=t;stage.dataset.loungeWii=state?.playing?"playing":"idle";stage.wiiBootAt=state?.bootAt==null?null:state.bootAt*1000;stage.wiiStartedAt=state?state.readyAt*1000:null;const r=Math.random;Math.random=random;try{screen(reduce.matches?0:t)}finally{Math.random=r}},
 shot(t){const r=Math.random;Math.random=random;try{return stage.wiiShot?.(t*1000)}finally{Math.random=r}}};
}
function readGpu(gl,w,h){const a=new Uint8Array(w*h*4),b=new Uint8Array(a.length);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a);for(let y=0;y<h;y++)b.set(a.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);return encode(b)}
function renderGpu(gl,bridge,d,opaque=false,projected=false){
 const w=projected?110:55,h=projected?100:50,scale=projected?2:1;
 gl.viewport(0,0,w,h);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 gl.clearColor(opaque?23/255:0,opaque?44/255:0,opaque?56/255:0,opaque?1:0);gl.clear(gl.COLOR_BUFFER_BIT);
 if(projected){gl.enable(gl.SCISSOR_TEST);gl.scissor(6,6,w-12,h-12)}
 bridge.sample(d,[scale,scale,-239*scale,-386*scale],w,h);gl.disable(gl.SCISSOR_TEST);
 check(gl.getError()===gl.NO_ERROR,"GPU CRT draw error");return readGpu(gl,w,h);
}
async function start(){
 const map=JSON.parse(new TextDecoder().decode(await bytes("world.json"))),masks={};for(const k of ["mountain-screen","lounge-wii-console","media-console"])masks[k]=new Uint8Array(await bytes(k+"-hit.bin"));
 const sets=[],cases=[];
 for(const still of [false,true]){
  const reduce={matches:still},a={dataset:{loungeTv:"off"}},b={dataset:{loungeTv:"off"}},ref=setupReference(a,reduce,rng(42)),A=createLoungeCat([429,365,58,30]),B=createLoungeCat([429,365,58,30]);
  let wake=0,toggles=0,detach=0;
  const controls={setLoungeTv(on){b.dataset.loungeTv=on?"on":"off";wake++},toggleLoungeTv(){b.dataset.loungeTv=b.dataset.loungeTv==="off"?"on":"off";toggles++},tvBox:[227,381,293,440],leftSpeaker:[207,409,237,453],rightSpeaker:[293,394,312,437],playGuitarRiff(){throw Error("Audio excluded from source fixture")}};
  const provider=createNativeLoungeMediaProvider({map,masks,stage:b,controls,lounge:B,reduce,detachDesk(){detach++},shotRandom:rng(42),screenMode:"bounded-crt"});
  const gpu=document.createElement("canvas");gpu.width=110;gpu.height=100;
  const gl=gpu.getContext("webgl2",{alpha:true,premultipliedAlpha:true,antialias:false,preserveDrawingBuffer:true,depth:false,stencil:false});
  check(gl,"WebGL2 unavailable");const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):"unknown";
  check(/swiftshader|software/i.test(renderer),"Software correctness-only renderer required");
  let hidden=false;const bridge=createBoundedCrtTextureBridge(gl,{hidden:()=>hidden});
  const switchState=(v)=>{a.dataset.loungeTv=v;check(provider.activate({x:260,y:405,unit:1,owner:"tv-power",heading:.38,time:v==="on"?.1:.7,visible:true,trusted:true,primary:true}),"Native TV hit failed")};
  sets.push({still,a,b,ref,A,B,provider,bridge,gl,renderer,switchState,controlsRead:()=>({wake,toggles,detach}),setHidden(v){hidden=v}});
  for(const t of [0,.1,.2,.7])cases.push({still,time:t,mode:t===0||t===.7?"off":"fire"});
  const ts=[1,1.2,1.5999,1.6,1.87999,1.88,2.06,2.63999,2.64,2.88,3.25999,3.26];
  for(let shot=0;shot<7;shot++)for(const frac of [0,.13,.3,.65,.78,.99])ts.push(3.27+4.4*(shot+frac));
  for(const t of ts)cases.push({still,time:t,mode:"wii"});
 }
 let last=-1;
 function capture(index){
  check(index===last+1,"Native source cases require sequential controller time");last=index;const c=cases[index],s=sets.find(x=>x.still===c.still),t=c.time;
  if(t===.1)s.switchState("on");if(t===.7)s.switchState("off");
  if(t===1){
   const args={x:258,y:463,unit:1,owner:"lounge-wii-console",heading:.38,time:1,visible:true,trusted:true,primary:true};
   check(!s.provider.activate({...args,trusted:false})&&!s.provider.activate({...args,owner:"wrong"})&&!s.provider.activate({...args,x:0,y:0}),"Counterfeit Wii input accepted");
   check(s.provider.activate(args)&&s.A.startWii([258,463],.38,1,c.still),"Original Wii click failed");s.a.dataset.loungeTv="on";
  }
  const pose=s.A.update(t),pose2=s.B.update(t),state=s.A.wiiState(t);check(same(state,s.B.wiiState(t))&&same(pose,pose2),"Native pose altered");
  const direct=canvas(W,H),opaque=canvas(W,H,true);s.ref.paint(direct.g,t,state);s.ref.paint(opaque.g,t,state);
  const d=s.provider.update({time:t});check(d.kind==="native-crt-raster","Wrong CRT descriptor");const prior=s.bridge.snapshot();
  check(s.bridge.prepare(d),"CRT source upload failed");const first=s.bridge.snapshot();
  check(s.provider.update({time:t})===d&&s.bridge.prepare(d),"CRT revision reuse failed");const warm=s.bridge.snapshot();check(warm.uploads===first.uploads,"Duplicate revision uploaded");
  const raw=renderGpu(s.gl,s.bridge,d),gpuOpaque=renderGpu(s.gl,s.bridge,d,true),snap=s.provider.snapshot();
  if(snap.shot)check(same(snap.shot,s.ref.shot(t)),"Original shot result diverged");
  let props=null;if(pose?.wii){
   const o=canvas(96,96),p=canvas(96,96);
   for(const g of [o.g,p.g]){g.translate(48-pose.point[0],60-pose.point[1]);g.translate(...pose.point);g.scale(...pose.scale);g.translate(-pose.point[0],-pose.point[1])}
   referenceProps(o.g,pose,t,c.still);candidateProps(p.g,pose2,t,c.still);props={reference:rgba(o.g,96,96),candidate:rgba(p.g,96,96),commands:s.provider.props(pose2,t).length};
  }
  let projected=null;if(t===.2||t===3.26||Math.abs(t-16.47)<1e-6){
   const dest=canvas(110,100,true);dest.g.save();dest.g.beginPath();dest.g.rect(6,6,98,88);dest.g.clip();dest.g.drawImage(direct.c,0,0,110,100);dest.g.restore();
   projected={reference:rgba(dest.g,110,100),gpu:renderGpu(s.gl,s.bridge,d,true,true)};
  }
  return {case:c,reference:rgba(direct.g,W,H),referenceOpaque:rgba(opaque.g,W,H),gpuPremul:raw,gpuOpaque,props,projected,state:snap,control:s.controlsRead(),before:prior,after:warm,bridge:s.bridge.snapshot()};
 }
 function finish(){
  check(last===cases.length-1,"Missing source phase");
  return sets.map(s=>{
   const before=s.bridge.snapshot();s.setHidden(true);check(s.provider.update({time:35,visible:false})===null&&!s.bridge.prepare(null),"Hidden CRT did not park");const hidden=s.bridge.snapshot();check(hidden.residentCpuPixels===0&&hidden.residentGpuPixels===0&&hidden.uploads===before.uploads,"Hidden CRT retained pixels");
   s.setHidden(false);s.A.update(35.1);s.B.update(35.1);const d=s.provider.update({time:35.1});check(s.bridge.prepare(d),"CRT return failed");const after=s.bridge.snapshot();check(after.uploads===before.uploads+1,"CRT return must refresh exactly once");s.bridge.dispose();
   return {still:s.still,renderer:s.renderer,before,hidden,after,closed:s.bridge.snapshot(),control:s.controlsRead()};
  });
 }
 window.__crtOracle=Object.freeze({ready:true,fixtureOnly:true,softwareCorrectnessOnly:true,physicalPerformanceVerified:false,dpr:devicePixelRatio,cases,capture,finish});
 document.querySelector("#status").textContent="Original CRT source oracle ready";
}
start().catch(e=>{window.__crtOracleError=String(e);document.querySelector("#status").textContent="HOLD "+String(e);console.error(e)});
