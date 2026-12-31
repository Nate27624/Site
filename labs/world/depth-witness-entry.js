// Test-only cropped static furniture witness. No full-room or performance claim.
import {createOrderedGpuBackend} from "./gpu-packed-backend.js";
import {prepareDepthOcclusion,createDepthPainter,activeDepth,fillDepthImage,depthScratchRect} from "./depth-occlusion.js";
import {createWorldDrive,createFloorClip,paintDriveAvatar,paintDriveShadow} from "./player-drive.js";
import {createPlayerHeading,playerBounds} from "./player-atlas.js";
import {painterSlots} from "./painter-slots.js";
import {spriteTokens,createSpriteRecorder} from "./gpu-command-stream.js";
import {kitchenAvatarBand} from "./kitchen-gpu-scene.js";
import {monitorBox} from "./monitor-motion.js";
export {prepareDepthOcclusion};
const SOURCE="c75cf3221d10c9365889d8c5d1638bd71c513ec4",MAP_SHA="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",DEPTH_SHA="86c5357a47123dcaf132b53c50d663650f62072191b44ccd94bed19064578e25";
const FULL=[1.206186104263341,1.2053364269141533,198.94293793503476,63.8828306264501],UNIT=791/862,SKY_SCALE=Math.max(1536/1344,791/756)/UNIT;
const ART=Object.freeze({
 sky:["../assets/layered/sky.webp",1344,756,"89d1d7d6e8ba25e8a73052bad11d002be57f082e218da30ea29bf5a7821e2458"],
 "base-0":["base-0.webp",1990,276,"175653637141293cbd594b7236ef267de7fea0119053b67f222f82c6eb08aaf1"],
 "pond-0":["pond-0.webp",647,366,"a3ed2bce1a9f88876223cf6c95c4ebf17c9c366a21121aedd97607c1e764d364"],
 "pond-1":["pond-1.webp",255,391,"de6b19e1c61a4b9e6d6491a155677f6586d7222b3b67249213c11e9b1a38d74d"],
 "house-3":["house-3.webp",956,650,"86e9c2f7e845f7bc9c631dcdca47fa2d7f78b7e475ce9dedd2b28f8f681033b7"],
 "sofa-0":["sofa-0.webp",534,200,"b66004a172ef105c6df14874469a8a8e9a4404a628acdc73ff83fdb6cc7cba6a"],
 "rails-0":["rails-0.webp",423,360,"b62d619fc3b5e0912131728b8fe89404e926d4fb8becb3ce6ed7f4e4b79bf061"],
 "base-consolidated-0":["base-consolidated-0.webp",1997,1240,"9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3"],
 "house-consolidated-1":["house-consolidated-1.webp",1156,817,"1d1e04c6f163a50a66638e02435770e0f17653b62ac00737431817693a101ca1"],
 "table-consolidated-2":["table-consolidated-2.webp",1793,957,"7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425"],
 playerCompact:["player-compact.webp",1536,715,"d7d1c69c335ebcbf88492f5157c69a919bb04028404efef59608b16ce9994c4f"]
});
// Each crop is disjoint from every unsupported dynamic effect. Full original
// c75 static plate layer order plus exact original body/shadow paint only.
export const DEPTH_CASES=Object.freeze({
 lounge:{roi:[595,390,685,493],points:[[632,435],[632,450],[638,459.375],[645,459.375],[645,465],[632,459.375]],times:[0,30,60,90,120,150]},
 crystal:{roi:[1142,397,1256,509],points:[[1182.5,445],[1182.5,474.625],[1197.75,474.625],[1219.125,474.625],[1219.125,480],[1182.5,470]],times:[0,30,60,90,120,150]}
});
const intersects=(a,b)=>a[0]<b[0]+b[2]&&a[2]>b[0]&&a[1]<b[1]+b[3]&&a[3]>b[1],inside=(q,b)=>q.filter((_,i)=>i%2===0).every(x=>x>=b[0]&&x<=b[2])&&q.filter((_,i)=>i%2===1).every(y=>y>=b[1]&&y<=b[3]);
function backing(caseName){
 const [l,t,r,b]=DEPTH_CASES[caseName].roi,[sx,sy,ox,oy]=FULL;
 const box=[Math.floor(l*sx+ox),Math.floor(t*sy+oy),Math.ceil(r*sx+ox),Math.ceil(b*sy+oy)],width=box[2]-box[0],height=box[3]-box[1];
 const project=[sx,sy,ox-box[0],oy-box[1]],support=[(box[0]-ox)/sx,(box[1]-oy)/sy,(box[2]-ox)/sx,(box[3]-oy)/sy];
 if(box[0]<0||box[1]<0||box[2]>2019||box[3]>1039)throw Error("Crop outside backing");
 return {box,width,height,project,support};
}
export function depthWitnessGeometry(map,caseName){
 const {support,...projection}=backing(caseName),bands=painterSlots(map);
 const effects=Object.values(bands).flatMap(a=>a.filter(s=>s.effect).map(s=>[s.effect,map.boxes[s.effect]]));
 // Non-slot dynamic native painters, original authored supports. Pond petals
 // are deliberately conservatively bounded to left-side world; monitor is
 // the exact authored monitor box. No omitted effect may enter this crop.
 effects.push(["blossom-sway",map.boxes["blossom-sway"]],["water-flow",map.boxes["water-flow"]],["reading-lamp",map.boxes["reading-lamp"]],["pond-petals conservative",[0,0,500,900]],["desk-monitors",monitorBox]);
 for(const [id,box] of effects)if(!box||intersects(support,box))throw Error("Unported non-static effect intersects depth crop: "+id);
 const rects=Object.fromEntries(map.layers.map(([n,l,t,r,b])=>[n,[l/1.5-28,t/1.5-53,(r-l)/1.5,(b-t)/1.5]]));
 const keys=["sky"];for(const slots of Object.values(bands))for(const s of slots)if(s.plate&&intersects(support,rects[s.plate]))keys.push(s.plate);keys.push("playerCompact");
 if(new Set(keys).size!==keys.length||keys.some(k=>!ART[k]))throw Error("Unexpected authored plate set");
 return {...projection,support,bands,rects,keys};
}
function assertPhysical(gl){
 if(!gl||gl.isContextLost())throw Error("HOLD: no live WebGL2 context");const ext=gl.getExtension("WEBGL_debug_renderer_info");if(!ext)throw Error("HOLD: GPU identity unavailable");
 const renderer=String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)),vendor=String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL)),s=renderer+" "+vendor;
 if(!renderer||/(^|\W)(warp|swiftshader|llvmpipe|softpipe|software|basic render driver|virtualbox|svga3d|virgl)(\W|$)/i.test(s))throw Error("HOLD: software or virtual renderer: "+renderer);
 if(!/(intel|nvidia|amd|radeon|apple|adreno|mali|powervr|tegra|qualcomm|arc|geforce)/i.test(s))throw Error("HOLD: unrecognized GPU: "+renderer);
 return {renderer,vendor,physicalCandidate:true};
}
function preflight(canvas,correctnessOnly){
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:!correctnessOnly});
 let witness;try{witness=assertPhysical(gl);}catch(e){if(!correctnessOnly||!gl)throw e;witness={physicalCandidate:false,correctnessOnly:true,reason:String(e)};}
 return {ok:true,gl,...witness};
}
async function bytes(url,sha){
 const r=await fetch(new URL(url,location.href),{cache:"no-store"});if(!r.ok)throw Error(url+" "+r.status);const b=await r.arrayBuffer(),h=[...new Uint8Array(await crypto.subtle.digest("SHA-256",b))].map(v=>v.toString(16).padStart(2,"0")).join("");if(h!==sha)throw Error("Unpinned "+url);return b;
}
async function image(key){
 const [url,w,h,sha]=ART[key],b=await bytes(url,sha),u=URL.createObjectURL(new Blob([b],{type:"image/webp"})),im=new Image();
 try{im.src=u;await im.decode();if(im.naturalWidth!==w||im.naturalHeight!==h)throw Error("Image dimensions");return im;}finally{URL.revokeObjectURL(u);}
}
export function createDepthWitnessReplay(map,caseName,still,depthData){
 const spec=DEPTH_CASES[caseName],geom=depthWitnessGeometry(map,caseName),drive=createWorldDrive(map),heading=createPlayerHeading();let frame=-1,point=null,state=null,locatorMaskKey=null;
 function step(n){if(!Number.isInteger(n)||n<frame||n>179)throw Error("Invalid witness step");
  while(frame<n){frame++;const i=spec.times.indexOf(frame),t=frame/60;if(i>=0){const next=spec.points[i];if(point)heading.steer(next[0]-point[0],next[1]-point[1]);point=next.slice();}heading.step(frame?1/60:0,!still);
   const pose=drive.update(point,t,UNIT,!still),bounds=playerBounds(point),[l,y,w,h]=bounds;
   if(!inside([l,y,l+w,y,l+w,y+h,l,y+h],geom.support))throw Error("Avatar escaped depth support");
   if(pose.shadow){const s=pose.shadow,r=17*(1+s.dist/180)+2,ry=r*.4+.5;if(!inside([s.x-r,s.y-ry,s.x+r,s.y+ry],geom.support))throw Error("Shadow escaped depth support");}
   const band=kitchenAvatarBand(map,point);
   if(!["front","rails","sofa","table","tree"].includes(band))throw Error("Unknown avatar band");
   // Native tree/sofa/table locator is skipped only when original alpha
   // painter applied a mask. Verify that actual condition before using crop.
   if(["sofa","table","tree"].includes(band)&&locatorMaskKey!==point.join(",")){
    if(!depthData)throw Error("Depth data required for locator-band proof");
    const P=geom.project,pr={scaleX:P[0],scaleY:P[1],offsetX:P[2],offsetY:P[3],unit:UNIT},active=activeDepth(depthData,point,UNIT),[originX,originY,w,h]=depthScratchRect(point,pr);
    const im={width:w,height:h,data:new Uint8ClampedArray(w*h*4)},mask=fillDepthImage(im,active,point,{...pr,originX,originY});
    if(!mask.maskedPixels)throw Error("Unported native locator fallback at "+band);
    locatorMaskKey=point.join(",");
   }
   state={frame,t,still,point:point.slice(),heading:heading.angle,drive:pose,band};
  }return state;
 }
 return {step,geom,drive,state:()=>state};
}
async function main(){
 const q=new URLSearchParams(location.search),fixture=q.get("fixture")==="1",backend=q.get("backend"),caseName=q.get("scene"),still=q.get("reduced")==="1",correctnessOnly=q.get("correctnessOnly")==="1";
 if(!fixture||!["canvas","raw"].includes(backend)||!DEPTH_CASES[caseName])throw Error("Explicit scoped test fixture required");
 if(correctnessOnly&&!["127.0.0.1","localhost","[::1]"].includes(location.hostname))throw Error("Software correctness only on loopback");
 const canvas=document.querySelector("#stage"),checked=backend==="raw"?preflight(canvas,correctnessOnly):null;
 const [mb,db]=await Promise.all([bytes("world.json",MAP_SHA),bytes("world-depth-alpha.bin",DEPTH_SHA)]),map=JSON.parse(new TextDecoder().decode(mb)),depthData=prepareDepthOcclusion(map.depthOcclusion,new Uint8Array(db)),replay=createDepthWitnessReplay(map,caseName,still,depthData),G=replay.geom,P=G.project;
 canvas.width=G.width;canvas.height=G.height;canvas.style.width=G.width+"px";canvas.style.height=G.height+"px";
 const images=Object.fromEntries(await Promise.all(G.keys.map(async k=>[k,await image(k)]))),sizes=Object.fromEntries(G.keys.map(k=>[k,ART[k].slice(1,3)])),tokens=spriteTokens(sizes),bodyRecorder=createSpriteRecorder(tokens),rec=createSpriteRecorder(tokens),gpuSprites={...tokens},canvasSprites={...images};
 for(const k of ["headings","seated"]){gpuSprites[k]={atlas:tokens.playerCompact,compactEntries:map.playerCompact.entries[k]};canvasSprites[k]={atlas:images.playerCompact,compactEntries:map.playerCompact.entries[k]};}
 const gpu=checked?createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>checked,depthData,maxCommands:64,hidden:()=>document.hidden}):null;
 if(gpu&&!gpu.ok)throw Error(gpu.reason);
 const ctx=gpu?null:canvas.getContext("2d",{alpha:false}),nativePainter=ctx?createDepthPainter(depthData):null;
 const floor={polygons:replay.drive.surfaces.map(([,v])=>v)},nativeFloor=ctx?createFloorClip(replay.drive.surfaces):null;
 const sky=[672-672*SKY_SCALE,378-378*SKY_SCALE,1344*SKY_SCALE,756*SKY_SCALE],projection={scaleX:P[0],scaleY:P[1],offsetX:P[2],offsetY:P[3],unit:UNIT};
 const order=["base","tree","pond","house","sofa","table","rails","front"];
 let current=null,lastCommands=null,lastReference=null;
 function build(mode){
  const state=current,point=state.point,t=state.t;
  function avatar(band){
   if(mode==="background"||band!==state.band)return;
   if(state.drive.shadow)paintDriveShadow(rec,state.drive.shadow,floor);
   if(mode==="shadow-only")return;
   const paint=g=>paintDriveAvatar(g,gpuSprites,point,state.heading,t,!still,state.drive);
   if(mode==="masked"){paint(bodyRecorder);rec.appendAvatarGroup({kind:"avatar-depth",point:point.slice(),unit:UNIT,multi:state.drive.extension>.001,flags:{skipDesk:false,skipBag:false},commands:bodyRecorder.finish()});}
   else paint(rec);
  }
  function slots(n){for(const s of G.bands[n]??[])if(s.plate&&images[s.plate])rec.drawImage(tokens[s.plate],...G.rects[s.plate]);}
  rec.drawImage(tokens.sky,...sky);
  for(const band of order){if(band==="base"||band==="pond"||band==="house")slots(band);else{avatar(band);slots(band);}}
  return rec.finish();
 }
 function canvasPaint(mode){
  const state=current,point=state.point,t=state.t;ctx.resetTransform();ctx.fillStyle="#101829";ctx.fillRect(0,0,G.width,G.height);ctx.setTransform(P[0],0,0,P[1],P[2],P[3]);
  function avatar(band){if(mode==="background"||band!==state.band)return;if(state.drive.shadow)paintDriveShadow(ctx,state.drive.shadow,nativeFloor);
   if(mode==="shadow-only")return;
   const paint=g=>paintDriveAvatar(g,canvasSprites,point,state.heading,t,!still,state.drive);
   if(mode!=="masked"||!nativePainter.draw(ctx,point,projection,paint,state.drive.extension>.001))paint(ctx);
  }
  function slots(n){for(const s of G.bands[n]??[])if(s.plate&&images[s.plate])ctx.drawImage(images[s.plate],...G.rects[s.plate]);}
  ctx.drawImage(images.sky,...sky);
  for(const band of order){if(band==="base"||band==="pond"||band==="house")slots(band);else{avatar(band);slots(band);}}
 }
 function draw(mode){
  if(!["masked","unmasked","background","shadow-only"].includes(mode)||!current)throw Error("Invalid depth capture mode");
  lastCommands=build(mode);if(gpu){if(!gpu.draw(lastCommands,P,[[0,0,G.width,G.height]]))throw Error("Raw depth draw failed");}else canvasPaint(mode);
 }
 function reference(){
  const point=current.point,active=activeDepth(depthData,point,UNIT),rect=depthScratchRect(point,projection),[originX,originY,w,h]=rect;
  const im={width:w,height:h,data:new Uint8ClampedArray(w*h*4)},r=fillDepthImage(im,active,point,{...projection,originX,originY});
  return {rect,maskedPixels:r.maskedPixels,overlap:r.overlap,active:active.map(a=>({id:a.id,rail:a.rail,opacity:a.opacity,plane:a.plane.id})),alpha:Array.from({length:w*h},(_,i)=>im.data[i*4+3])};
 }
 function step(n){current=replay.step(n);draw("masked");lastReference=reference();return snapshot();}
 function snapshot(){return {state:current,commands:lastCommands,reference:lastReference,counters:gpu?gpu.snapshot():nativePainter.snapshot()};}
 step(0);window.__depthFixture=Object.freeze({stepTo:step,capture(mode){draw(mode);return {png:canvas.toDataURL("image/png").split(",")[1],...snapshot()};},snapshot,dispose(){gpu?.dispose(true);nativePainter?.release();}});
 window.__depthReady={source:SOURCE,map:MAP_SHA,depth:DEPTH_SHA,caseName,still,backend,witness:checked?{physicalCandidate:checked.physicalCandidate,correctnessOnly:checked.correctnessOnly??false,renderer:checked.renderer??null,vendor:checked.vendor??null,reason:checked.reason??null}:null,width:G.width,height:G.height,crop:G.box,support:G.support,project:P,keys:G.keys,scope:"cropped static furniture and actual ordinary avatar/shadow; not full room",performanceMeasured:false};
 document.querySelector("#status").textContent="Scoped source depth witness ready";
}
if(typeof window!=="undefined")main().catch(e=>{window.__depthError=String(e);document.querySelector("#status").textContent=String(e);throw e;});
