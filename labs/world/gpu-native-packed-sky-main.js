// Optional actual packed backend sky program. GLSL strings are identical to
// the isolated actual 7f63ad shader; the full scene path is source-qualified
// only. No entry/default selection or actual browser claim.
import {isCanonicalPackedSkyRoot} from "./native-scene-order.js";
import {planHeldPackedSkyRoot} from "./native-packed-yuv-sky-probe.js";
const F=Object.freeze,need=(ok,s)=>{if(!ok)throw Error("Private packed sky: "+s);};
const VERT=`#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.0-1.0,0.0,1.0);}`;
import {OPAQUE_SKY_MAX_RECTS} from "./native-opaque-sky-coverage.js";
const VERT_CULL=`#version 300 es
precision highp float;
uniform vec2 uViewport;
uniform vec4 uRects[64];
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);
 vec4 r=uRects[gl_InstanceID];vec2 p=mix(r.xy,r.zw,c);
 gl_Position=vec4(p/uViewport*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`;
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
function program(gl,vertex=VERT){
 const compile=(kind,text)=>{const s=gl.createShader(kind);need(s,"shader allocation");gl.shaderSource(s,text);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const log=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(log);}return s;};
 let a=null,b=null,p=null;
 try{a=compile(gl.VERTEX_SHADER,vertex);b=compile(gl.FRAGMENT_SHADER,FRAG);p=gl.createProgram();need(p,"program");gl.attachShader(p,a);gl.attachShader(p,b);gl.linkProgram(p);need(gl.getProgramParameter(p,gl.LINK_STATUS),gl.getProgramInfoLog(p));const result=p;p=null;return result;}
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
export function createNativePackedSkyMainOwner(gl,texture,atlas,{hidden,opaqueCull=null}){
 need(texture&&typeof hidden==="function"&&gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision>=23,"highp/atlas sky capability");
 let p=null,cullProgram=null,cullUniforms=null,cullRectUniform=null,vao=null,pending=null,closed=false,draws=0,cullPlan=null,cullKey=null,uploadedKey=null,cullGenerations=0,cullDraws=0,savedFragments=0;
 try{p=program(gl);vao=gl.createVertexArray();need(vao,"sky VAO");}catch(e){if(p)gl.deleteProgram(p);if(vao)gl.deleteVertexArray(vao);throw e;}
 const names=["uAtlas","uQuad","uViewport","uLumaClamp","uChromaClamp","uEdge"],uniforms=Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(p,n)]));
 if(names.some(n=>uniforms[n]===null)){gl.deleteProgram(p);gl.deleteVertexArray(vao);throw Error("Private sky shader ABI");}
 if(opaqueCull&&gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS)>=OPAQUE_SKY_MAX_RECTS+2){
  try{cullProgram=program(gl,VERT_CULL);cullUniforms=Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(cullProgram,n)]));cullRectUniform=gl.getUniformLocation(cullProgram,"uRects[0]");need(cullRectUniform!==null&&names.every(n=>cullUniforms[n]!==null),"sky cull shader ABI");}
  catch(e){if(cullProgram)gl.deleteProgram(cullProgram);gl.deleteVertexArray(vao);gl.deleteProgram(p);throw e;}
 }
 function prepare(commands,view,mode,key){
  need(!closed&&!hidden()&&!pending&&Array.isArray(commands)&&commands.length>1&&isCanonicalPackedSkyRoot(commands[0],view),"exact compiler-issued first sky root");
  const root=commands[0],remaining=commands.slice(1);for(const c of remaining)noOtherSky(c);
  const plan=planHeldPackedSkyRoot({commands:F([root]),view,atlas});
  if(cullProgram){
   if(mode==="linear")opaqueCull.guard(remaining);
   if(cullKey!==key){cullPlan=opaqueCull.build(view,mode,key);cullKey=key;cullGenerations++;}
  }
  pending={root,view,plan,drawn:false};return remaining;
 }
 function draw(projection,rects,canvas){
  need(!closed&&!hidden()&&pending&&!pending.drawn&&isCanonicalPackedSkyRoot(pending.root,pending.view)&&eq(projection,pending.view.projection)&&rects.length===1&&eq(rects[0],[0,0,canvas.width,canvas.height])&&canvas.width===pending.view.width&&canvas.height===pending.view.height,"sky current full backing");
  const selected=cullProgram&&cullPlan?.rects,currProgram=selected?cullProgram:p,u=selected?cullUniforms:uniforms;const {root,plan}=pending,[sx,sy,dx,dy]=projection,q=root.quad,active=gl.getParameter(gl.ACTIVE_TEXTURE),priorProgram=gl.getParameter(gl.CURRENT_PROGRAM),priorVao=gl.getParameter(gl.VERTEX_ARRAY_BINDING),viewport=gl.getParameter(gl.VIEWPORT),mask=gl.getParameter(gl.COLOR_WRITEMASK),flags=[gl.BLEND,gl.DITHER,gl.SCISSOR_TEST,gl.STENCIL_TEST,gl.DEPTH_TEST].map(k=>[k,gl.isEnabled(k)]);
  need(viewport?.length===4&&mask?.length===4,"explicit parent state");gl.activeTexture(gl.TEXTURE0);const binding=gl.getParameter(gl.TEXTURE_BINDING_2D);
  try{
   for(const [k] of flags)gl.disable(k);gl.colorMask(true,true,true,true);gl.viewport(0,0,canvas.width,canvas.height);gl.bindTexture(gl.TEXTURE_2D,texture);gl.useProgram(currProgram);gl.bindVertexArray(vao);
   gl.uniform1i(u.uAtlas,0);gl.uniform4f(u.uQuad,q[0]*sx+dx,q[1]*sy+dy,(q[2]-q[0])*sx,(q[5]-q[1])*sy);gl.uniform2f(u.uViewport,canvas.width,canvas.height);gl.uniform4fv(u.uLumaClamp,plan.inwardF32SamplerBounds.luma);gl.uniform4fv(u.uChromaClamp,plan.inwardF32SamplerBounds.chroma);gl.uniform1i(u.uEdge,0);
   if(selected){
    if(uploadedKey!==cullKey){gl.uniform4fv(cullRectUniform,new Float32Array(selected.flat()));uploadedKey=cullKey;}
    gl.drawArraysInstanced(gl.TRIANGLES,0,6,selected.length);
   }else gl.drawArrays(gl.TRIANGLES,0,3);
   need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"sky draw guard");
  }finally{
   gl.useProgram(priorProgram);gl.bindVertexArray(priorVao);gl.viewport(...viewport);gl.colorMask(...mask);for(const [k,on] of flags)on?gl.enable(k):gl.disable(k);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,binding);gl.activeTexture(active);
  }
  need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"sky state restore guard");pending.drawn=true;draws++;if(selected){cullDraws++;savedFragments+=cullPlan.saved;}return 1;
 }
 return F({prepare,draw,finish(){need(pending?.drawn,"sky was not drawn exactly once");pending=null;},abort(){pending=null;},dispose(){if(closed)return;closed=true;pending=null;gl.deleteProgram(p);gl.deleteVertexArray(vao);if(cullProgram)gl.deleteProgram(cullProgram);},snapshot:()=>F({draws,closed,pending:!!pending,shader:"isolated-qualified-highp-two-sample",sourceOnlyFullWorld:true,...(opaqueCull?{opaqueCull:{enabled:!!cullProgram,cullDraws,savedFragments,cullGenerations,rects:cullPlan?.rects?.length??0,reason:cullPlan?.reason??"vertex-uniform-budget",viewKey:cullKey}}:{})})});
}
