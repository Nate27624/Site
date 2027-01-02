// Exact authored monitor command stream converted to one ordered resident GPU
// raster draw. No runtime Canvas2D pixels, per-frame texture upload, or time
// quantization. Target ownership remains with the persistent-screen transaction.
import {monitorTargetCommands} from "./native-monitor-provider.js";
import {monitorRegions} from "./monitor-motion.js";
const W=514,H=191,SW=771,SH=287,STRIDE=24,MAX=128;
const need=(v,m)=>{if(!v)throw Error("Original GPU monitor: "+m);};
const vs=`#version 300 es
precision highp float;
layout(location=0) in vec4 aBox;
layout(location=1) in vec4 aMatrix;
layout(location=2) in vec4 aOther;
layout(location=3) in vec4 aColor;
layout(location=4) in vec4 aColor2;
layout(location=5) in vec4 aExtra;
flat out vec4 vBox,vM,vO,vC,vD,vE;
vec2 project(vec2 p){return vec2(aMatrix.x*p.x+aMatrix.w,aMatrix.y*p.x+aMatrix.z*p.y+aOther.x);}
void main(){
 vBox=aBox;vM=aMatrix;vO=aOther;vC=aColor;vD=aColor2;vE=aExtra;
 vec2 a=project(aBox.xy),b=project(vec2(aBox.z,aBox.y)),c=project(aBox.zw),d=project(vec2(aBox.x,aBox.w));
 vec2 lo=min(min(a,b),min(c,d))-vec2(1.),hi=max(max(a,b),max(c,d))+vec2(1.);
 vec2 uv=vec2(float(gl_VertexID==1||gl_VertexID==3||gl_VertexID==4),float(gl_VertexID==2||gl_VertexID==4||gl_VertexID==5));
 vec2 p=mix(lo,hi,uv);
 gl_Position=vec4(p.x*2./514.-1.,1.-p.y*2./191.,0.,1.);
}`;
const fs=`#version 300 es
precision highp float;
flat in vec4 vBox,vM,vO,vC,vD,vE;
uniform sampler2D uImage;
out vec4 color;
vec2 project(vec2 p){return vec2(vM.x*p.x+vM.w,vM.y*p.x+vM.z*p.y+vO.x);}
vec2 inverseP(vec2 p){float x=(p.x-vM.w)/vM.x;return vec2(x,(p.y-vO.x-vM.y*x)/vM.z);}
// Integral of a linearly varying positive ramp over one interval. The
// affine chart rectangle and pixel intersection reduces to four ramps;
// no fragment polygon arrays/loops or triangulation approximation.
float positiveArea(float a,float b,float w){
 if(a>=0.&&b>=0.)return w*(a+b)*.5;
 if(a<=0.&&b<=0.)return 0.;
 float p=max(a,b);return w*.5*p*p/abs(b-a);
}
float coverage(vec2 center){
 vec2 lo=center-.5,hi=center+.5;
 vec2 a=project(vBox.xy),b=project(vec2(vBox.z,vBox.y)),c=project(vBox.zw);
 float l=max(lo.x,a.x),r=min(hi.x,b.x),w=r-l;if(w<=0.)return 0.;
 if(abs(vM.y)<.000001)return w*max(0.,min(c.y,hi.y)-max(a.y,lo.y));
 float slope=vM.y/vM.x,yl=a.y+slope*(l-a.x),yr=a.y+slope*(r-a.x),h=vM.z*(vBox.w-vBox.y),bl=yl+h,br=yr+h;
 if(max(bl,br)<=lo.y||min(yl,yr)>=hi.y)return 0.;
 if(max(yl,yr)<=lo.y&&min(bl,br)>=hi.y)return w;
 // length([top,bottom] ∩ [lo,hi]) = (bottom-lo)+ -(top-lo)+
 // -(bottom-hi)+ +(top-hi)+. Integrate each term over intersected x.
 float z=positiveArea(bl-lo.y,br-lo.y,w)-positiveArea(yl-lo.y,yr-lo.y,w)-positiveArea(bl-hi.y,br-hi.y,w)+positiveArea(yl-hi.y,yr-hi.y,w);
 return clamp(z,0.,w);
}
bool region(vec2 p,vec4 b){return p.x>=b.x&&p.x<b.z&&p.y>=b.y&&p.y<b.w;}
void main(){
 vec2 p=vec2(gl_FragCoord.x,191.-gl_FragCoord.y);
 if(!(region(p,vec4(50,54,129,145))||region(p,vec4(205,24,291,109))||region(p,vec4(373,36,458,124))))discard;
 float a=coverage(p)*vO.z;if(a<=0.)discard;
 vec2 xy=inverseP(p);
 if(vO.y>1.5){
  vec2 uv=clamp(xy,vE.xy+vec2(.5),vE.zw-vec2(.5))/vec2(771.,287.);
  color=texture(uImage,uv)*a;return;
 }
 vec4 c=vC;
 if(vO.y>.5)c=mix(vC,vD,clamp((xy.y-vE.x)/(vE.y-vE.x),0.,1.));
 color=vec4(c.rgb*c.a,c.a)*a;
}`;
function program(gl){
 const compile=(type,source)=>{const s=gl.createShader(type);need(s,"shader allocation");gl.shaderSource(s,source);gl.compileShader(s);need(gl.getShaderParameter(s,gl.COMPILE_STATUS),gl.getShaderInfoLog(s));return s;};
 const a=compile(gl.VERTEX_SHADER,vs),b=compile(gl.FRAGMENT_SHADER,fs),p=gl.createProgram();need(p,"program allocation");
 try{gl.attachShader(p,a);gl.attachShader(p,b);gl.linkProgram(p);need(gl.getProgramParameter(p,gl.LINK_STATUS),gl.getProgramInfoLog(p));return p;}finally{gl.deleteShader(a);gl.deleteShader(b);}
}
const rgba=s=>{need(/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(s),"authored color "+s);return [1,3,5,7].map(i=>i>=s.length?1:parseInt(s.slice(i,i+2),16)/255);};
const inverse=(p,m)=>{const x=(p[0]-m[4])/m[0];return [x,(p[1]-m[5]-m[1]*x)/m[3]];};
export function gpuMonitorInstances(t,activation,data=new Float32Array(MAX*STRIDE)){
 const commands=monitorTargetCommands(t,activation);let clip=null,count=0;
 for(const c of commands){
  if(c.kind==="clip-push"){need(!clip&&c.scope.intersection.length===1,"single original clip");clip=c.scope.intersection[0];continue;}
  if(c.kind==="clip-pop"){need(clip,"original clip underflow");clip=null;continue;}
  need(clip&&count<MAX,"original command bounds");
  let m,b,kind=0,c0=[0,0,0,0],c1=c0,e=[0,0,0,0];
  if(c.kind==="shape"){
   need(c.shape==="rect"||c.shape==="linear","only authored rectangle/gradient");
   m=c.matrix;b=c.rect;
   if(c.shape==="linear"){kind=1;need(c.gradient.stops.length===2&&c.gradient.start[0]===0&&c.gradient.end[0]===0,"authored vertical gradient");c0=rgba(c.gradient.stops[0][1]);c1=rgba(c.gradient.stops[1][1]);e=[c.gradient.start[1],c.gradient.end[1],0,0];}else c0=rgba(c.color);
  }else{
   need(c.key==="deskMonitors"&&c.source.length===4,"authored mascot source");kind=2;b=c.source;const [x,y,w,h]=b,q=c.quad,sx=(q[2]-q[0])/w,sk=(q[3]-q[1])/w,sy=(q[5]-q[1])/h;
   m=[sx,sk,0,sy,q[0]-sx*x,q[1]-sk*x-sy*y];e=[x,y,x+w,y+h];
  }
  need(m[0]>0&&m[3]>0&&m[2]===0,"original affine basis");
  const cp=clip.map(p=>inverse(p,m)),xs=cp.map(v=>v[0]),ys=cp.map(v=>v[1]),l=Math.max(b[0],Math.min(...xs)),top=Math.max(b[1],Math.min(...ys)),r=Math.min(b[0]+b[2],Math.max(...xs)),bottom=Math.min(b[1]+b[3],Math.max(...ys));
  if(r<=l||bottom<=top)continue;
  data.set([l,top,r,bottom,m[0],m[1],m[3],m[4],m[5],kind,c.alpha??1,0,...c0,...c1,...e],count++*STRIDE);
 }
 need(!clip&&count>0,"complete original ordered stream");return {data,count};
}
export function createGpuMonitorRaster(gl,image){
 need(image?.width===SW&&image?.height===SH,"exact original mascot source");
 const p=program(gl),vao=gl.createVertexArray(),buffer=gl.createBuffer(),fb=gl.createFramebuffer(),source=gl.createTexture(),data=new Float32Array(MAX*STRIDE);need(vao&&buffer&&fb&&source,"resident resources");
 let closed=false,draws=0,geometryBytes=0,lastCount=0,attached=null;
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
 for(let k=0;k<6;k++){gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,4,gl.FLOAT,false,STRIDE*4,k*16);gl.vertexAttribDivisor(k,1);}
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,source);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,image);
 for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
 for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
 gl.useProgram(p);gl.uniform1i(gl.getUniformLocation(p,"uImage"),0);
 function render(texture,t,activation){
  need(!closed&&texture&&!gl.isContextLost(),"current texture");
  const z=gpuMonitorInstances(t,activation,data);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);if(attached!==texture){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);need(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"target framebuffer");attached=texture;}
  gl.viewport(0,0,W,H);gl.disable(gl.STENCIL_TEST);gl.disable(gl.DEPTH_TEST);gl.colorMask(true,true,true,true);gl.disable(gl.BLEND);gl.enable(gl.SCISSOR_TEST);gl.clearColor(0,0,0,0);
  for(const [x,y,w,h] of monitorRegions){gl.scissor(x,H-y-h,w,h);gl.clear(gl.COLOR_BUFFER_BIT);}
  gl.disable(gl.SCISSOR_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(p);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,z.count*STRIDE);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,source);gl.drawArraysInstanced(gl.TRIANGLES,0,6,z.count);
  draws++;geometryBytes+=z.count*STRIDE*4;lastCount=z.count;gl.bindFramebuffer(gl.FRAMEBUFFER,null);return true;
 }
 function detach(){if(attached){gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,null,0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);attached=null;}}
 function dispose(){if(closed)return;detach();closed=true;gl.deleteTexture(source);gl.deleteFramebuffer(fb);gl.deleteBuffer(buffer);gl.deleteVertexArray(vao);gl.deleteProgram(p);}
 return {render,detach,dispose,snapshot:()=>({draws,geometryBytes,lastCount,immutablePixels:SW*SH,immutableUploads:1,perFramePixelUploads:0,sourceSurfacePixels:0})};
}
