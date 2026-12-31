// Diagnostic-only retained texture ROI: actual c75 windmill + flight avatar.
import {createSceneProgram,sceneInstanceStride} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {localPivotQuad} from "../../src/engine/render/scene-v2/direct-composite.js";
import {windmillAngle,windmillArtBox} from "../../src/rooms/exterior/windmill-motion.js";
import {headingFrame,playerBlink,FLIGHT_ATLAS} from "./player-atlas.js";
export const ROI=Object.freeze([52,-3.015625,99,127]);
// Keep the original inclusive verification ROI. The compositor samples
// adjacent backing pixels at fractional presentation scales, so paint an
// additional four *backing* pixels of proven source support, not a smaller
// comparison region. The complete apron must stay inside the exact c75
// artifact support envelope verified by the diagnostic.
export const SLICE_RENDER_APRON=4;
export const SLICE_SUPPORT_ENVELOPE=Object.freeze([39,-16,164,135]);
export function sliceClipBoxes(project,width,height){
 if(!Array.isArray(project)||project.length!==4||project.some(v=>!Number.isFinite(v))||project[0]<=0||project[1]<=0||
   !Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1)throw Error("Invalid slice projection/backing");
 const [sx,sy,ox,oy]=project;
 const verify=[Math.floor(sx*ROI[0]+ox),Math.floor(sy*ROI[1]+oy),Math.ceil(sx*(ROI[0]+ROI[2])+ox),Math.ceil(sy*(ROI[1]+ROI[3])+oy)];
 const [l,t,r,b]=verify;
 if(l<0||t<0||r>width||b>height||l>=r||t>=b)throw Error("Whole verification ROI must remain visible");
 const n=SLICE_RENDER_APRON,render=[Math.max(0,l-n),Math.max(0,t-n),Math.min(width,r+n),Math.min(height,b+n)];
 const world=[(render[0]-ox)/sx,(render[1]-oy)/sy,(render[2]-ox)/sx,(render[3]-oy)/sy];
 const [a,c,d,e]=SLICE_SUPPORT_ENVELOPE;
 if(world[0]<a||world[1]<c||world[2]>d||world[3]>e)throw Error("Slice apron escapes proven c75 support");
 return {verify,render,world};
}

