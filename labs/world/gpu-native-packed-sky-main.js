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
// Optional one-live-view RGBA cache. The packed YUV texture, source
// registration, interpolation and original color conversion are unchanged.
// No CPU readback/upload; on a view miss, render the exact shader once to an
// RGBA8 framebuffer, then copy the same device pixels without resampling.
export function createNativePackedSkyMainOwner(gl,texture,atlas,{hidden,viewCache=false,cachePixelLimit=2100000}){
 need(texture&&typeof hidden==="function"&&typeof viewCache==="boolean"&&Number.isSafeInteger(cachePixelLimit)&&cachePixelLimit>0&&cachePixelLimit<=2100000&&gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision>=23,"highp/atlas sky capability");
 let p=null,vao=null,pending=null,closed=false,draws=0,cache=null,conversions=0,blits=0,allocations=0,releases=0,peakPixels=0;
 const maxTexture=viewCache?gl.getParameter(gl.MAX_TEXTURE_SIZE):0;
 try{p=program(gl);vao=gl.createVertexArray();need(vao,"sky VAO");}catch(e){if(p)gl.deleteProgram(p);if(vao)gl.deleteVertexArray(vao);throw e;}
 const names=["uAtlas","uQuad","uViewport","uLumaClamp","uChromaClamp","uEdge"],uniforms=Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(p,n)]));
 if(names.some(n=>uniforms[n]===null)){gl.deleteProgram(p);gl.deleteVertexArray(vao);throw Error("Private sky shader ABI");}
 function prepare(commands,view){
  need(!closed&&!hidden()&&!pending&&Array.isArray(commands)&&commands.length>1&&isCanonicalPackedSkyRoot(commands[0],view),"exact compiler-issued first sky root");
  const root=commands[0],remaining=commands.slice(1);for(const c of remaining)noOtherSky(c);
  const plan=planHeldPackedSkyRoot({commands:F([root]),view,atlas});pending={root,view,plan,drawn:false};return remaining;
 }
 function retireCache(){
  if(!cache)return;const c=cache;cache=null;gl.deleteFramebuffer(c.fbo);gl.deleteTexture(c.tex);releases++;
 }
 function park(){pending=null;retireCache();}
 function createCache(key,w,h){
  need(viewCache&&!cache&&Number.isSafeInteger(w)&&Number.isSafeInteger(h)&&w>0&&h>0&&w<=maxTexture&&h<=maxTexture&&w*h<=cachePixelLimit,"bounded current-view cache dimensions");
  const tex=gl.createTexture(),fbo=gl.createFramebuffer();
  if(!tex||!fbo){if(tex)gl.deleteTexture(tex);if(fbo)gl.deleteFramebuffer(fbo);throw Error("Private packed sky: current-view cache allocation");}
  try{
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
   gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
   need(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE&&!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"complete current-view RGBA8 cache");
   cache={key,w,h,tex,fbo,valid:false};allocations++;peakPixels=Math.max(peakPixels,w*h);
  }catch(e){gl.deleteFramebuffer(fbo);gl.deleteTexture(tex);throw e;}
 }
 function copyCache(w,h){
  need(cache?.valid&&cache.w===w&&cache.h===h&&!hidden()&&!gl.isContextLost(),"current sealed RGBA8 sky cache");
  // Only the full main backing can consume this root. Explicitly preserve the
  // parent framebuffer/scissor state; no unrelated GL state is modified.
  const read=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),draw=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING),scissor=gl.isEnabled(gl.SCISSOR_TEST);
  need(read===null&&draw===null,"exact main framebuffer for sky copy");
  try{
   gl.disable(gl.SCISSOR_TEST);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,cache.fbo);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
   gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
   need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"sky cache copy guard");
  }catch(e){retireCache();throw e;}
  finally{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,draw);scissor?gl.enable(gl.SCISSOR_TEST):gl.disable(gl.SCISSOR_TEST);}
  need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"sky cache copy state restore guard");blits++;
 }
 function draw(projection,rects,canvas){
  need(!closed&&!hidden()&&pending&&!pending.drawn&&isCanonicalPackedSkyRoot(pending.root,pending.view)&&eq(projection,pending.view.projection)&&rects.length===1&&eq(rects[0],[0,0,canvas.width,canvas.height])&&canvas.width===pending.view.width&&canvas.height===pending.view.height,"sky current full backing");
  const {root,plan}=pending,[sx,sy,dx,dy]=projection,q=root.quad,w=canvas.width,h=canvas.height,key=viewCache?JSON.stringify([w,h,...projection,...q,...plan.inwardF32SamplerBounds.luma,...plan.inwardF32SamplerBounds.chroma]):null;
  if(viewCache&&cache?.key===key&&cache.valid){copyCache(w,h);pending.drawn=true;draws++;return 1;}
  const active=gl.getParameter(gl.ACTIVE_TEXTURE),priorProgram=gl.getParameter(gl.CURRENT_PROGRAM),priorVao=gl.getParameter(gl.VERTEX_ARRAY_BINDING),viewport=gl.getParameter(gl.VIEWPORT),mask=gl.getParameter(gl.COLOR_WRITEMASK),flags=[gl.BLEND,gl.DITHER,gl.SCISSOR_TEST,gl.STENCIL_TEST,gl.DEPTH_TEST].map(k=>[k,gl.isEnabled(k)]);
  const read=viewCache?gl.getParameter(gl.READ_FRAMEBUFFER_BINDING):null,draw=viewCache?gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING):null;
  need(viewport?.length===4&&mask?.length===4&&(!viewCache||read===null&&draw===null),"explicit parent state");gl.activeTexture(gl.TEXTURE0);const binding=gl.getParameter(gl.TEXTURE_BINDING_2D);
  try{
   if(viewCache){retireCache();createCache(key,w,h);}
   for(const [k] of flags)gl.disable(k);gl.colorMask(true,true,true,true);gl.viewport(0,0,w,h);gl.bindTexture(gl.TEXTURE_2D,texture);gl.useProgram(p);gl.bindVertexArray(vao);
   gl.uniform1i(uniforms.uAtlas,0);gl.uniform4f(uniforms.uQuad,q[0]*sx+dx,q[1]*sy+dy,(q[2]-q[0])*sx,(q[5]-q[1])*sy);gl.uniform2f(uniforms.uViewport,w,h);gl.uniform4fv(uniforms.uLumaClamp,plan.inwardF32SamplerBounds.luma);gl.uniform4fv(uniforms.uChromaClamp,plan.inwardF32SamplerBounds.chroma);gl.uniform1i(uniforms.uEdge,0);
   gl.drawArrays(gl.TRIANGLES,0,3);need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"sky draw guard");
   if(viewCache){cache.valid=true;conversions++;}
  }catch(e){if(viewCache)retireCache();throw e;}
  finally{
   if(viewCache){gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,draw);}
   gl.useProgram(priorProgram);gl.bindVertexArray(priorVao);gl.viewport(...viewport);gl.colorMask(...mask);for(const [k,on] of flags)on?gl.enable(k):gl.disable(k);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,binding);gl.activeTexture(active);
  }
  need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"sky state restore guard");
  if(viewCache)copyCache(w,h);pending.drawn=true;draws++;return viewCache?2:1;
 }
 return F({prepare,draw,park,finish(){need(pending?.drawn,"sky was not drawn exactly once");pending=null;},abort(){pending=null;},dispose(){if(closed)return;closed=true;pending=null;retireCache();gl.deleteProgram(p);gl.deleteVertexArray(vao);},snapshot:()=>F({draws,closed,pending:!!pending,shader:"isolated-qualified-highp-two-sample",sourceOnlyFullWorld:true,...(viewCache?{viewCache:F({enabled:true,conversions,blits,allocations,releases,allocatedPixels:cache?cache.w*cache.h:0,peakPixels,cap:cachePixelLimit,valid:cache?.valid??false,key:cache?.key??null})}:{})})});
}
