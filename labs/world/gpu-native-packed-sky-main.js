// Optional actual packed backend sky program. GLSL strings are identical to
// the isolated actual 7f63ad shader; the full scene path is source-qualified
// only. No entry/default selection or actual browser claim.
import {isCanonicalPackedSkyRoot} from "./native-scene-order.js";
import {planHeldPackedSkyRoot} from "./native-packed-yuv-sky-probe.js";
const F=Object.freeze,need=(ok,s)=>{if(!ok)throw Error("Private packed sky: "+s);};
const VERT=`#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.0-1.0,0.0,1.0);}`;
const FRAG=`#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D uAtlas;
uniform vec4 uQuad;
uniform vec2 uViewport;
uniform vec4 uLumaClamp;
uniform vec4 uChromaClamp;
uniform int uEdge;
out vec4 color;
vec2 uvPlane(vec2 p,vec2 size,vec4 limits){
 vec2 uv=(vec2(2054.0,721.0)+clamp(p,vec2(0.0),size-1.0)+0.5)/vec2(3695.0,3340.0);
 return clamp(uv,limits.xy,limits.zw);
}
void main(){
 vec2 backing=vec2(gl_FragCoord.x,uViewport.y-gl_FragCoord.y);
 vec2 p=(backing-uQuad.xy)*vec2(1344.0,756.0)/uQuad.zw-0.5;
 if(uEdge==1){int i=int(gl_FragCoord.x);p=vec2((i&1)==0?-100.0:1443.0,(i&2)==0?-100.0:855.0);}
 float y=1.16438356*(texture(uAtlas,uvPlane(p,vec2(1344.0,756.0),uLumaClamp)).r*255.0-16.0);
 vec2 uv=texture(uAtlas,uvPlane(p*0.5-0.25,vec2(672.0,378.0),uChromaClamp)).gb*255.0-128.0;
 color=vec4(clamp(vec3(y+1.596027*uv.y,y-.391762*uv.x-.812968*uv.y,y+2.01723214*uv.x)/255.0,0.0,1.0),1.0);
}`;
function program(gl){
 const compile=(kind,text)=>{const s=gl.createShader(kind);need(s,"shader allocation");gl.shaderSource(s,text);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const log=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(log);}return s;};
 let a=null,b=null,p=null;
 try{a=compile(gl.VERTEX_SHADER,VERT);b=compile(gl.FRAGMENT_SHADER,FRAG);p=gl.createProgram();need(p,"program");gl.attachShader(p,a);gl.attachShader(p,b);gl.linkProgram(p);need(gl.getProgramParameter(p,gl.LINK_STATUS),gl.getProgramInfoLog(p));const result=p;p=null;return result;}
 finally{if(a)gl.deleteShader(a);if(b)gl.deleteShader(b);if(p)gl.deleteProgram(p);}
}

