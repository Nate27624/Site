// Native destination-device-space alpha shadow target.
// GPU-only separable filter: original affine sprite -> bounded RGBA8 mask,
// horizontal convolution -> reused RGBA8 scratch, vertical convolution/tint
// directly into current parent framebuffer under its original clip/stencil.
// No runtime Canvas raster, source texture upload, or GPU readback.
import {createSceneProgram} from '../../src/engine/render/scene-v2/gpu-backend.js';
import {colorPremultiplied} from './gpu-native-shapes.js';
export const SHADOW_MAX_RADIUS=16;
export const SHADOW_VERTEX=`#version 300 es
uniform vec2 uTarget;uniform vec4 uRect;
void main(){
 int n=gl_VertexID;vec2 q=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);
 vec2 p=uRect.xy+q*uRect.zw;
 gl_Position=vec4(p/uTarget*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
}`;
export const SHADOW_FRAGMENT=`#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uAlpha;
uniform vec2 uTarget;uniform vec4 uRect;uniform ivec2 uActive;
uniform int uMode;uniform int uRadius;uniform float uWeights[17];
uniform vec4 uTint;
out vec4 color;
float alphaAt(ivec2 p){
 if(any(lessThan(p,ivec2(0)))||any(greaterThanEqual(p,uActive)))return 0.;
 return texelFetch(uAlpha,p,0).a;
}
void main(){
 ivec2 p;
 if(uMode==0)p=ivec2(gl_FragCoord.xy);
 else{
  ivec2 top=ivec2(floor(vec2(gl_FragCoord.x,uTarget.y-gl_FragCoord.y)-uRect.xy));
  p=ivec2(top.x,uActive.y-1-top.y);
 }
 float a=0.;
 for(int k=-16;k<=16;k++){
  if(abs(k)>uRadius)continue;
  a+=alphaAt(p+(uMode==0?ivec2(k,0):ivec2(0,k)))*uWeights[abs(k)];
 }
 color=uMode==0?vec4(0.,0.,0.,a):uTint*a;
}`;
const finite=a=>Array.isArray(a)&&a.every(Number.isFinite);
export function validateShadowKernel(kernel,{qualifiedProofSHA=null,allowUnqualifiedFixture=false}={}){
 if(!kernel||!Number.isFinite(kernel.nativeBlur)||kernel.nativeBlur<0||!finite(kernel.weights)||!kernel.weights.length||kernel.weights.length>SHADOW_MAX_RADIUS+1||kernel.weights.some(x=>x<0)||kernel.format!=='rgba8-separable')throw Error('Invalid native shadow kernel');
 const sum=kernel.weights[0]+2*kernel.weights.slice(1).reduce((a,b)=>a+b,0);
 if(Math.abs(sum-1)>1e-6)throw Error('Unnormalized native shadow kernel');
 if(kernel.qualified===true){
  if(!/^[a-f0-9]{64}$/.test(qualifiedProofSHA??'')||kernel.proofSHA256!==qualifiedProofSHA)throw Error('Unpinned native browser shadow proof');
 }else if(!(allowUnqualifiedFixture&&kernel.qualified===false))throw Error('HOLD native browser shadow kernel unqualified');
 return Object.freeze({nativeBlur:kernel.nativeBlur,radius:kernel.weights.length-1,weights:Object.freeze(kernel.weights.slice()),qualified:kernel.qualified===true});
}
export function planDestinationShadow(command,projection,kernel,{maxWidth=256,maxHeight=256,maxPixels=65536}={}){
 if(command.kind!=='native-sprite-shadow'||command.sourceSpriteFollows!==true||command.parentLocal!==null||!command.key||!finite(command.source)||command.source.length!==4||command.source[2]<=0||command.source[3]<=0||!finite(command.quad)||command.quad.length!==8||!Number.isFinite(command.alpha)||command.alpha<0||command.alpha>1)throw Error('Unsupported source shadow sprite');
 const sh=command.shadow;
 if(!sh||sh.units!=='destination-canvas-pixels'||sh.blur!==kernel.nativeBlur||!finite(sh.offset)||sh.offset.length!==2||!sh.offset.every(Number.isSafeInteger))throw Error('Unsupported native blur/offset');
 if(!finite(projection)||projection.length!==4||projection[0]<=0||projection[1]<=0)throw Error('Invalid shadow projection');
 const [sx,sy,ox,oy]=projection,q=command.quad.map((v,i)=>i%2?v*sy+oy:v*sx+ox),[x,y,X,Y,U,V,Q,R]=q;
 if(Math.abs(Q-X-U+x)>1e-5||Math.abs(R-Y-V+y)>1e-5||Math.abs((X-x)*(V-y)-(U-x)*(Y-y))<1e-8)throw Error('Unsupported non-affine shadow transform');
 const pad=kernel.radius+2,l=Math.floor(Math.min(x,X,U,Q))-pad,t=Math.floor(Math.min(y,Y,V,R))-pad,r=Math.ceil(Math.max(x,X,U,Q))+pad,b=Math.ceil(Math.max(y,Y,V,R))+pad,w=r-l,h=b-t;
 if(w<=0||h<=0||w>maxWidth||h>maxHeight||w*h>maxPixels)throw Error('Native shadow target capacity');
 // Source alpha drawn UNCLIPPED into its native destination-pixel target;
 // original water/foreground clip is applied only to composited shadow/body.
 // Source sprite shader supplies original source alpha including globalAlpha.
 const sprite={key:command.key,source:command.source.slice(),quad:command.quad.slice(),alpha:command.alpha,parentLocal:null};
 return {sprite,width:w,height:h,origin:[l,t],sourceProjection:[sx,sy,ox-l,oy-t],destination:[l+sh.offset[0],t+sh.offset[1],w,h],tint:colorPremultiplied(sh.color,1),clip:command.clip??null};
}
export function createGpuDestinationShadow(gl,{kernel,qualifiedProofSHA=null,allowUnqualifiedFixture=false,hidden=()=>document.hidden,maxWidth=256,maxHeight=256,maxPixels=65536}={}){
 const k=validateShadowKernel(kernel,{qualifiedProofSHA,allowUnqualifiedFixture});
 if(!Number.isSafeInteger(maxWidth)||!Number.isSafeInteger(maxHeight)||maxWidth<1||maxHeight<1||maxWidth*maxHeight>maxPixels||maxWidth>gl.getParameter(gl.MAX_TEXTURE_SIZE)||maxHeight>gl.getParameter(gl.MAX_TEXTURE_SIZE))throw Error('Invalid bounded GPU shadow capacity');
 let program=null,vao=null,mask=null,ping=null,closed=false,active=false,passes=0,frames=0,allocated=0;
 function target(){
  const texture=gl.createTexture(),framebuffer=gl.createFramebuffer();if(!texture||!framebuffer){if(texture)gl.deleteTexture(texture);if(framebuffer)gl.deleteFramebuffer(framebuffer);throw Error('Shadow target allocation')}
  try{
   gl.bindTexture(gl.TEXTURE_2D,texture);for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST);
   for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,maxWidth,maxHeight,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Shadow framebuffer incomplete');
   allocated+=maxWidth*maxHeight;return {texture,framebuffer};
  }catch(e){gl.deleteTexture(texture);gl.deleteFramebuffer(framebuffer);throw e}
 }
 function dispose(){if(closed)return;closed=true;for(const q of [mask,ping])if(q){gl.deleteTexture(q.texture);gl.deleteFramebuffer(q.framebuffer)}
  if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);mask=ping=vao=program=null;allocated=0}
 // Constructor is called only at shared engine setup with default framebuffer
 // bound. It restores that binding before returning. No hot-path GL queries.
 try{
  if(hidden())throw Error('Hidden shadow initialization');
  program=createSceneProgram(gl,SHADOW_VERTEX,SHADOW_FRAGMENT);vao=gl.createVertexArray();if(!program||!vao)throw Error('Shadow program allocation');
  gl.activeTexture(gl.TEXTURE0);mask=target();ping=target();gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 }catch(e){gl.bindFramebuffer(gl.FRAMEBUFFER,null);dispose();throw e}
 const uniform=Object.fromEntries(['uAlpha','uTarget','uRect','uActive','uMode','uRadius','uWeights[0]','uTint'].map(n=>[n,gl.getUniformLocation(program,n)]));
 if(Object.values(uniform).some(v=>v===null)){dispose();throw Error('Native shadow shader ABI')}
 const weights=new Float32Array(SHADOW_MAX_RADIUS+1);weights.set(k.weights);
 function filter(mode,texture,rect,width,height,w,h,tint){
  gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.uniform1i(uniform.uAlpha,0);gl.uniform2f(uniform.uTarget,width,height);gl.uniform4fv(uniform.uRect,rect);gl.uniform2i(uniform.uActive,w,h);
  gl.uniform1i(uniform.uMode,mode);gl.uniform1i(uniform.uRadius,k.radius);gl.uniform1fv(uniform['uWeights[0]'],weights);gl.uniform4fv(uniform.uTint,tint);
  gl.drawArrays(gl.TRIANGLES,0,6);passes++;
 }
 function render(command,projection,{parentWidth,parentHeight,drawSource,restoreParent}={}){
  if(closed||hidden())return false;
  if(active||!Number.isSafeInteger(parentWidth)||!Number.isSafeInteger(parentHeight)||parentWidth<=0||parentHeight<=0||typeof drawSource!=='function'||typeof restoreParent!=='function')throw Error('Invalid native shadow render scope');
  const p=planDestinationShadow(command,projection,k,{maxWidth,maxHeight,maxPixels});active=true;
  let restored=false;function restore(){restoreParent();restored=true}
  try{
   // Source pass: common renderer draws exact affine sprite alpha into
   // transparent native destination-pixel target. No parent clip here.
   gl.bindFramebuffer(gl.FRAMEBUFFER,mask.framebuffer);gl.viewport(0,0,p.width,p.height);
   gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.disable(gl.DEPTH_TEST);gl.colorMask(true,true,true,true);
   gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,p.width,p.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   drawSource(p.sprite,p.sourceProjection,[[0,0,p.width,p.height]],p.width,p.height);passes++;
   // Horizontal pass writes active region only; fetch outside active = zero.
   gl.bindFramebuffer(gl.FRAMEBUFFER,ping.framebuffer);gl.viewport(0,0,p.width,p.height);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.disable(gl.BLEND);
   filter(0,mask.texture,[0,0,p.width,p.height],p.width,p.height,p.width,p.height,[0,0,0,0]);
   // Parent owner explicitly restores framebuffer/viewport/scissor/stencil.
   // Then tint and vertical convolution blend once in destination space.
   restore();gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   filter(1,ping.texture,p.destination,parentWidth,parentHeight,p.width,p.height,p.tint);frames++;
   return true;
  }finally{try{if(!restored)restore()}finally{active=false}}
 }
 return {render,dispose,snapshot:()=>({frames,passes,allocatedPixels:allocated,allocationBytes:allocated*4,capacity:[maxWidth,maxHeight],kernelQualified:k.qualified,closed,immutableUploads:0})};
}
