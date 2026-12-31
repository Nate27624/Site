// Optional GPU-local coverage experiments. Canonical target texture remains
// original source size, premultiplied RGBA8. No CPU raster/upload/readback.
// Neither path is Canvas-qualified by construction: test actual authored clips.
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
const positive=n=>Number.isSafeInteger(n)&&n>0;
const fail=(ok,why)=>{if(!ok)throw Error(why)};
export const LOCAL_AA_DEFAULT_BYTES=8*1024*1024;
export function planLocalCoverage(spec,{allowDiagnosticCoverage=false,maxEdge=4096}={}){
 const c=spec.coverage;if(c===undefined||c===null)return null;
 fail(positive(spec.width)&&positive(spec.height)&&positive(maxEdge)&&c&&typeof c==="object"&&!Array.isArray(c),"Invalid local AA dimensions");
 let mode=c.mode,scale=1,samples=1;
 if(mode==="supersample"){
  fail(Object.keys(c).every(k=>["mode","factor","diagnosticOnly"].includes(k)),"Unknown supersample option");
  scale=c.factor;fail([2,4,8].includes(scale),"Local supersample must be 2x or 4x (8x diagnostic)");
  fail(scale!==8||allowDiagnosticCoverage&&c.diagnosticOnly===true,"8x local coverage is diagnostic only");
  fail(c.diagnosticOnly===undefined||typeof c.diagnosticOnly==="boolean","Invalid diagnostic coverage flag");
 }else if(mode==="msaa"){
  fail(Object.keys(c).every(k=>["mode","samples"].includes(k))&&[2,4].includes(c.samples),"MSAA sample count must be 2 or 4");
  samples=c.samples;
 }else throw Error("Unknown local AA mode");
 const width=spec.width*scale,height=spec.height*scale;
 fail(positive(width)&&positive(height)&&width<=maxEdge&&height<=maxEdge,"Local AA work target exceeds edge budget");
 const pixelSamples=width*height*samples,stencil=!!spec.stencil,workBytes=pixelSamples*(4+(stencil?1:0)),resolvedBytes=spec.width*spec.height*4;
 fail(positive(pixelSamples)&&positive(workBytes)&&positive(resolvedBytes),"Local AA byte overflow");
 return Object.freeze({mode,width,height,scale,samples,stencil,pixelSamples,workBytes,resolvedBytes,totalBytes:workBytes+resolvedBytes,diagnosticOnly:c.diagnosticOnly===true});
}
const VERT=`#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}`;
const FRAG=`#version 300 es
precision highp float;precision highp int;
uniform sampler2D uWork;uniform int uFactor;out vec4 color;
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy)*uFactor;vec4 sum=vec4(0.);
 for(int y=0;y<8;y++){if(y>=uFactor)break;for(int x=0;x<8;x++){if(x>=uFactor)break;sum+=texelFetch(uWork,p+ivec2(x,y),0);}}
 color=sum/float(uFactor*uFactor);
}`;
export function createLocalCoverageResolver(gl){
 let program=null,vao=null,uniforms=null,closed=false;
 function dispose(){if(closed)return;closed=true;if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);vao=program=null;}
 function initialize(){
  fail(!closed,"Local AA resolver closed");if(program)return;
  try{
   program=createSceneProgram(gl,VERT,FRAG);vao=gl.createVertexArray();fail(program&&vao,"Local AA box resolver allocation");
   uniforms={work:gl.getUniformLocation(program,"uWork"),factor:gl.getUniformLocation(program,"uFactor")};
   fail(Object.values(uniforms).every(u=>u!==null),"Local AA resolver ABI");
  }catch(e){dispose();throw e}
 }
 function resolveTexture(texture,dest,width,height,factor){
  initialize();
  gl.bindFramebuffer(gl.FRAMEBUFFER,dest);gl.viewport(0,0,width,height);
  gl.disable(gl.BLEND);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.disable(gl.DEPTH_TEST);
  gl.colorMask(true,true,true,true);gl.useProgram(program);gl.bindVertexArray(vao);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(uniforms.work,0);gl.uniform1i(uniforms.factor,factor);
  gl.drawArrays(gl.TRIANGLES,0,3);gl.bindTexture(gl.TEXTURE_2D,null);
 }
 function allocate(spec,plan,{hidden=()=>false}={}){
  fail(!closed&&!hidden()&&plan,"Hidden/closed local AA allocation");
  const {mode,width,height,scale,samples,stencil}=plan;
  const maxTexture=gl.getParameter(gl.MAX_TEXTURE_SIZE),maxRenderbuffer=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
  fail(width<=maxRenderbuffer&&height<=maxRenderbuffer&&(mode!=="supersample"||width<=maxTexture&&height<=maxTexture),"Physical GL AA target dimension unsupported");
  let fbo=null,tex=null,colorBuffer=null,stencilBuffer=null,disposed=false;
  function cleanup(){if(disposed)return;disposed=true;if(stencilBuffer)gl.deleteRenderbuffer(stencilBuffer);if(colorBuffer)gl.deleteRenderbuffer(colorBuffer);if(tex)gl.deleteTexture(tex);if(fbo)gl.deleteFramebuffer(fbo);}
  function renderbuffer(format){
   const r=gl.createRenderbuffer();fail(r,"Local AA renderbuffer allocation");
   try{gl.bindRenderbuffer(gl.RENDERBUFFER,r);
    if(mode==="msaa"){const supported=Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES)??[]);fail(samples<=gl.getParameter(gl.MAX_SAMPLES)&&supported.includes(samples),"HOLD local AA MSAA sample count unsupported");gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,format,width,height);}
    else gl.renderbufferStorage(gl.RENDERBUFFER,format,width,height);
    return r;
   }catch(e){gl.deleteRenderbuffer(r);throw e}
  }
  try{
   fbo=gl.createFramebuffer();fail(fbo,"Local AA work framebuffer allocation");gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
   if(mode==="supersample"){
    tex=gl.createTexture();fail(tex,"Local AA work texture allocation");gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
   }else{
    colorBuffer=renderbuffer(gl.RGBA8);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,colorBuffer);
   }
   if(stencil){stencilBuffer=renderbuffer(gl.STENCIL_INDEX8);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.STENCIL_ATTACHMENT,gl.RENDERBUFFER,stencilBuffer);}
   fail(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"HOLD local AA work framebuffer incomplete");
   fail(gl.getError()===gl.NO_ERROR,"Local AA work framebuffer GL error");
   return Object.freeze({fbo,width,height,stencil,scale,mode,plan,resolve(dest){
    fail(!disposed&&!closed&&!hidden()&&dest&&dest!==fbo,"Invalid local AA resolve");
    // No sRGB/straight-alpha conversion: average premultiplied source samples.
    gl.disable(gl.SCISSOR_TEST);
    if(mode==="msaa"){
     // A multisample FBO is not a promise that gl_FragCoord-dependent
     // discard runs at each sample. Real source comparisons are mandatory.
     gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,dest);
     gl.blitFramebuffer(0,0,width,height,0,0,spec.width,spec.height,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    }else resolveTexture(tex,dest,spec.width,spec.height,scale);
    fail(gl.getError()===gl.NO_ERROR,"Local AA resolve GL error");
   },dispose:cleanup});
  }catch(e){cleanup();throw e}
 }
 return {allocate,dispose};
}