const KEYS=["sky","base-0","base-consolidated-0","exteriorAtlas","playerCompact"];
const pinSizes=[[1344,756],[1990,276],[1997,1240],[1024,382],[1536,715]];
const sourceSize=im=>[im.naturalWidth??im.width,im.naturalHeight??im.height];
const eq=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
const worldRect=(m,n)=>{const v=m.layers.find(x=>x[0]===n);if(!v)throw Error("Missing plate");return [v[1]/1.5-28,v[2]/1.5-53,(v[3]-v[1])/1.5,(v[4]-v[2])/1.5];};
const rectQuad=([x,y,w,h])=>[x,y,x+w,y,x,y+h,x+w,y+h];
function worldQuad(local,box){return local.map((v,i)=>box[i%2]+v*box[i%2+2]);}
// Shared c75 world simulation supplies player + heading. Guard unsupported
// poses; no alternate simulation or omission of warm-state wheel retraction.
export function sliceCommands(map,{t,reduced=false,point=null,heading=0,drive=null,depth=[],band="front",skyScale=1}){
 if(!Number.isFinite(t)||!Number.isFinite(skyScale)||skyScale<=0)throw Error("Bad frame");
 const box=map.boxes.windmill;
 if(!eq(box,[56,.984375,91,119]))throw Error("Unexpected windmill geometry");
 const tiles=map.exterior.tiles;
 const out=[];
 const add=(key,source,quad,parentLocal=null)=>out.push({key,source,quad,parentLocal});
 const plate=(key,rect)=>{const [w,h]=pinSizes[KEYS.indexOf(key)];add(key,[0,0,w,h],rectQuad(rect));};
 plate("sky",[672-672*skyScale,378-378*skyScale,1344*skyScale,756*skyScale]);
 plate("base-0",worldRect(map,"base-0"));plate("base-consolidated-0",worldRect(map,"base-consolidated-0"));
 const wt=reduced?0:Math.floor(t*30)/30,pivot=[181,51];
 const parts=[
  ["windMast",[497,73,30,150],[173,49,15,75],0],
  ["windBlades",[529,73,172,162],[141,4,86,81],windmillAngle(wt)],
  ["windHub",[703,73,24,24],[175,45,12,12],0]
 ];
 for(const [name,src,dest,angle] of parts){
  if(!eq(tiles[name],src))throw Error("Unexpected windmill tile");
  const local=localPivotQuad(dest,pivot,angle,windmillArtBox);
  add("exteriorAtlas",src,worldQuad(local,box),local);
 }
 if(point){
  if(!drive||drive.extension>.001||drive.shadow||depth.length||band!=="front"||
   !point.every(Number.isFinite)||point[0]<70||point[0]>132||point[1]<80||point[1]>108)
   throw Error("Unsupported avatar pose; preserve original rendering");
  const a=FLIGHT_ATLAS,e=map.playerCompact.entries.headings[headingFrame(heading,playerBlink(t,!reduced))],c=e.cell,[x,y]=e.offset;
  add("playerCompact",c,rectQuad([point[0]-a.anchorX+x*a.width/a.cellW,point[1]-a.anchorY+y*a.height/a.cellH,c[2]*a.width/a.cellW,c[3]*a.height/a.cellH]));
 }
 return out;
}
const software=/swiftshader|llvmpipe|softpipe|basic render driver|software rasterizer|warp|software adapter/i;
export function slicePreflight(canvas,h=()=>document.hidden){
 if(h())return {ok:false,reason:"hidden"};
 const gl=canvas.getContext("webgl2",{alpha:false,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:true});
 if(!gl)return {ok:false,reason:"context-unavailable"};
 const info=gl.getExtension("WEBGL_debug_renderer_info");
 const renderer=info?String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)):"";
 if(!renderer||software.test(renderer)||!/intel|amd|radeon|nvidia|apple|adreno|mali|powervr|qualcomm|iris|geforce|arc|tegra/i.test(renderer)){
   gl.getExtension("WEBGL_lose_context")?.loseContext();
   return {ok:false,reason:"unidentified-or-software",renderer};
 }
 return {ok:true,gl,renderer};
}
export function sliceInstance(out,c,[sx,sy,ox,oy],[tw,th]){
 const q=c.quad.map((v,i)=>i%2===0?sx*v+ox:sy*v+oy),[x0,y0,x1,y1,x2,y2]=q;
 const [x,y,w,h]=c.source;
 if(x<0||y<0||w<=0||h<=0||x+w>tw||y+h>th)throw Error("Invalid texture cell");
 const p=c.parentLocal??[0,0,1,0,0,1,1,1];
 out.set([x0,y0,x1-x0,y1-y0,x2-x0,y2-y0,
 x/tw,y/th,(x+w)/tw,(y+h)/th,(x+.5)/tw,(y+.5)/th,(x+w-.5)/tw,(y+h-.5)/th,
 0,0,1,1,1,0,c.parentLocal?1:0,0,0,0,0,0,1,1,
 p[0],p[1],p[2]-p[0],p[3]-p[1],p[4]-p[0],p[5]-p[1]]);
 return out;
}
// One renderer, five immutable texture handles. No CPU canvas tiles/readbacks.
// This stage must use a fresh canvas; never replace the production entrypoint.
export function createNativeSlice(canvas,sprites,map,{preflight=slicePreflight,hidden=()=>document.hidden,onLost=()=>{}}={}){
 const check=preflight(canvas,hidden);if(!check.ok)return check;
 const gl=check.gl,tex=new Map(),sizes=new Map(),rows=new Float32Array(sceneInstanceStride*7);
 let program=null,vao=null,buffer=null,closed=false,uploads=0,uploadedPixels=0,frames=0,batches=0;
 let lostAdded=false;
 const dispose=(lose=false)=>{
  if(closed)return;closed=true;
  if(lostAdded)canvas.removeEventListener("webglcontextlost",lost);
  for(const x of tex.values())gl.deleteTexture(x);tex.clear();
  if(program)gl.deleteProgram(program);if(vao)gl.deleteVertexArray(vao);if(buffer)gl.deleteBuffer(buffer);
  canvas.width=canvas.height=1;
  if(lose)gl.getExtension("WEBGL_lose_context")?.loseContext();
 };
 const lost=e=>{e.preventDefault();dispose(false);onLost();};
 try{
  if(hidden())throw Error("Hidden before upload");
  if(sceneInstanceStride!==34)throw Error("Unexpected GPU instance ABI");
  const max=gl.getParameter(gl.MAX_TEXTURE_SIZE);
  for(const [i,key] of KEYS.entries()){
   const im=sprites[key],size=sourceSize(im);
   if(!eq(size,pinSizes[i])||size.some(v=>v>max))throw Error("Unexpected texture dimensions "+key);
   if(hidden())throw Error("Hidden during startup");
   const texture=gl.createTexture();if(!texture)throw Error("Texture allocation");tex.set(key,texture);sizes.set(key,size);
   gl.bindTexture(gl.TEXTURE_2D,texture);
   for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
   for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
   gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
   uploads++;uploadedPixels+=size[0]*size[1];
  }
  program=createSceneProgram(gl);vao=gl.createVertexArray();buffer=gl.createBuffer();
  if(!program||!vao||!buffer)throw Error("Geometry allocation");
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,rows.byteLength,gl.DYNAMIC_DRAW);
  for(const [name,size,offset] of [["iWorldX",4,0],["iWorldY",2,4],["iUv",4,6],["iClamp",4,10],["iLocal",4,14],["iMeta",4,18],["iRamp",2,22],["iShadow",4,24],["iParentX",4,28],["iParentY",2,32]]){
    const loc=gl.getAttribLocation(program,name);if(loc<0)throw Error("Missing shader attribute "+name);
    gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,sceneInstanceStride*4,offset*4);gl.vertexAttribDivisor(loc,1);
  }
  gl.useProgram(program);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(gl.getUniformLocation(program,"uAtlas"),0);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  if(gl.getError()!==gl.NO_ERROR)throw Error("GPU initialization failed");
  canvas.addEventListener("webglcontextlost",lost);lostAdded=true;
 }catch(e){dispose(true);return {ok:false,reason:String(e),renderer:check.renderer};}
 return {ok:true,renderer:check.renderer,draw(frame,project){
   if(closed||hidden())return false;
   if(!Array.isArray(project)||project.length!==4||project.some(v=>!Number.isFinite(v))||project[0]<=0||project[1]<=0)throw Error("Invalid projection");
   const cmds=sliceCommands(map,frame);
   const [l,t,r,b]=sliceClipBoxes(project,canvas.width,canvas.height).render;
   gl.viewport(0,0,canvas.width,canvas.height);gl.useProgram(program);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
   gl.uniform2f(gl.getUniformLocation(program,"uSize"),canvas.width,canvas.height);
   gl.enable(gl.SCISSOR_TEST);gl.scissor(l,canvas.height-b,r-l,b-t);
   gl.clearColor(16/255,24/255,41/255,1);gl.clear(gl.COLOR_BUFFER_BIT);
   for(let i=0;i<cmds.length;){
     const key=cmds[i].key;let end=i+1;while(end<cmds.length&&cmds[end].key===key)end++;
     for(let j=i;j<end;j++)sliceInstance(rows.subarray((j-i)*sceneInstanceStride,(j-i+1)*sceneInstanceStride),cmds[j],project,sizes.get(key));
     gl.bindTexture(gl.TEXTURE_2D,tex.get(key));gl.bufferSubData(gl.ARRAY_BUFFER,0,rows,0,(end-i)*sceneInstanceStride);
     gl.drawArraysInstanced(gl.TRIANGLES,0,6,end-i);batches++;i=end;
   }
   gl.disable(gl.SCISSOR_TEST);frames++;return true;
  },snapshot:()=>({uploads,uploadedPixels,frames,batches,textures:tex.size,closed}),dispose};
}
