// Isolated initial-view-only experiment. Source plates are sampled through
// original Canvas drawImage exactly once, then sampled as immutable GPU
// textures. No retained CPU source/canvas, no per-frame raster or rebuild.
import {planProjectedTarget,prepareProjectedCanvas,PROJECTED_ACTOR_SHADERS} from "./native-projected-actor-owner.js";
export const STATIC_PLATE_KEYS=Object.freeze(["base-consolidated-0","house-consolidated-1","table-consolidated-2"]);
export const STATIC_PLATE_LIMITS=Object.freeze({maxDim:1024,maxTargetPixels:400000,maxResidentPixels:760000,maxUploadBytes:3040000,maxPaintMs:80,maxUploadCallMs:40,maxPrepareMs:150});
const state=Object.freeze({}),same=(a,b)=>!!a&&!!b&&a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
const require=(x,m)=>{if(!x)throw Error("HOLD static plate projection: "+m);};
const boxQuad=([x,y,w,h])=>[x,y,x+w,y,x,y+h,x+w,y+h];
export function planInitialStaticPlates(layers,sizes,projection,width,height,limits=STATIC_PLATE_LIMITS){
 require(Array.isArray(projection)&&projection.length===4&&projection.every(Number.isFinite)&&projection[0]>0&&projection[1]>0&&Number.isSafeInteger(width)&&Number.isSafeInteger(height)&&width>0&&height>0,"invalid projection");
 // Three source plates are authored at exactly 1.5 texels/world unit.
 if(Math.min(1.5/projection[0],1.5/projection[1])<2)return null;
 const rows=[];
 for(const key of STATIC_PLATE_KEYS){
  const match=layers.filter(x=>x[0]===key);require(match.length===1,"missing/multiple plate "+key);
  const [,l,t,r,b]=match[0],dim=sizes[key];
  require(Array.isArray(dim)&&dim[0]===r-l&&dim[1]===b-t,"source dimension mismatch "+key);
  const rect=[l/1.5-28,t/1.5-53,(r-l)/1.5,(b-t)/1.5],bounds=[rect[0],rect[1],rect[0]+rect[2],rect[1]+rect[3]];
  const p=planProjectedTarget(bounds,projection,{maxWorldWidth:rect[2],maxWorldHeight:rect[3],apron:2,maxDim:limits.maxDim,maxTargetPixels:limits.maxTargetPixels});
  const command=Object.freeze({kind:"projected-authored-target",key:"static-projected:"+key,state});
  rows.push(Object.freeze({key,rect:Object.freeze(rect),source:Object.freeze([0,0,...dim]),quad:Object.freeze(boxQuad(rect)),plan:p,command}));
 }
 const pixels=rows.reduce((n,r)=>n+r.plan.pixels,0);require(pixels<=limits.maxResidentPixels&&pixels*4<=limits.maxUploadBytes,"aggregate resident/upload cap");
 return Object.freeze({projection:Object.freeze([...projection]),width,height,rows:Object.freeze(rows),pixels});
}
export function createInitialStaticPlateProjection(gl,images,sizes,{layers,projection,width,height}, {
 hidden=()=>false,createProgram,restoreParent,makeCanvas=()=>document.createElement("canvas"),now=()=>performance.now(),limits=STATIC_PLATE_LIMITS
}={}){
 require(typeof hidden==="function"&&typeof createProgram==="function"&&typeof restoreParent==="function","invalid owner ABI");
 require(!hidden(),"hidden before initial source projection");
 const plan=planInitialStaticPlates(layers,sizes,projection,width,height,limits);
 const stats={mode:plan?"initial-projected":"linear-footprint",uploads:0,uploadedPixels:0,paintMs:0,uploadCallMs:0,prepareMs:0,draws:0,resizeFallbacks:0,residentPixels:0,cpuReadbacks:0,retainedCpuCanvases:0,retainedCpuSources:0};
 const records=new Map(),byKey=new Map();let program=null,vao=null,uniforms=null,active=!!plan,closed=false;
 function release(){for(const r of records.values())gl.deleteTexture(r.tex);records.clear();byKey.clear();if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);vao=program=uniforms=null;stats.residentPixels=0;active=false;}
 function dispose(){if(closed)return;release();closed=true;}
 function snap(){return {...stats,active,closed,uploadBytes:stats.uploadedPixels*4,resizeParityQualified:false,rasterQualified:false};}
 if(plan){
  const start=now();let canvas=null;
  try{
   require(gl.getParameter(gl.MAX_TEXTURE_SIZE)>=Math.max(...plan.rows.map(r=>Math.max(...r.plan.rect.slice(2)))),"GPU dimension cap");
   program=createProgram(gl,PROJECTED_ACTOR_SHADERS.vertex,PROJECTED_ACTOR_SHADERS.fragment);vao=gl.createVertexArray();require(program&&vao,"shader allocation");
   uniforms=Object.fromEntries(["uSize","uOrigin","uExtent","uStart","uHeight","uTexture"].map(k=>[k,gl.getUniformLocation(program,k)]));
   require(Object.values(uniforms).every(v=>v!==null),"shader ABI");gl.useProgram(program);gl.uniform1i(uniforms.uTexture,0);
   for(const r of plan.rows){
    require(!hidden(),"hidden before plate projection");
    let im=images[r.key];require(im&&(im.naturalWidth??im.width)===r.source[2]&&(im.naturalHeight??im.height)===r.source[3],"source image unavailable "+r.key);
    canvas=makeCanvas();const g=canvas.getContext("2d",{alpha:true,colorSpace:"srgb"});require(g,"2D source projection unavailable");
    const t=now();prepareProjectedCanvas(canvas,g,r.plan,ctx=>ctx.drawImage(im,...r.rect),state);stats.paintMs+=now()-t;
    require(stats.paintMs<=limits.maxPaintMs,"initial paint CPU cap");
    require(!hidden(),"hidden before texture upload");
    const tex=gl.createTexture();require(tex,"texture allocation");
    records.set(r.command.key,{tex,row:r});byKey.set(r.key,r);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
    for(const v of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,v,gl.NEAREST);
    for(const v of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,v,gl.CLAMP_TO_EDGE);
    const [, ,cw,ch]=r.plan.rect;gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,cw,ch);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    const u=now();gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,canvas);stats.uploadCallMs+=now()-u;
    require(gl.getError()===gl.NO_ERROR&&stats.uploadCallMs<=limits.maxUploadCallMs,"upload or initial CPU cap");
    stats.uploads++;stats.uploadedPixels+=r.plan.pixels;stats.residentPixels+=r.plan.pixels;
    canvas.width=canvas.height=1;canvas=null;im=null;
   }
   stats.prepareMs=now()-start;require(stats.prepareMs<=limits.maxPrepareMs,"initial prepare wall cap");
  }catch(e){if(canvas)canvas.width=canvas.height=1;dispose();throw e;}
  finally{restoreParent();}
 }
 // Drop the input object after synchronous projection; registry closes originals.
 images=null;sizes=null;layers=null;
 function owns(c){return active&&records.get(c?.key)?.row.command===c;}
 function transform(commands,project,w,h){
  if(!active||hidden())return commands;
  if(!same(project,plan.projection)||w!==plan.width||h!==plan.height){
   stats.mode="linear-resize-fallback";stats.resizeFallbacks++;release();return commands;
  }
  const found=new Set();const out=commands.map(c=>{
   const r=byKey.get(c.key);if(!r)return c;
   require((c.kind===undefined||c.kind==="sprite")&&same(c.source,r.source)&&same(c.quad,r.quad)&&c.alpha===1&&c.parentLocal==null,"original source command drift "+c.key);
   require(!found.has(c.key),"duplicate static plate command "+c.key);found.add(c.key);return r.command;
  });
  require(found.size===plan.rows.length,"missing or duplicate static plate command");
  return out;
 }
 function sample(c,w,h){
  require(owns(c)&&!hidden()&&w===plan.width&&h===plan.height,"invalid prepared static draw");
  const {tex,row}=records.get(c.key),[x,y,cw,ch]=row.plan.rect;
  gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.uniform2f(uniforms.uSize,w,h);gl.uniform2f(uniforms.uOrigin,x,y);gl.uniform2f(uniforms.uExtent,cw,ch);gl.uniform2i(uniforms.uStart,x,y);gl.uniform1i(uniforms.uHeight,h);
  gl.drawArrays(gl.TRIANGLES,0,6);stats.draws++;
 }
 return Object.freeze({transform,owns,sample,dispose,snapshot:snap});
}
