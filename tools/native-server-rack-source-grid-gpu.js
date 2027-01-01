// Private rack source-grid GPU diagnostic. No normal renderer entry.
// Atlas is built *offline* from the original 2D raster on an independent page;
// runtime path is read-only immutable RGBA, two GPU passes, no Canvas or
// per-frame texture upload. Source model uses original time/age alpha values.
import {RACK_BOX,RACK_SOURCE} from "../labs/world/native-server-rack-source.js";
import {paintRadialHalo} from "../src/engine/render/radial-light.js";
import {createSceneProgram} from "../src/engine/render/scene-v2/gpu-backend.js";
const need=(x,m)=>{if(!x)throw Error(m);};
const W=98,H=126,T=8,LEVELS=2048,MAX_ALPHA=.47,COLS=128,AW=COLS*T,MAX_BYTES=2*1024*1024;
const b64=b=>{let s="";for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);};
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
function premul(b){const out=new Uint8Array(b.length);for(let i=0;i<b.length;i+=4){const a=b[i+3];for(let j=0;j<3;j++)out[i+j]=Math.round(b[i+j]*a/255);out[i+3]=a;}return out;}
function localRect(x,y){const [sx,sy,sw,sh]=RACK_SOURCE;return [Math.floor((x-sx)*W/sw)-4,Math.floor((y-sy)*H/sh)-4,T,T];}
function overlap(a,b){return a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];}
function fresh(w,h){const cv=document.createElement("canvas");cv.width=w;cv.height=h;const ctx=cv.getContext("2d");need(ctx,"Original HTML raster unavailable");return ctx;}
function paint(ctx,row,alpha,dx=0,dy=0){const [sx,sy,sw,sh]=RACK_SOURCE;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);ctx.setTransform(W/sw,0,0,H/sh,-dx,-dy);ctx.translate(-sx,-sy);ctx.lineCap=ctx.lineJoin="round";paintRadialHalo(ctx,row.x,row.y,row.r,row.color,alpha);}
function getLiteralDescriptors(literal){const rows=[];literal(0,100,(x,y,r,color)=>{need(r===3.2&&color==="#68e7df","Unexpected original halo");rows.push({x,y,r,color,rect:localRect(x,y)});},Math.sin);
 need(rows.length===12,"Original halo inventory changed");
 for(let i=0;i<rows.length;i++){const r=rows[i].rect;need(r[0]>=0&&r[1]>=0&&r[0]+T<=W&&r[1]+T<=H,"Original halo crop out of bounds");for(let j=0;j<i;j++)need(!overlap(r,rows[j].rect),"Original halo crop overlap");}
 return rows;
}
// Baking page only. Uniform predetermined strength grid; no sampled test pose
// chosen or fitted. The atlas is deduplicated by whole exact premul tile bytes.
export async function bakeRackResponseAtlas(literal){
 const defs=getLiteralDescriptors(literal),full=fresh(W,H),tile=fresh(T,T),tiles=[],byValue=new Map(),indices=[];
 let cropVerification=0,uniquePerHalo=[];
 for(const row of defs){
  // Verify source crop encloses full support and 8×8 direct raster at max.
  paint(full,row,MAX_ALPHA);const f=premul(full.getImageData(0,0,W,H).data);
  paint(tile,row,MAX_ALPHA,row.rect[0],row.rect[1]);const c=premul(tile.getImageData(0,0,T,T).data);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)for(let k=0;k<4;k++){
   const inCrop=x>=row.rect[0]&&x<row.rect[0]+T&&y>=row.rect[1]&&y<row.rect[1]+T;
   const b=inCrop?c[((y-row.rect[1])*T+x-row.rect[0])*4+k]:0;
   need(f[(y*W+x)*4+k]===b,"Original direct crop raster mismatch");cropVerification++;
  }
  const ids=[],localUnique=new Set();
  for(let i=0;i<=LEVELS;i++){
   paint(tile,row,MAX_ALPHA*i/LEVELS,row.rect[0],row.rect[1]);
   const b=premul(tile.getImageData(0,0,T,T).data),key=String.fromCharCode(...b);
   let n=byValue.get(key);if(n==null){n=tiles.length;tiles.push(b);byValue.set(key,n);need(Math.ceil(tiles.length/COLS)*T*AW*4<=MAX_BYTES,"Rack immutable texture exceeded bounded cap");}
   ids.push(n);localUnique.add(n);
  }
  indices.push(ids);uniquePerHalo.push(localUnique.size);
 }
 const height=Math.ceil(tiles.length/COLS)*T,pixels=new Uint8Array(AW*height*4);
 for(let i=0;i<tiles.length;i++){const x=i%COLS*T,y=Math.floor(i/COLS)*T;
  for(let j=0;j<T;j++)pixels.set(tiles[i].subarray(j*T*4,(j+1)*T*4),((y+j)*AW+x)*4);
 }
 const metadata={atlasWidth:AW,atlasHeight:height,tile:T,levels:LEVELS,maxAlpha:MAX_ALPHA,cols:COLS,sourceSize:[W,H],uniqueTiles:tiles.length,uniquePerHalo,bytes:pixels.byteLength,sha256:await digest(pixels),cropVerification,defs,indices};
 return {metadata,rgba:b64(pixels)};
}
const SOURCE_VERT=`#version 300 es
precision highp float;precision highp int;
uniform ivec4 uTiles[12]; // source top-left, atlas tile top-left
out vec2 local;flat out ivec2 origin;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);
ivec4 row=uTiles[gl_InstanceID];vec2 p=vec2(row.xy)+c*8.;
gl_Position=vec4(p/vec2(98.,126.)*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);local=c*8.;origin=row.zw;}
`;
const SOURCE_FRAG=`#version 300 es
precision highp float;precision highp int;
uniform sampler2D uAtlas;
in vec2 local;flat in ivec2 origin;out vec4 color;
void main(){color=texelFetch(uAtlas,origin+clamp(ivec2(floor(local)),ivec2(0),ivec2(7)),0);}
`;
const PROJECT_VERT=`#version 300 es
precision highp float;
uniform vec4 uRect;uniform vec2 uSize;out vec2 uv;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);
vec2 p=uRect.xy+c*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=vec2(c.x,1.-c.y);}
`;
const PROJECT_FRAG=`#version 300 es
precision highp float;
uniform sampler2D uSource;in vec2 uv;out vec4 color;
void main(){color=texture(uSource,uv);}
`;
export function createRackSourceGridGpu(gl,meta,bytes){
 need(meta.atlasWidth===AW&&meta.atlasHeight>0&&meta.atlasHeight%T===0&&meta.tile===T&&meta.levels===LEVELS&&meta.maxAlpha===MAX_ALPHA&&meta.cols===COLS&&JSON.stringify(meta.sourceSize)===JSON.stringify([W,H])&&bytes instanceof Uint8Array&&bytes.length===meta.bytes&&bytes.length===meta.atlasWidth*meta.atlasHeight*4&&bytes.length<=MAX_BYTES&&meta.uniqueTiles>0&&meta.uniqueTiles<=meta.atlasHeight/T*COLS&&meta.defs.length===12&&meta.indices.length===12,"Exact immutable atlas descriptor required");
 need(gl.getParameter(gl.MAX_TEXTURE_SIZE)>=Math.max(AW,meta.atlasHeight),"Source atlas texture cap");
 for(let i=0;i<12;i++){const row=meta.defs[i];need(JSON.stringify(row.rect)===JSON.stringify(localRect(row.x,row.y))&&row.rect[0]>=0&&row.rect[1]>=0&&row.rect[0]+T<=W&&row.rect[1]+T<=H&&row.r===3.2&&row.color==="#68e7df"&&meta.indices[i].length===LEVELS+1&&meta.indices[i].every(v=>Number.isSafeInteger(v)&&v>=0&&v<meta.uniqueTiles),"Original atlas source geometry/index seal");for(let j=0;j<i;j++)need(!overlap(row.rect,meta.defs[j].rect),"Source tile overlap");}
 let src=null,project=null,vao=null,atlas=null,sourceTex=null,fbo=null;const rows=new Int32Array(48);
 function dispose(){if(src)gl.deleteProgram(src);if(project)gl.deleteProgram(project);if(vao)gl.deleteVertexArray(vao);if(atlas)gl.deleteTexture(atlas);if(sourceTex)gl.deleteTexture(sourceTex);if(fbo)gl.deleteFramebuffer(fbo);src=project=vao=atlas=sourceTex=fbo=null;}
 try{
  src=createSceneProgram(gl,SOURCE_VERT,SOURCE_FRAG);project=createSceneProgram(gl,PROJECT_VERT,PROJECT_FRAG);vao=gl.createVertexArray();
  atlas=gl.createTexture();sourceTex=gl.createTexture();fbo=gl.createFramebuffer();
  need(src&&project&&vao&&atlas&&sourceTex&&fbo,"Rack source-grid GPU allocations failed");
  function texture(tex,w,h,filter,b){gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,b);}
  gl.activeTexture(gl.TEXTURE0);texture(atlas,AW,meta.atlasHeight,gl.NEAREST,bytes);texture(sourceTex,W,H,gl.LINEAR,null);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,sourceTex,0);need(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE&&gl.getError()===gl.NO_ERROR,"Source-grid FBO incomplete");
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  const tilesLoc=gl.getUniformLocation(src,"uTiles[0]"),atlasLoc=gl.getUniformLocation(src,"uAtlas"),rectLoc=gl.getUniformLocation(project,"uRect"),sizeLoc=gl.getUniformLocation(project,"uSize"),sourceLoc=gl.getUniformLocation(project,"uSource");
  need(tilesLoc&&atlasLoc&&rectLoc&&sizeLoc&&sourceLoc,"Rack source-grid program ABI");
  let uploads=1,sourceDraws=0,projectionDraws=0,prepared=false;
  function prepare(commands){
   need(commands.length===12,"Wrong original halo command count");
   for(let i=0;i<12;i++){const c=commands[i],r=meta.defs[i],a=c.alpha;need(c.shape==="radial"&&c.gradient.x===r.x&&c.gradient.y===r.y&&c.gradient.r===r.r&&Number.isFinite(a)&&a>=0&&a<=MAX_ALPHA+1e-9,"Actual source halo changed");
    const index=Math.max(0,Math.min(LEVELS,Math.round(a/MAX_ALPHA*LEVELS))),tileId=meta.indices[i][index];
    rows.set([r.rect[0],r.rect[1],tileId%COLS*T,Math.floor(tileId/COLS)*T],i*4);
   }
   gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,W,H);gl.colorMask(true,true,true,true);gl.disable(gl.BLEND);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.DEPTH_TEST);gl.disable(gl.STENCIL_TEST);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
   gl.useProgram(src);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,atlas);gl.uniform1i(atlasLoc,0);gl.uniform4iv(tilesLoc,rows);gl.drawArraysInstanced(gl.TRIANGLES,0,6,12);sourceDraws++;
   need(gl.getError()===gl.NO_ERROR,"Source-grid draw GL error");prepared=true;
  }
  function draw(p,w,h){need(prepared,"No accepted source-grid pose");const [sx,sy,ox,oy]=p,[x,y,rw,rh]=RACK_BOX;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.DEPTH_TEST);gl.disable(gl.STENCIL_TEST);gl.disable(gl.SCISSOR_TEST);gl.useProgram(project);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,sourceTex);gl.uniform1i(sourceLoc,0);gl.uniform4f(rectLoc,x*sx+ox,y*sy+oy,rw*sx,rh*sy);gl.uniform2f(sizeLoc,w,h);gl.drawArrays(gl.TRIANGLES,0,6);projectionDraws++;need(gl.getError()===gl.NO_ERROR,"Source-grid projection GL error");}
  // Test-only readback of the original fixed grid; never used by projection.
  function readSource(){need(prepared,"No source grid");gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);const a=new Uint8Array(W*H*4),b=new Uint8Array(a.length);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,a);for(let y=0;y<H;y++)b.set(a.subarray(y*W*4,(y+1)*W*4),(H-1-y)*W*4);need(gl.getError()===gl.NO_ERROR,"Rack source-grid readback");gl.bindFramebuffer(gl.FRAMEBUFFER,null);return b;}
  return {prepare,draw,readSource,stats:()=>({immutableTextureUploads:uploads,sourceDraws,projectionDraws,immutableBytes:bytes.length,sourceBytes:W*H*4,perPoseUniformBytes:rows.byteLength}),dispose};
 }catch(e){dispose();throw e;}
}
