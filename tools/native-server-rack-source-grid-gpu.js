// Private rack source-grid GPU diagnostic. No normal renderer entry.
// Atlas is built *offline* from the original 2D raster on an independent page;
// runtime path is read-only immutable RGBA, two GPU passes, no Canvas or
// per-frame texture upload. Source model uses original time/age alpha values.
import {RACK_BOX,RACK_SOURCE} from "../labs/world/native-server-rack-source.js";
import {paintRadialHalo} from "../src/engine/render/radial-light.js";
import {createSceneProgram} from "../src/engine/render/scene-v2/gpu-backend.js";
const need=(x,m)=>{if(!x)throw Error(m);};
const W=98,H=126,T=8,LEVELS=2048,MAX_ALPHA=.47,MAX_BYTES=2*1024*1024;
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
// Baking page only. Fixed strength grid; exact full source paint then crop.
// Compress independent per-pixel piecewise-constant premul RGBA responses.
// Every original grid sample survives; there is no strength-bin reduction.
const RW=1024,IW=64,IH=12,PW=1024;
function dims(count,w){return [w,Math.ceil(count/w)];}
function bytesFor(runs,palette){return dims(runs,RW).reduce((a,b)=>a*b,1)*4+dims(palette,PW).reduce((a,b)=>a*b,1)*4+IW*IH*8;}
function packRGBA(b,n){return (b[n]|b[n+1]<<8|b[n+2]<<16|b[n+3]<<24)>>>0;}
function packedBytes(words){const out=new Uint8Array(words.length*4),v=new DataView(out.buffer);for(let i=0;i<words.length;i++)v.setUint32(i*4,words[i],true);return out;}
export async function bakeRackResponseAtlas(literal){
 const defs=getLiteralDescriptors(literal),full=fresh(W,H),palette=[],byColor=new Map(),runWords=[],descriptors=[];
 let cropVerification=0,transitions=0,maxRuns=0,maxObservedAlpha=0;
 for(const row of defs){
  paint(full,row,MAX_ALPHA);const f=premul(full.getImageData(0,0,W,H).data);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)for(let k=0;k<4;k++){
   const inCrop=x>=row.rect[0]&&x<row.rect[0]+T&&y>=row.rect[1]&&y<row.rect[1]+T;
   if(!inCrop)need(f[(y*W+x)*4+k]===0,"Original full source halo outside crop");
   cropVerification++;
  }
  const curves=Array.from({length:64},()=>[]),last=Array(64).fill(-1);
  for(let i=0;i<=LEVELS;i++){
   paint(full,row,MAX_ALPHA*i/LEVELS);
   const b=premul(full.getImageData(row.rect[0],row.rect[1],T,T).data);
   for(let p=0;p<64;p++){const v=packRGBA(b,p*4);maxObservedAlpha=Math.max(maxObservedAlpha,v>>>24);if(last[p]===v)continue;
    last[p]=v;let id=byColor.get(v);if(id==null){id=palette.length;need(id<65536,"Rack exact palette exceeds 16-bit index");byColor.set(v,id);palette.push(v);}
    curves[p].push((i<<16|id)>>>0);transitions++;
    need(bytesFor(transitions,palette.length)<=MAX_BYTES,"Rack compressed source response exceeds bounded cap");
   }
  }
  for(const c of curves){need(c.length>0&&c[0]>>>16===0,"Missing zero-strength response run");maxRuns=Math.max(maxRuns,c.length);descriptors.push(runWords.length,c.length);runWords.push(...c);}
 }
 const [runWidth,runHeight]=dims(runWords.length,RW),[paletteWidth,paletteHeight]=dims(palette.length,PW);
 need(runWords.length===transitions&&descriptors.length===IW*IH*2,"Incomplete compressed response inventory");
 const r=new Uint32Array(runWidth*runHeight);r.set(runWords);const p=new Uint32Array(paletteWidth*paletteHeight);p.set(palette);
 const rb=packedBytes(r),pb=packedBytes(p),ib=packedBytes(descriptors),data=new Uint8Array(rb.length+pb.length+ib.length);
 data.set(rb);data.set(pb,rb.length);data.set(ib,rb.length+pb.length);
 need(data.length===bytesFor(transitions,palette.length)&&data.length<=MAX_BYTES,"Rack compact response byte cap");
 const metadata={format:"rack-fixed-source-response-runs-v1",levels:LEVELS,maxAlpha:MAX_ALPHA,sourceSize:[W,H],tile:T,runWidth,runHeight,paletteWidth,paletteHeight,indexWidth:IW,indexHeight:IH,runCount:transitions,paletteCount:palette.length,maxRuns,maxObservedAlpha,runBytes:rb.length,paletteBytes:pb.length,indexBytes:ib.length,bytes:data.byteLength,sha256:await digest(data),cropVerification,defs};
 return {metadata,rgba:b64(data)};
}
const SOURCE_VERT=`#version 300 es
precision highp float;precision highp int;
uniform ivec4 uTiles[12]; // original source top-left and strength index
out vec2 local;flat out ivec2 selector;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);
ivec4 row=uTiles[gl_InstanceID];vec2 p=vec2(row.xy)+c*8.;
gl_Position=vec4(p/vec2(98.,126.)*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);local=c*8.;selector=ivec2(gl_InstanceID,row.z);}
`;
const SOURCE_FRAG=`#version 300 es
precision highp float;precision highp int;precision highp usampler2D;
uniform usampler2D uRuns;uniform sampler2D uPalette;uniform usampler2D uIndex;
in vec2 local;flat in ivec2 selector;out vec4 color;
uint runAt(uint n){return texelFetch(uRuns,ivec2(int(n%1024u),int(n/1024u)),0).r;}
void main(){ivec2 p=clamp(ivec2(floor(local)),ivec2(0),ivec2(7));
uvec2 desc=texelFetch(uIndex,ivec2(p.x+p.y*8,selector.x),0).rg;
uint lo=0u,hi=desc.y,target=uint(selector.y);
for(int i=0;i<12;i++){if(lo>=hi)break;uint mid=(lo+hi)/2u;
 if((runAt(desc.x+mid)>>16u)<=target)lo=mid+1u;else hi=mid;}
uint id=runAt(desc.x+lo-1u)&65535u;
color=texelFetch(uPalette,ivec2(int(id%1024u),int(id/1024u)),0);}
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
function words(bytes){need(bytes.byteLength%4===0,"Malformed little-endian response words");const a=new Uint32Array(bytes.byteLength/4),v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);for(let i=0;i<a.length;i++)a[i]=v.getUint32(i*4,true);return a;}
function validate(meta,bytes){
 need(meta.format==="rack-fixed-source-response-runs-v1"&&meta.tile===T&&meta.levels===LEVELS&&meta.maxAlpha===MAX_ALPHA&&JSON.stringify(meta.sourceSize)===JSON.stringify([W,H])&&bytes instanceof Uint8Array&&bytes.length===meta.bytes&&bytes.length<=MAX_BYTES&&meta.runWidth===RW&&meta.paletteWidth===PW&&meta.indexWidth===IW&&meta.indexHeight===IH&&meta.runCount>0&&meta.paletteCount>0&&meta.paletteCount<=65536&&meta.runHeight===Math.ceil(meta.runCount/RW)&&meta.paletteHeight===Math.ceil(meta.paletteCount/PW)&&meta.runBytes===meta.runWidth*meta.runHeight*4&&meta.paletteBytes===meta.paletteWidth*meta.paletteHeight*4&&meta.indexBytes===IW*IH*8&&meta.runBytes+meta.paletteBytes+meta.indexBytes===bytes.length&&meta.defs.length===12,"Exact compressed immutable response descriptor required");
 for(let i=0;i<12;i++){const row=meta.defs[i];need(JSON.stringify(row.rect)===JSON.stringify(localRect(row.x,row.y))&&row.rect[0]>=0&&row.rect[1]>=0&&row.rect[0]+T<=W&&row.rect[1]+T<=H&&row.r===3.2&&row.color==="#68e7df","Original response source geometry seal");for(let j=0;j<i;j++)need(!overlap(row.rect,meta.defs[j].rect),"Source tile overlap");}
 const runs=words(bytes.subarray(0,meta.runBytes)),palette=bytes.subarray(meta.runBytes,meta.runBytes+meta.paletteBytes),index=words(bytes.subarray(meta.runBytes+meta.paletteBytes));
 let consumed=0,max=0;
 for(let i=0;i<IW*IH;i++){const off=index[2*i],count=index[2*i+1];need(off===consumed&&count>=1&&count<=LEVELS+1&&off+count<=meta.runCount,"Response run inventory");let prev=-1;
  for(let j=0;j<count;j++){const run=runs[off+j],start=run>>>16,id=run&65535;need(start>prev&&start<=LEVELS&&id<meta.paletteCount&&(j>0||start===0),"Response run not ordered/exact");prev=start;}
  consumed+=count;max=Math.max(max,count);
 }
 need(consumed===meta.runCount&&max===meta.maxRuns,"Response run totals");
 for(let i=0;i<meta.paletteCount;i++){const a=palette[i*4+3];need(palette[i*4]<=a&&palette[i*4+1]<=a&&palette[i*4+2]<=a,"Premul palette invariant");}
 return {runs,palette,index};
}
export function createRackSourceGridGpu(gl,meta,bytes){
 const payload=validate(meta,bytes);
 need(gl.getParameter(gl.MAX_TEXTURE_SIZE)>=Math.max(RW,PW,meta.runHeight,meta.paletteHeight),"Source response texture cap");
 let src=null,project=null,vao=null,runTex=null,paletteTex=null,indexTex=null,sourceTex=null,fbo=null;const rows=new Int32Array(48);
 function dispose(){if(src)gl.deleteProgram(src);if(project)gl.deleteProgram(project);if(vao)gl.deleteVertexArray(vao);for(const x of [runTex,paletteTex,indexTex,sourceTex])if(x)gl.deleteTexture(x);if(fbo)gl.deleteFramebuffer(fbo);src=project=vao=runTex=paletteTex=indexTex=sourceTex=fbo=null;}
 try{
  src=createSceneProgram(gl,SOURCE_VERT,SOURCE_FRAG);project=createSceneProgram(gl,PROJECT_VERT,PROJECT_FRAG);vao=gl.createVertexArray();
  runTex=gl.createTexture();paletteTex=gl.createTexture();indexTex=gl.createTexture();sourceTex=gl.createTexture();fbo=gl.createFramebuffer();
  need(src&&project&&vao&&runTex&&paletteTex&&indexTex&&sourceTex&&fbo,"Rack source-grid GPU allocations failed");
  function texture(tex,w,h,filter,internal,format,type,b){gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,internal,w,h,0,format,type,b);}
  gl.activeTexture(gl.TEXTURE0);
  texture(runTex,meta.runWidth,meta.runHeight,gl.NEAREST,gl.R32UI,gl.RED_INTEGER,gl.UNSIGNED_INT,payload.runs);
  texture(paletteTex,meta.paletteWidth,meta.paletteHeight,gl.NEAREST,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,payload.palette);
  texture(indexTex,IW,IH,gl.NEAREST,gl.RG32UI,gl.RG_INTEGER,gl.UNSIGNED_INT,payload.index);
  texture(sourceTex,W,H,gl.LINEAR,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,sourceTex,0);need(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE&&gl.getError()===gl.NO_ERROR,"Source-grid FBO incomplete");
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  const tilesLoc=gl.getUniformLocation(src,"uTiles[0]"),runLoc=gl.getUniformLocation(src,"uRuns"),paletteLoc=gl.getUniformLocation(src,"uPalette"),indexLoc=gl.getUniformLocation(src,"uIndex"),rectLoc=gl.getUniformLocation(project,"uRect"),sizeLoc=gl.getUniformLocation(project,"uSize"),sourceLoc=gl.getUniformLocation(project,"uSource");
  need(tilesLoc&&runLoc&&paletteLoc&&indexLoc&&rectLoc&&sizeLoc&&sourceLoc,"Rack compressed source-grid program ABI");
  let uploads=3,sourceDraws=0,projectionDraws=0,prepared=false;
  function prepare(commands){
   need(commands.length===12,"Wrong original halo command count");
   for(let i=0;i<12;i++){const c=commands[i],r=meta.defs[i],a=c.alpha;need(c.shape==="radial"&&c.gradient.x===r.x&&c.gradient.y===r.y&&c.gradient.r===r.r&&Number.isFinite(a)&&a>=0&&a<=MAX_ALPHA+1e-9,"Actual source halo changed");
    const index=Math.max(0,Math.min(LEVELS,Math.round(a/MAX_ALPHA*LEVELS)));rows.set([r.rect[0],r.rect[1],index,0],i*4);
   }
   gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,W,H);gl.colorMask(true,true,true,true);gl.disable(gl.BLEND);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.DEPTH_TEST);gl.disable(gl.STENCIL_TEST);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
   gl.useProgram(src);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,runTex);gl.uniform1i(runLoc,0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,paletteTex);gl.uniform1i(paletteLoc,1);gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,indexTex);gl.uniform1i(indexLoc,2);gl.uniform4iv(tilesLoc,rows);gl.drawArraysInstanced(gl.TRIANGLES,0,6,12);sourceDraws++;
   need(gl.getError()===gl.NO_ERROR,"Source-grid draw GL error");prepared=true;
  }
  function draw(p,w,h){need(prepared,"No accepted source-grid pose");const [sx,sy,ox,oy]=p,[x,y,rw,rh]=RACK_BOX;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.DEPTH_TEST);gl.disable(gl.STENCIL_TEST);gl.disable(gl.SCISSOR_TEST);gl.useProgram(project);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,sourceTex);gl.uniform1i(sourceLoc,0);gl.uniform4f(rectLoc,x*sx+ox,y*sy+oy,rw*sx,rh*sy);gl.uniform2f(sizeLoc,w,h);gl.drawArrays(gl.TRIANGLES,0,6);projectionDraws++;need(gl.getError()===gl.NO_ERROR,"Source-grid projection GL error");}
  function readSource(){need(prepared,"No source grid");gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);const a=new Uint8Array(W*H*4),b=new Uint8Array(a.length);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,a);for(let y=0;y<H;y++)b.set(a.subarray(y*W*4,(y+1)*W*4),(H-1-y)*W*4);need(gl.getError()===gl.NO_ERROR,"Rack source-grid readback");gl.bindFramebuffer(gl.FRAMEBUFFER,null);return b;}
  return {prepare,draw,readSource,stats:()=>({immutableTextureUploads:uploads,sourceDraws,projectionDraws,immutableBytes:bytes.length,sourceBytes:W*H*4,perPoseUniformBytes:rows.byteLength,sourcePixelFragments:12*T*T,maxRunSearchIterations:12}),dispose};
 }catch(e){dispose();throw e;}
}
