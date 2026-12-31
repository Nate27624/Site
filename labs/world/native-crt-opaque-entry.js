// Actual Chromium isolated native source + bounded GPU CRT bridge fixture.
// No runtime release, no performance qualification, no external media/audio.
import {registerLoungeMedia as reference} from "../../src/rooms/lounge/media-reference.js";
import {createNativeLoungeMediaProvider} from "./native-lounge-media-provider.js";
import {createLoungeCat} from "./lounge-cat.js";
import {paintWiiProps as referenceProps} from "./wii-props-reference.js";
import {paintWiiProps as candidateProps} from "./wii-props.js";
import {createBoundedCrtTextureBridge} from "./gpu-crt-texture-bridge.js";
import {CRT_OPAQUE_SUPPORT_ROWS,CRT_BACKING_PIN} from "./crt-opaque-backing.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {NATIVE_TARGET_VERTEX,NATIVE_TARGET_FRAGMENT} from "./gpu-native-target-owner.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
const q=new URLSearchParams(location.search);
if(q.get("fixture")!=="1"||q.get("correctnessOnly")!=="1"||q.get("debug")!=="1"||location.protocol!=="http:"||!["127.0.0.1","localhost","[::1]"].includes(location.hostname))throw Error("Loopback-only CRT oracle");
const base=new URL("./",location.href),W=55,H=50;
const PLATES=["base-0","base-consolidated-0","pond-0","pond-1","house-consolidated-1","house-3","sofa-0","table-consolidated-2"];
const PINS={
 "base-0.webp":"175653637141293cbd594b7236ef267de7fea0119053b67f222f82c6eb08aaf1",
 "base-consolidated-0.webp":"9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3",
 "pond-0.webp":"a3ed2bce1a9f88876223cf6c95c4ebf17c9c366a21121aedd97607c1e764d364",
 "pond-1.webp":"de6b19e1c61a4b9e6d6491a155677f6586d7222b3b67249213c11e9b1a38d74d",
 "house-consolidated-1.webp":"1d1e04c6f163a50a66638e02435770e0f17653b62ac00737431817693a101ca1",
 "house-3.webp":"86e9c2f7e845f7bc9c631dcdca47fa2d7f78b7e475ce9dedd2b28f8f681033b7",
 "sofa-0.webp":"b66004a172ef105c6df14874469a8a8e9a4404a628acdc73ff83fdb6cc7cba6a",
 "table-consolidated-2.webp":"7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425",
 "world.json":"2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",
 "mountain-screen-hit.bin":"350d2fc3e62abbdb292c11fa39dc819d08dcd2150b909f71b362521e90ee8f23",
 "lounge-wii-console-hit.bin":"778f9d3160471c89a342d0a71273206d03e2fa6c2c2fba35be98fe30f3927af6",
 "media-console-hit.bin":"fbe2d0bd2305cad065eedc9f6cbfb2b4d35ed1ec48d814b5b4b3f41d592ce7e2"
};
const check=(x,m)=>{if(!x)throw Error(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const encode=b=>{let s="";for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)};
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
async function bytes(path){const u=new URL(path,base),r=await fetch(u,{cache:"no-store"});check(u.origin===location.origin&&r.ok,"Missing pinned source");const b=await r.arrayBuffer(),h=[...new Uint8Array(await crypto.subtle.digest("SHA-256",b))].map(v=>v.toString(16).padStart(2,"0")).join("");check(h===PINS[path],"Wrong source asset");return b}
function canvas(w,h,opaque=false){const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d",{alpha:!opaque});check(g,"Canvas source unavailable");g.lineCap=g.lineJoin="round";return {c,g}}
const rgba=(g,w,h)=>encode(g.getImageData(0,0,w,h).data);
function setupReference(stage,reduce,random){
 let g=null,screen=null,now=0;
 reference({registerSprite(id,l,b,p){if(id==="mountain-screen")screen=p},registerAddition(){},getContext:()=>g,stage,motion:{checked:true},reduce,clockNow:()=>now*1000,contact(){},groundStain(){},halo:(...a)=>paintRadialHalo(g,...a),...Object.fromEntries(["oval","path","ramp"].map(k=>[k,(...a)=>worldPaintHelpers(g)[k](...a)]))});
 check(screen,"Original CRT source unavailable");
 return {paint(ctx,t,state){g=ctx;now=t;stage.dataset.loungeWii=state?.playing?"playing":"idle";stage.wiiBootAt=state?.bootAt==null?null:state.bootAt*1000;stage.wiiStartedAt=state?state.readyAt*1000:null;const r=Math.random;Math.random=random;try{screen(reduce.matches?0:t)}finally{Math.random=r}},
 shot(t){const r=Math.random;Math.random=random;try{return stage.wiiShot?.(t*1000)}finally{Math.random=r}}};
}
function readGpu(gl,w,h){const a=new Uint8Array(w*h*4),b=new Uint8Array(a.length);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a);for(let y=0;y<h;y++)b.set(a.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);return encode(b)}
function renderGpu(gl,bridge,d,backing=null,projected=false,sampler=null){
 const w=projected?110:55,h=projected?100:50,scale=projected?2:1;
 gl.viewport(0,0,w,h);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);if(backing)sampler.draw(backing.c,w,h);
 bridge.sample(d,[scale,scale,-239*scale,-386*scale],w,h);gl.disable(gl.SCISSOR_TEST);
 check(gl.getError()===gl.NO_ERROR,"GPU CRT draw error");return readGpu(gl,w,h);
}
async function image(path){const b=await bytes(path),u=URL.createObjectURL(new Blob([b],{type:"image/webp"})),im=new Image();try{im.src=u;await im.decode();return im}finally{URL.revokeObjectURL(u)}}
function backingSampler(gl){
 const program=createSceneProgram(gl,NATIVE_TARGET_VERTEX,NATIVE_TARGET_FRAGMENT),vao=gl.createVertexArray(),tex=gl.createTexture();
 check(program&&vao&&tex,"Fixture background sampler unavailable");
 const keys=["uSize","uOrigin","uDx","uDy","uParentOrigin","uParentDx","uParentDy","uTarget","uSource","uTargetSize","uAlpha","uParentClip"],u=Object.fromEntries(keys.map(k=>[k,gl.getUniformLocation(program,k)]));
 return {draw(c,w,h){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c)}finally{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)}
  for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST);
  for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
  gl.useProgram(program);gl.bindVertexArray(vao);gl.uniform1i(u.uTarget,0);gl.uniform2f(u.uSize,w,h);gl.uniform2f(u.uOrigin,0,0);gl.uniform2f(u.uDx,w,0);gl.uniform2f(u.uDy,0,h);gl.uniform2f(u.uParentOrigin,0,0);gl.uniform2f(u.uParentDx,1,0);gl.uniform2f(u.uParentDy,0,1);gl.uniform4fv(u.uSource,[0,0,w,h]);gl.uniform2f(u.uTargetSize,w,h);gl.uniform1f(u.uAlpha,1);gl.uniform1i(u.uParentClip,0);gl.drawArrays(gl.TRIANGLES,0,6)
 },dispose(){gl.deleteTexture(tex);gl.deleteVertexArray(vao);gl.deleteProgram(program)}};
}
async function start(){
 const map=JSON.parse(new TextDecoder().decode(await bytes("world.json"))),masks={};for(const k of ["mountain-screen","lounge-wii-console","media-console"])masks[k]=new Uint8Array(await bytes(k+"-hit.bin"));
 const images=Object.fromEntries(await Promise.all(PLATES.map(async n=>[n,await image(n+".webp")])));
 const ordered=[];let found=false;for(const band of ["base","pond","house","sofa","table","rails"]){for(const s of map.painterBands[band]){if(s.effect==="mountain-screen"){found=true;break}if(s.plate)ordered.push(s.plate)}if(found)break}
 check(found&&same(ordered,PLATES),"Original CRT predecessor ordering changed");
 const rects=Object.fromEntries(map.layers.map(([n,l,t,r,b])=>[n,[l/1.5-28-239,t/1.5-53-386,(r-l)/1.5,(b-t)/1.5]]));
 check(same(rects["table-consolidated-2"],CRT_BACKING_PIN.localRect),"Original source projection changed");
 function paintPrior(g,scale=1,altered=false){
  g.save();g.scale(scale,scale);for(const n of ordered){
   // Adversarial test only: before last original table plate, insert an
   // existing authored base image at changed neighboring offset. The exact
   // opaque table pixels on CRT support must remain unaffected.
   if(altered&&n==="table-consolidated-2")g.drawImage(images["base-consolidated-0"],160,140,100,100,0,0,W,H);
   g.drawImage(images[n],...rects[n]);
  }g.restore();
 }
 const prior=canvas(W,H,true);paintPrior(prior.g);
 const table=canvas(W,H);table.g.drawImage(images["table-consolidated-2"],...rects["table-consolidated-2"]);
 const tp=table.g.getImageData(0,0,W,H).data;let support=0,bad=0;
 for(let y=0;y<H;y++){const [l,r]=CRT_OPAQUE_SUPPORT_ROWS[y];for(let x=l;x<r;x++){support++;if(tp[(y*W+x)*4+3]!==255)bad++}}
 check(support===1726&&bad===0,"Original native local backing not opaque on actual support");
 const fullTable=canvas(1793,957);fullTable.g.drawImage(images["table-consolidated-2"],0,0);const ta=fullTable.g.getImageData(0,0,1793,957).data;let guardBad=0;
 for(let y=0;y<H;y++){const [l,r]=CRT_OPAQUE_SUPPORT_ROWS[y];for(let x=l;x<r;x++){const sx=Math.floor((x+.5+239+28)*1.5-159-.5),sy=Math.floor((y+.5+386+53)*1.5-219-.5);let ok=true;for(let yy=sy-1;yy<=sy+2;yy++)for(let xx=sx-1;xx<=sx+2;xx++)if(ta[(yy*1793+xx)*4+3]!==255)ok=false;if(!ok)guardBad++}}
 check(guardBad===0,"Original source texel opacity guard failed");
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
  let hidden=false;const sampler=backingSampler(gl),bridge=createBoundedCrtTextureBridge(gl,{hidden:()=>hidden,opaqueBacking:{key:CRT_BACKING_PIN.key,sha256:CRT_BACKING_PIN.sha256,image:images[CRT_BACKING_PIN.key]}});
  const switchState=(v)=>{a.dataset.loungeTv=v;check(provider.activate({x:260,y:405,unit:1,owner:"tv-power",heading:.38,time:v==="on"?.1:.7,visible:true,trusted:true,primary:true}),"Native TV hit failed")};
  sets.push({still,a,b,ref,A,B,provider,bridge,gl,renderer,sampler,switchState,controlsRead:()=>({wake,toggles,detach}),setHidden(v){hidden=v}});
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
  const direct=canvas(W,H),opaque=canvas(W,H,true),backing=canvas(W,H,true);paintPrior(opaque.g);paintPrior(backing.g);s.ref.paint(direct.g,t,state);s.ref.paint(opaque.g,t,state);
  const d=s.provider.update({time:t});check(d.kind==="native-crt-raster","Wrong CRT descriptor");const prior=s.bridge.snapshot();
  check(s.bridge.prepare(d),"CRT source upload failed");const first=s.bridge.snapshot();
  check(s.provider.update({time:t})===d&&s.bridge.prepare(d),"CRT revision reuse failed");const warm=s.bridge.snapshot();check(warm.uploads===first.uploads,"Duplicate revision uploaded");
  const raw=renderGpu(s.gl,s.bridge,d),gpuOpaque=renderGpu(s.gl,s.bridge,d,backing,false,s.sampler),snap=s.provider.snapshot();
  if(snap.shot)check(same(snap.shot,s.ref.shot(t)),"Original shot result diverged");
  let props=null;if(pose?.wii){
   const o=canvas(96,96),p=canvas(96,96);
   for(const g of [o.g,p.g]){g.translate(48-pose.point[0],60-pose.point[1]);g.translate(...pose.point);g.scale(...pose.scale);g.translate(-pose.point[0],-pose.point[1])}
   referenceProps(o.g,pose,t,c.still);candidateProps(p.g,pose2,t,c.still);props={reference:rgba(o.g,96,96),candidate:rgba(p.g,96,96),commands:s.provider.props(pose2,t).length};
  }
  let projected=null;if(t===.2||t===3.26||Math.abs(t-16.47)<1e-6){
   const dest=canvas(110,100,true),b2=canvas(110,100,true),source2=canvas(110,100);paintPrior(dest.g,2);paintPrior(b2.g,2);dest.g.scale(2,2);source2.g.scale(2,2);s.ref.paint(dest.g,t,state);s.ref.paint(source2.g,t,state);
   projected={reference:rgba(dest.g,110,100),backing:rgba(b2.g,110,100),support:rgba(source2.g,110,100),gpu:renderGpu(s.gl,s.bridge,d,b2,true,s.sampler),gpuRaw:renderGpu(s.gl,s.bridge,d,null,true)};
  }
  let altered=null;if(t===.2||t===3.26){const dest=canvas(W,H,true),ab=canvas(W,H,true);paintPrior(dest.g,1,true);paintPrior(ab.g,1,true);s.ref.paint(dest.g,t,state);altered={reference:rgba(dest.g,W,H),backing:rgba(ab.g,W,H),gpu:renderGpu(s.gl,s.bridge,d,ab,false,s.sampler)}}
  return {case:c,reference:rgba(direct.g,W,H),referenceOpaque:rgba(opaque.g,W,H),backing:rgba(backing.g,W,H),gpuPremul:raw,gpuOpaque,props,projected,altered,state:snap,control:s.controlsRead(),before:prior,after:warm,bridge:s.bridge.snapshot()};
 }
 function finish(){
  check(last===cases.length-1,"Missing source phase");
  return sets.map(s=>{
   const before=s.bridge.snapshot();s.setHidden(true);check(s.provider.update({time:35,visible:false})===null&&!s.bridge.prepare(null),"Hidden CRT did not park");const hidden=s.bridge.snapshot();check(hidden.residentCpuPixels===0&&hidden.residentGpuPixels===0&&hidden.uploads===before.uploads,"Hidden CRT retained pixels");
   s.setHidden(false);s.A.update(35.1);s.B.update(35.1);const d=s.provider.update({time:35.1});check(s.bridge.prepare(d),"CRT return failed");const after=s.bridge.snapshot();check(after.uploads===before.uploads+1,"CRT return must refresh exactly once");s.bridge.dispose();s.sampler.dispose();
   return {still:s.still,renderer:s.renderer,before,hidden,after,closed:s.bridge.snapshot(),control:s.controlsRead()};
  });
 }
 window.__crtOracle=Object.freeze({ready:true,fixtureOnly:true,softwareCorrectnessOnly:true,physicalPerformanceVerified:false,dpr:devicePixelRatio,cases,capture,finish,backingProof:{support,bad,guardBad,ordered,tableLocalRect:rects["table-consolidated-2"],tableAlpha:rgba(table.g,W,H),prior:rgba(prior.g,W,H)}});
 document.querySelector("#status").textContent="Original CRT source oracle ready";
}
start().catch(e=>{window.__crtOracleError=String(e);document.querySelector("#status").textContent="HOLD "+String(e);console.error(e)});
