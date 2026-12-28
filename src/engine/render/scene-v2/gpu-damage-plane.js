// A persistent GPU-only world color target. Static pixels stay in its
// framebuffer. Dirty rectangles are cleared and stencil-marked in one
// instanced draw, then the original ordered world draw updates only those
// pixels; one GPU blit presents the result. No raster readback in runtime.
const vertex=`#version 300 es
in vec4 iRect;
uniform vec2 uSize;
void main(){
 int n=gl_VertexID;
 vec2 corner=vec2(n==1||n==4||n==5?1.0:0.0,n==2||n==3||n==5?1.0:0.0);
 vec2 pos=iRect.xy+iRect.zw*corner;
 gl_Position=vec4(pos/uSize*vec2(2.0,-2.0)+vec2(-1.0,1.0),0,1);
}`;
const fragment=`#version 300 es
precision highp float;
out vec4 color;
void main(){ color=vec4(0.0); }`;
function compile(gl,type,code){
 const sh=gl.createShader(type);if(!sh)throw Error('GPU damage shader allocation');
 gl.shaderSource(sh,code);gl.compileShader(sh);
 if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){const why=gl.getShaderInfoLog(sh);gl.deleteShader(sh);throw Error(why);}
 return sh;
}
export function createGpuDamagePlane(gl,width,height,{direct=false}={}){
 let color=null,stencil=null,framebuffer=null,program=null,buffer=null,vao=null;
 let frames=0,fullFrames=0,partialFrames=0,emptyFrames=0,dirtyPixels=0,maskDraws=0,blits=0,lastPlan=null;
 function dispose(){
  if(framebuffer)gl.deleteFramebuffer(framebuffer);if(stencil)gl.deleteRenderbuffer(stencil);
  if(color)gl.deleteTexture(color);if(program)gl.deleteProgram(program);if(buffer)gl.deleteBuffer(buffer);if(vao)gl.deleteVertexArray(vao);
 }
 try{
  if(direct){
   const attrs=gl.getContextAttributes();
   if(!attrs?.preserveDrawingBuffer||!attrs?.stencil)throw Error('Retained default GPU drawing buffer unavailable');
  }else{
  color=gl.createTexture();stencil=gl.createRenderbuffer();framebuffer=gl.createFramebuffer();
  if(!color||!stencil||!framebuffer)throw Error('GPU damage framebuffer allocation');
  gl.bindTexture(gl.TEXTURE_2D,color);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,width,height);
  gl.bindRenderbuffer(gl.RENDERBUFFER,stencil);gl.renderbufferStorage(gl.RENDERBUFFER,gl.STENCIL_INDEX8,width,height);
  gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.STENCIL_ATTACHMENT,gl.RENDERBUFFER,stencil);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('GPU damage framebuffer incomplete');
  }
  const v=compile(gl,gl.VERTEX_SHADER,vertex),f=compile(gl,gl.FRAGMENT_SHADER,fragment);
  program=gl.createProgram();if(!program)throw Error('GPU damage program allocation');
  gl.attachShader(program,v);gl.attachShader(program,f);gl.linkProgram(program);gl.deleteShader(v);gl.deleteShader(f);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  buffer=gl.createBuffer();vao=gl.createVertexArray();if(!buffer||!vao)throw Error('GPU damage geometry allocation');
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  const attr=gl.getAttribLocation(program,'iRect');if(attr<0)throw Error('GPU damage geometry location');
  gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,4,gl.FLOAT,false,16,0);gl.vertexAttribDivisor(attr,1);
  gl.useProgram(program);gl.uniform2f(gl.getUniformLocation(program,'uSize'),width,height);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindRenderbuffer(gl.RENDERBUFFER,null);
  if(gl.getError()!==gl.NO_ERROR)throw Error('GPU damage target initialization');
 }catch(error){dispose();gl.bindFramebuffer(gl.FRAMEBUFFER,null);throw error;}
 function openFull(){
  gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.viewport(0,0,width,height);
  gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.colorMask(true,true,true,true);
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);
 }
 function begin(plan){
  frames++;dirtyPixels+=plan.pixels;lastPlan={rects:plan.rects.length,pixels:plan.pixels,full:plan.full};
  if(!plan.rects.length){emptyFrames++;return false;}
  if(plan.full){fullFrames++;openFull();return true;}
  partialFrames++;gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.viewport(0,0,width,height);
  gl.disable(gl.SCISSOR_TEST);gl.colorMask(true,true,true,true);
  gl.enable(gl.STENCIL_TEST);gl.stencilMask(0xff);gl.clearStencil(0);gl.clear(gl.STENCIL_BUFFER_BIT);
  gl.stencilFunc(gl.ALWAYS,1,0xff);gl.stencilOp(gl.KEEP,gl.KEEP,gl.REPLACE);
  gl.disable(gl.BLEND);gl.useProgram(program);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(plan.rects.flat()),gl.DYNAMIC_DRAW);
  gl.drawArraysInstanced(gl.TRIANGLES,0,6,plan.rects.length);maskDraws++;
  gl.stencilMask(0);gl.stencilFunc(gl.EQUAL,1,0xff);gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP);gl.enable(gl.BLEND);
  return true;
 }
 function present(){
  gl.disable(gl.STENCIL_TEST);gl.stencilMask(0xff);
  if(!direct){
   gl.bindFramebuffer(gl.READ_FRAMEBUFFER,framebuffer);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
   gl.blitFramebuffer(0,0,width,height,0,0,width,height,gl.COLOR_BUFFER_BIT,gl.NEAREST);blits++;
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
 }
 function oracle(drawWorld){
  // Diagnostic only: compare retained damage result with the exact same
  // uploaded atlas and instance state rendered in full at a frozen pose.
  const a=new Uint8Array(width*height*4),b=new Uint8Array(a.length);
  gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,a);
  openFull();drawWorld();gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,b);
  let mismatched=0,max=0,total=0,l=width,t=height,r=0,d=0;
  for(let i=0;i<a.length;i+=4){let pixel=0;for(let j=0;j<4;j++){const n=Math.abs(a[i+j]-b[i+j]);pixel=Math.max(pixel,n);total+=n;}
   if(pixel){mismatched++;max=Math.max(max,pixel);const x=(i/4)%width,y=height-1-Math.floor(i/(4*width));l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x+1);d=Math.max(d,y+1);}
  }
  const error=gl.getError();present();
  return {mismatched,max,mean:total/a.length,pixels:width*height,box:mismatched?[l,t,r,d]:null,error};
 }
 return {begin,present,oracle,dispose,stats:()=>({mode:direct?'retained-default':'retained-fbo',frames,fullFrames,partialFrames,emptyFrames,dirtyPixels,maskDraws,blits,width,height,lastPlan})};
}
