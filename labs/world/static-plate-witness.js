// Independent correctness-only native static plate witness. All nine original
// plates in exact painter order over original clear color. No actor/world claim.
import {createOrderedGpuBackend} from "./gpu-packed-backend.js";
import {createStaticPlateMeshProgram,loadStaticPlatePackage,validateStaticPlateManifest} from "./gpu-static-plate-mesh.js";
const MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",MANIFEST="b72802d8dfc22c559c1b30b19929b0fd675263dfab7c7b557cb56252da309421";
const SOURCE="c75cf3221d10c9365889d8c5d1638bd71c513ec4";
export const STATIC_VIEWS=Object.freeze({desktop:{w:1920,h:1080,dpr:1},mobile:{w:390,h:844,dpr:2}});
export function worldProject({w,h,dpr}){
 const density=Math.min(dpr,Math.sqrt(2100000/Math.max(1,w*h))),width=Math.max(1,Math.floor(w*density)),height=Math.max(1,Math.floor(h*density)),unit=Math.min((w-2*Math.min(26,Math.max(8,w*.012)))/1344,h/862),left=(w-1344*unit)/2,top=(h-756*unit)/2;
 return {width,height,project:[width/w*unit,height/h*unit,width/w*left,height/h*top]};
}
async function bytes(url,sha){const r=await fetch(new URL(url,location.href));if(!r.ok)throw Error(url+" "+r.status);const b=await r.arrayBuffer(),h=[...new Uint8Array(await crypto.subtle.digest("SHA-256",b))].map(v=>v.toString(16).padStart(2,"0")).join("");if(h!==sha)throw Error("Unpinned "+url);return b;}
async function originalImage(p){const b=await bytes(p.file,p.sourceSHA256),u=URL.createObjectURL(new Blob([b],{type:"image/webp"})),im=new Image();try{im.src=u;await im.decode();if(im.naturalWidth!==p.size[0]||im.naturalHeight!==p.size[1])throw Error("Original dimensions");return im;}finally{URL.revokeObjectURL(u);}}
function identity(gl){if(!gl||gl.isContextLost())throw Error("HOLD: no live WebGL2 context");const e=gl.getExtension("WEBGL_debug_renderer_info");if(!e)throw Error("HOLD: GPU identity unavailable");const renderer=String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)),vendor=String(gl.getParameter(e.UNMASKED_VENDOR_WEBGL)),s=renderer+" "+vendor;if(!renderer||/(^|\W)(warp|swiftshader|llvmpipe|softpipe|software|basic render driver|virtualbox|svga3d|virgl)(\W|$)/i.test(s))throw Error("HOLD: software or virtual renderer: "+renderer);if(!/(intel|nvidia|amd|radeon|apple|adreno|mali|powervr|tegra|qualcomm|arc|geforce)/i.test(s))throw Error("HOLD: unrecognized GPU: "+renderer);return {physicalCandidate:true,renderer,vendor};}
function preflight(c,software){const gl=c.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:!software});let witness;try{witness=identity(gl);}catch(e){if(!software||!gl)throw e;witness={physicalCandidate:false,correctnessOnly:true,reason:String(e)};}return {ok:true,gl,...witness};}
function quad([l,t,w,h]){return [l,t,l+w,t,l,t+h,l+w,t+h];}
function decoded(im){const c=document.createElement("canvas");c.width=im.naturalWidth;c.height=im.naturalHeight;const g=c.getContext("2d",{willReadFrequently:true});g.drawImage(im,0,0);const data=g.getImageData(0,0,c.width,c.height).data,w=c.width,h=c.height;c.width=c.height=1;return {data,w,h};}
// Browser decode comparison is test-only. Source RGBA from browser Canvas
// readback (hidden RGB unobservable, alpha and visible premultiplied color
// verified separately). No runtime texture/canvas readback or timing.
async function decodeProof(map,manifest){
 const pkg=await loadStaticPlatePackage("static-plates/static-plates.json",MANIFEST,map),atlas=decoded(pkg.images[0]),rows=[];
 let texels=0,alphaPeak=0,visiblePeak=0,premulPeak=0,visibleOver2=0,premulOver2=0,alphaDiff=0,missingSupport=0;
 for(const k of manifest.plateOrder){
  const p=manifest.plates[k],original=decoded(await originalImage(p)),tiles=manifest.tiles.filter(t=>t.plate===k),covered=new Uint8Array(original.w*original.h);
  let row={plate:k,texels:0,alphaPeak:0,visiblePeak:0,premulPeak:0,visibleOver2:0,premulOver2:0,alphaDiff:0,missingSupport:0};
  for(const tile of tiles){
   const [l,t,r,b]=tile.core,[ax,ay,w,h]=tile.atlas;
   for(let y=t;y<b;y++)covered.fill(1,y*original.w+l,y*original.w+r);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const sx=Math.max(0,Math.min(original.w-1,l+x-2)),sy=Math.max(0,Math.min(original.h-1,t+y-2)),a=4*(sy*original.w+sx),z=4*((ay+y)*atlas.w+ax+x),A=original.data[a+3],B=atlas.data[z+3];
    let rgb=0,premul=0;for(let i=0;i<3;i++){rgb=Math.max(rgb,Math.abs(original.data[a+i]-atlas.data[z+i]));premul=Math.max(premul,Math.abs(Math.round(original.data[a+i]*A/255)-Math.round(atlas.data[z+i]*B/255)));}
    row.texels++;row.alphaPeak=Math.max(row.alphaPeak,Math.abs(A-B));if(A!==B)row.alphaDiff++;
    if(A||B){row.visiblePeak=Math.max(row.visiblePeak,rgb);if(rgb>2)row.visibleOver2++;}
    row.premulPeak=Math.max(row.premulPeak,premul);if(premul>2)row.premulOver2++;
   }
  }
  // Entire original browser-decoded alpha support + 1 pixel bilinear ring
  // must lie in one of the nonoverlapping core rectangles.
  for(let y=0;y<original.h;y++)for(let x=0;x<original.w;x++)if(original.data[4*(y*original.w+x)+3])for(let yy=Math.max(0,y-1);yy<=Math.min(original.h-1,y+1);yy++)for(let xx=Math.max(0,x-1);xx<=Math.min(original.w-1,x+1);xx++)if(!covered[yy*original.w+xx])row.missingSupport++;
  texels+=row.texels;alphaPeak=Math.max(alphaPeak,row.alphaPeak);visiblePeak=Math.max(visiblePeak,row.visiblePeak);premulPeak=Math.max(premulPeak,row.premulPeak);visibleOver2+=row.visibleOver2;premulOver2+=row.premulOver2;alphaDiff+=row.alphaDiff;missingSupport+=row.missingSupport;rows.push(row);
 }
 pkg.releaseCPU();return {texels,alphaPeak,visiblePeak,premulPeak,alphaDiff,visibleOver2,premulOver2,missingSupport,rows,strictPass:alphaPeak===0&&premulPeak<=2&&missingSupport===0,performanceMeasured:false};
}
async function main(){
 const q=new URLSearchParams(location.search),mode=q.get("mode"),view=q.get("view"),software=q.get("correctnessOnly")==="1";
 if(q.get("fixture")!=="1"||!["original","sparse","decode"].includes(mode)||!STATIC_VIEWS[view])throw Error("Explicit scoped fixture required");
 if(software&&!["127.0.0.1","localhost","[::1]"].includes(location.hostname))throw Error("Software correctness only loopback");
 const canvas=document.querySelector("#stage"),checked=mode==="decode"?null:preflight(canvas,software),mb=await bytes("world.json",MAP),map=JSON.parse(new TextDecoder().decode(mb)),manifest=JSON.parse(new TextDecoder().decode(await bytes("static-plates/static-plates.json",MANIFEST))),order=["base","pond","house","sofa","table","rails"].flatMap(k=>map.painterBands[k].filter(a=>a.plate).map(a=>a.plate));
 validateStaticPlateManifest(manifest,map);if(JSON.stringify(order)!==JSON.stringify(manifest.plateOrder))throw Error("Original painter order mismatch");
 if(mode==="decode"){const report=await decodeProof(map,manifest);window.__staticReady={source:SOURCE,map:MAP,manifest:MANIFEST,mode,report};return;}
 const V=STATIC_VIEWS[view],G=worldProject(V);canvas.width=G.width;canvas.height=G.height;canvas.style.width=V.w+"px";canvas.style.height=V.h+"px";
 let backend=null,sparse=null,commands=null;
 if(mode==="original"){
  const images=Object.fromEntries(await Promise.all(order.map(async k=>[k,await originalImage(manifest.plates[k])]))),sizes=Object.fromEntries(order.map(k=>[k,manifest.plates[k].size]));
  backend=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>checked,maxCommands:16,maxPixels:12_000_000,hidden:()=>document.hidden});if(!backend.ok)throw Error(backend.reason);
  commands=order.map(k=>({key:k,source:[0,0,...sizes[k]],quad:quad(manifest.plates[k].worldRect),alpha:1,parentLocal:null}));
 }else{
  const pkg=await loadStaticPlatePackage("static-plates/static-plates.json",MANIFEST,map);sparse=createStaticPlateMeshProgram(checked.gl,pkg,map);
 }
 function draw(){
  if(mode==="original"){if(!backend.draw(commands,G.project,[[0,0,G.width,G.height]]))throw Error("Original raw draw failed");}
  else{const gl=checked.gl;gl.viewport(0,0,G.width,G.height);gl.disable(gl.SCISSOR_TEST);gl.clearColor(16/255,24/255,41/255,1);gl.clear(gl.COLOR_BUFFER_BIT);for(const id of order)sparse.drawPlate(id,G.project,G.width,G.height);}
  if(checked.gl.getError()!==checked.gl.NO_ERROR)throw Error("Static GPU draw error");
 }
 function snapshot(){return mode==="original"?backend.snapshot():sparse.snapshot();}
 draw();window.__staticFixture=Object.freeze({capture(){draw();return {png:canvas.toDataURL("image/png").split(",")[1],counters:snapshot()};},snapshot,dispose(){if(backend)backend.dispose(true);if(sparse){sparse.dispose();checked.gl.getExtension("WEBGL_lose_context")?.loseContext();}}});
 window.__staticReady={source:SOURCE,map:MAP,manifest:MANIFEST,mode,view,css:[V.w,V.h],dpr:V.dpr,backing:[G.width,G.height],project:G.project,plateOrder:order,scope:"all nine static original plate layers, original clear color; no sky/actors/full-world claim",witness:{physicalCandidate:checked.physicalCandidate,correctnessOnly:checked.correctnessOnly??false,renderer:checked.renderer??null,reason:checked.reason??null},performanceMeasured:false,counters:snapshot()};
}
if(typeof window!=="undefined")main().catch(e=>{window.__staticError=String(e);document.querySelector("#status").textContent=String(e);throw e;});