const PIXEL_STORE=["UNPACK_ALIGNMENT","UNPACK_ROW_LENGTH","UNPACK_IMAGE_HEIGHT","UNPACK_SKIP_PIXELS","UNPACK_SKIP_ROWS","UNPACK_SKIP_IMAGES","UNPACK_FLIP_Y_WEBGL","UNPACK_PREMULTIPLY_ALPHA_WEBGL","UNPACK_COLORSPACE_CONVERSION_WEBGL"];
const eq=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((x,i)=>x===b[i]);
// Only called synchronously from actual private boot row transaction.
export function uploadNativePackedSkyRaw(gl,texture,row,raw,guard){
 need(row.id==="sky"&&row.page===0&&eq(row.rect,[2054,721,1344,756])&&raw instanceof Uint8Array&&raw.byteLength===4064256&&row.rawSky?.bytes===raw.byteLength&&row.rawSky.sha256==="f93164eb5ae3aafa61bd492afa0527fb92bf7f4fe57f895de54d64567a203ac2"&&texture&&guard()===true,"exact RAW row/guard");
 const active=gl.getParameter(gl.ACTIVE_TEXTURE),pbo=gl.getParameter(gl.PIXEL_UNPACK_BUFFER_BINDING),saved=PIXEL_STORE.map(k=>[gl[k],gl.getParameter(gl[k])]);
 gl.activeTexture(gl.TEXTURE0);const binding=gl.getParameter(gl.TEXTURE_BINDING_2D);
 try{
  gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,null);
  for(const k of PIXEL_STORE)gl.pixelStorei(gl[k],k==="UNPACK_ALIGNMENT"?1:k==="UNPACK_COLORSPACE_CONVERSION_WEBGL"?gl.NONE:k==="UNPACK_FLIP_Y_WEBGL"||k==="UNPACK_PREMULTIPLY_ALPHA_WEBGL"?false:0);
  gl.bindTexture(gl.TEXTURE_2D,texture);gl.texSubImage2D(gl.TEXTURE_2D,0,row.rect[0],row.rect[1],row.rect[2],row.rect[3],gl.RGBA,gl.UNSIGNED_BYTE,raw);
  need(guard()===true,"RAW transfer guard");
 }finally{
  for(const [k,value] of saved)gl.pixelStorei(k,value);
  gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,pbo);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,binding);gl.activeTexture(active);
 }
 need(guard()===true,"RAW restoration guard");return true;
}
function noOtherSky(v,seen=new Set()){
 if(typeof v==="string"){need(v!=="sky","foreign or nested sky reference");return;}
 if(!v||typeof v!=="object"||seen.has(v))return;seen.add(v);
 for(const x of Object.values(v))noOtherSky(x,seen);
}
export function createNativePackedSkyMainOwner(gl,texture,atlas,{hidden,cacheOpaqueSky=false}){
 need(texture&&typeof hidden==="function"&&gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision>=23,"highp/atlas sky capability");
 let p=null,vao=null,pending=null,closed=false,draws=0,cache=null,cacheBuilds=0,cacheReleases=0,cacheBlits=0,shaderDraws=0;
 try{p=program(gl);vao=gl.createVertexArray();need(vao,"sky VAO");}catch(e){if(p)gl.deleteProgram(p);if(vao)gl.deleteVertexArray(vao);throw e;}
 const names=["uAtlas","uQuad","uViewport","uLumaClamp","uChromaClamp","uEdge"],uniforms=Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(p,n)]));
 if(names.some(n=>uniforms[n]===null)){gl.deleteProgram(p);gl.deleteVertexArray(vao);throw Error("Private sky shader ABI");}
 function prepare(commands,view){
  need(!closed&&!hidden()&&!pending&&Array.isArray(commands)&&commands.length>1&&isCanonicalPackedSkyRoot(commands[0],view),"exact compiler-issued first sky root");
  const root=commands[0],remaining=commands.slice(1);for(const c of remaining)noOtherSky(c);
  const plan=planHeldPackedSkyRoot({commands:F([root]),view,atlas});pending={root,view,plan,drawn:false};return remaining;
 }
 function releaseCache(){
  if(!cache)return;
  const old=cache;cache=null;cacheReleases++;
  if(!gl.isContextLost()){gl.deleteFramebuffer(old.fbo);gl.deleteTexture(old.texture);}
 }
 function makeCache(key,w,h){
  need(!cache&&!hidden()&&!gl.isContextLost()&&Number.isSafeInteger(w)&&Number.isSafeInteger(h)&&w>0&&h>0&&w*h<=2100000,"exact bounded visible sky-cache support");
  // First allocation only: save current texture state. Main-owned target
  // is explicit at the cache boundary; no new texture-state queries on hit.
  need(gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)===null&&gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)===null,"cache must start on main framebuffer");
  const active=gl.getParameter(gl.ACTIVE_TEXTURE);gl.activeTexture(gl.TEXTURE0);const prior=gl.getParameter(gl.TEXTURE_BINDING_2D);let t=null,fbo=null;
  try{
   t=gl.createTexture();fbo=gl.createFramebuffer();need(t&&fbo,"sky cache allocation");
   gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
   need(gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE&&!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"sky cache framebuffer guard");
   const result={key,w,h,texture:t,fbo};t=fbo=null;return result;
  }finally{
   gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,prior);gl.activeTexture(active);
   if(fbo)gl.deleteFramebuffer(fbo);if(t)gl.deleteTexture(t);
  }
 }
 function renderDirect(projection,canvas){
  const {root,plan}=pending,[sx,sy,dx,dy]=projection,q=root.quad,active=gl.getParameter(gl.ACTIVE_TEXTURE),priorProgram=gl.getParameter(gl.CURRENT_PROGRAM),priorVao=gl.getParameter(gl.VERTEX_ARRAY_BINDING),viewport=gl.getParameter(gl.VIEWPORT),mask=gl.getParameter(gl.COLOR_WRITEMASK),flags=[gl.BLEND,gl.DITHER,gl.SCISSOR_TEST,gl.STENCIL_TEST,gl.DEPTH_TEST].map(k=>[k,gl.isEnabled(k)]);
  need(viewport?.length===4&&mask?.length===4,"explicit parent state");gl.activeTexture(gl.TEXTURE0);const binding=gl.getParameter(gl.TEXTURE_BINDING_2D);
  try{
   for(const [k] of flags)gl.disable(k);gl.colorMask(true,true,true,true);gl.viewport(0,0,canvas.width,canvas.height);gl.bindTexture(gl.TEXTURE_2D,texture);gl.useProgram(p);gl.bindVertexArray(vao);
   gl.uniform1i(uniforms.uAtlas,0);gl.uniform4f(uniforms.uQuad,q[0]*sx+dx,q[1]*sy+dy,(q[2]-q[0])*sx,(q[5]-q[1])*sy);gl.uniform2f(uniforms.uViewport,canvas.width,canvas.height);gl.uniform4fv(uniforms.uLumaClamp,plan.inwardF32SamplerBounds.luma);gl.uniform4fv(uniforms.uChromaClamp,plan.inwardF32SamplerBounds.chroma);gl.uniform1i(uniforms.uEdge,0);
   gl.drawArrays(gl.TRIANGLES,0,3);need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"sky draw guard");
  }finally{
   gl.useProgram(priorProgram);gl.bindVertexArray(priorVao);gl.viewport(...viewport);gl.colorMask(...mask);for(const [k,on] of flags)on?gl.enable(k):gl.disable(k);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,binding);gl.activeTexture(active);
  }
  need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"sky state restore guard");shaderDraws++;
 }
 function draw(projection,rects,canvas){
  need(!closed&&!hidden()&&pending&&!pending.drawn&&isCanonicalPackedSkyRoot(pending.root,pending.view)&&eq(projection,pending.view.projection)&&rects.length===1&&eq(rects[0],[0,0,canvas.width,canvas.height])&&canvas.width===pending.view.width&&canvas.height===pending.view.height,"sky current full backing");
  if(!cacheOpaqueSky){renderDirect(projection,canvas);pending.drawn=true;draws++;return 1;}
  // The packed sky writes opaque color to every single pixel with no
  // animation. Exact key includes the projected canonical root, viewport
  // and original immutable luma/chroma sampler bounds. No CPU raster.
  const w=canvas.width,h=canvas.height,key=JSON.stringify([w,h,projection,pending.root.quad,pending.plan.inwardF32SamplerBounds]);
  if(cache&&cache.key!==key)releaseCache();
  const rebuild=!cache;
  if(rebuild){
   const next=makeCache(key,w,h);
   try{
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,next.fbo);
    renderDirect(projection,canvas);
    need(!hidden()&&!gl.isContextLost(),"visible sky cache creation");
    cache=next;cacheBuilds++;
   }catch(error){if(!gl.isContextLost()){gl.deleteFramebuffer(next.fbo);gl.deleteTexture(next.texture);}throw error;}
   finally{gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);}
  }
  need(cache.key===key&&cache.w===w&&cache.h===h&&!hidden(),"exact current resident sky");
  // The owner is invoked only at the main full-canvas clear. Blit does not
  // touch program/VAO/texture state; color is the same opaque RGBA8 result.
  // Preserve both existing draw and restore error guards on every frame.
  const scissor=gl.isEnabled(gl.SCISSOR_TEST);
  try{
   gl.disable(gl.SCISSOR_TEST);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,cache.fbo);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
   gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
   need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"sky cache blit guard");
  }finally{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);if(scissor)gl.enable(gl.SCISSOR_TEST);else gl.disable(gl.SCISSOR_TEST);}
  need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"sky cache state restore guard");
  cacheBlits++;pending.drawn=true;draws++;return rebuild?2:1;
 }
 return F({prepare,draw,finish(){need(pending?.drawn,"sky was not drawn exactly once");pending=null;},abort(){pending=null;},park(){if(cacheOpaqueSky)releaseCache();},dispose(){if(closed)return;closed=true;pending=null;releaseCache();gl.deleteProgram(p);gl.deleteVertexArray(vao);},snapshot:()=>F({draws,closed,pending:!!pending,shader:"isolated-qualified-highp-two-sample",sourceOnlyFullWorld:true,...(cacheOpaqueSky?{opaqueCache:{resident:!!cache,pixels:cache?cache.w*cache.h:0,bytes:cache?cache.w*cache.h*4:0,builds:cacheBuilds,releases:cacheReleases,blits:cacheBlits,shaderDraws}}:{})})});
}
