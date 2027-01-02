// Original native passage: one transient RGBA8 target, four bounded
// primitive passes and the original painter order. Only the sub-20k-pixel terminal phase uses exact source quantization.
import {drawNativePassage,passageBounds} from "./native-portal-passage-art.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
export const PASSAGE_SIZE=Object.freeze([1344,756]);
const W=1344,H=756,need=(v,m)=>{if(!v)throw Error("Portal passage HOLD: "+m)};
const QUAD=`vec2 corner(){int n=gl_VertexID;return vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);}`;
const COMMON=`precision highp float;uniform vec4 uPose;uniform float uRy;
vec2 localPoint(){return (vec2(gl_FragCoord.x,756.-gl_FragCoord.y)-uPose.xy)/uPose.z;}
// Conservative per-pixel bounds, followed by subpixel area sampling only
// for the thin original ellipse/point edge. Interior/background is one
// comparison; tiny vector strokes retain real geometric pixel support.
float maskAt(vec2 p){vec2 axes=vec2(uPose.w,uRy);float d=length(p/axes),edge=1./(uPose.z*min(axes.x,axes.y));if(d<1.-edge)return 1.;if(d>1.+edge)return 0.;float a=0.;for(int j=0;j<8;j++)for(int i=0;i<8;i++){vec2 v=p+(vec2(float(i),float(j))+.5-4.)/(8.*uPose.z);a+=step(length(v/axes),1.);}return a/64.;}
float circleCover(vec2 p,vec2 c,float r){vec2 v=p-c;float d=length(v),edge=1./uPose.z;if(d<r-edge)return 1.;if(d>r+edge)return 0.;float a=0.;for(int j=0;j<8;j++)for(int i=0;i<8;i++){vec2 q=v+(vec2(float(i),float(j))+.5-4.)/(8.*uPose.z);a+=step(length(q),r);}return a/64.;}
vec3 rgb(float r,float g,float b){return vec3(r,g,b)/255.;}
vec4 over(vec4 a,vec4 b){return a+b*(1.-a.a);}
vec4 rgba(vec3 c,float a){return vec4(c*a,a);}
`;
const FULL_VERT=`#version 300 es
void main(){vec2 p=gl_VertexID==0?vec2(-1,-1):gl_VertexID==1?vec2(3,-1):vec2(-1,3);gl_Position=vec4(p,0.,1.);}
`;
const SKY_FRAG=`#version 300 es
${COMMON}out vec4 frag;
vec3 sky(float t){
 t=clamp(t,0.,1.);
 if(t<.32)return mix(rgb(16.,9.,55.),rgb(50.,32.,123.),t/.32);
 if(t<.51)return mix(rgb(50.,32.,123.),rgb(152.,128.,255.),(t-.32)/.19);
 if(t<.59)return mix(rgb(152.,128.,255.),rgb(255.,192.,202.),(t-.51)/.08);
 if(t<.62)return mix(rgb(255.,192.,202.),rgb(83.,57.,156.),(t-.59)/.03);
 return mix(rgb(83.,57.,156.),rgb(21.,17.,62.),(t-.62)/.38);
}
void main(){vec2 p=localPoint();float a=maskAt(p)*clamp(.5+(230.-abs(p.x))*uPose.z,0.,1.)*clamp(.5+(135.-abs(p.y))*uPose.z,0.,1.);frag=rgba(sky((p.y+120.)/240.),a);}
`;
const FORE_FRAG=`#version 300 es
${COMMON}out vec4 frag;
float mountain(float x,float j){return 12.+5.*j+sin(x*.12+j)*4.+sin(x*.37)*1.3-min(19.,abs(x)*.55);}
void main(){
 vec2 p=localPoint();float m=maskAt(p);if(m==0.){frag=vec4(0.);return;}float d=length(p-vec2(2.,-12.));
 vec4 c=rgba(rgb(149.,238.,255.),.92*max(0.,1.-d/37.));
 c=over(rgba(rgb(238.,255.,255.),circleCover(p,vec2(2.,-12.),10.)),c);
 float x=clamp(p.x,-230.,230.),a=floor((x+230.)*.5)*2.-230.,b=min(230.,a+2.),f=clamp((x-a)*.5,0.,1.),baseline=24.+(x+230.)/460.;
 for(int j=0;j<3;j++){
  float h=mix(mountain(a,float(j)),mountain(b,float(j)),f),lo=min(h,baseline),hi=max(h,baseline);
  float cover=clamp(.5+(p.y-lo)*uPose.z,0.,1.)*clamp(.5+(hi-p.y)*uPose.z,0.,1.)*clamp(.5+(230.-abs(p.x))*uPose.z,0.,1.);
  vec3 color=j==0?rgb(113.,82.,180.):j==1?rgb(70.,45.,145.):rgb(32.,18.,87.);
  c=over(rgba(color,cover),c);
 }
 frag=c*m;
}
`;
const STAR_VERT=`#version 300 es
precision highp float;uniform vec4 uPose;
layout(location=0)in vec4 aStar;out vec2 vLocal;flat out vec2 vCenter;flat out float vRadius,vAlpha;
${QUAD}
void main(){vec2 p=aStar.xy+(corner()*2.-1.)*(aStar.z+1.5/uPose.z);vLocal=p;vCenter=aStar.xy;vRadius=aStar.z;vAlpha=aStar.w;vec2 xy=uPose.xy+p*uPose.z;gl_Position=vec4(xy/vec2(1344.,756.)*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}
`;
const STAR_FRAG=`#version 300 es
${COMMON}in vec2 vLocal;flat in vec2 vCenter;flat in float vRadius,vAlpha;out vec4 frag;
void main(){float d=length(vLocal-vCenter);frag=rgba(rgb(214.,255.,255.),vAlpha*maskAt(vLocal)*circleCover(vLocal,vCenter,vRadius));}
`;
const LINE_VERT=`#version 300 es
precision highp float;uniform vec4 uPose;
layout(location=0)in vec4 aEnds;layout(location=1)in vec4 aColor;layout(location=2)in float aWidth;
out vec2 vLocal,vSegment;flat out float vLength,vHalf;flat out vec4 vColor;
${QUAD}
void main(){vec2 start=aEnds.xy,end=aEnds.zw,delta=end-start;float len=length(delta);vec2 dir=delta/max(len,.0001),perp=vec2(-dir.y,dir.x);float pad=1.5/uPose.z;vec2 q=corner();float x=mix(-pad,len+pad,q.x),y=mix(-aWidth*.5-pad,aWidth*.5+pad,q.y);vec2 p=start+dir*x+perp*y;vLocal=p;vSegment=vec2(x,y);vLength=len;vHalf=aWidth*.5;vColor=aColor;vec2 xy=uPose.xy+p*uPose.z;gl_Position=vec4(xy/vec2(1344.,756.)*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}
`;
const LINE_FRAG=`#version 300 es
${COMMON}in vec2 vLocal,vSegment;flat in float vLength,vHalf;flat in vec4 vColor;out vec4 frag;
void main(){vec2 dx=dFdx(vSegment),dy=dFdy(vSegment),lx=dFdx(vLocal),ly=dFdy(vLocal),axes=vec2(uPose.w,uRy);float cover=0.;for(int j=0;j<8;j++)for(int i=0;i<8;i++){float sx=(float(i)+.5)/8.-.5,sy=(float(j)+.5)/8.-.5;vec2 q=vSegment+dx*sx+dy*sy,p=vLocal+lx*sx+ly*sy;cover+=step(0.,q.x)*step(q.x,vLength)*step(abs(q.y),vHalf)*step(length(p/axes),1.);}frag=rgba(vColor.rgb,vColor.a*cover/64.);}
`;
const SAMPLE_VERT=`#version 300 es
precision highp float;uniform vec4 uRect;uniform vec2 uSize;out vec2 uv;
${QUAD}
void main(){uv=corner();vec2 p=uRect.xy+uv*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}
`;
const SAMPLE_FRAG=`#version 300 es
precision highp float;uniform sampler2D uTexture;in vec2 uv;out vec4 frag;
void main(){frag=texture(uTexture,vec2(uv.x,1.-uv.y));}
`;
export function createPortalPassageGpu(gl,{hidden=()=>false}={}){
 let tex=null,fbo=null,sky,fore,stars,lines,sampler,vao=null,starVao=null,lineVao=null,starBuf=null,lineBuf=null,closed=false,prepared=null,draws=0,samples=0,allocations=0,releases=0,geometryBytes=0,cpuPixels=0,maxCpuPixels=0,sourceCanvas=null;
 const starData=new Float32Array(240*4),lineData=new Float32Array(180*9);
 function releaseTarget(){prepared=null;sourceCanvas=null;if(fbo){gl.deleteFramebuffer(fbo);fbo=null;}if(tex){gl.deleteTexture(tex);tex=null;releases++;}}
 function dispose(){if(closed)return;closed=true;releaseTarget();for(const p of [sky,fore,stars,lines,sampler])if(p?.program)gl.deleteProgram(p.program);for(const v of [vao,starVao,lineVao])if(v)gl.deleteVertexArray(v);for(const b of [starBuf,lineBuf])if(b)gl.deleteBuffer(b);}
 const program=(v,f,uniforms)=>{const p=createSceneProgram(gl,v,f);need(p,"shader program");const u=Object.fromEntries(uniforms.map(k=>[k,gl.getUniformLocation(p,k)]));if(Object.values(u).some(x=>x===null)){gl.deleteProgram(p);throw Error("Portal passage shader ABI");}return {program:p,u};};
 const shared=["uPose","uRy"];
 try{
  sky=program(FULL_VERT,SKY_FRAG,shared);fore=program(FULL_VERT,FORE_FRAG,shared);stars=program(STAR_VERT,STAR_FRAG,shared);lines=program(LINE_VERT,LINE_FRAG,shared);sampler=program(SAMPLE_VERT,SAMPLE_FRAG,["uRect","uSize","uTexture"]);
  vao=gl.createVertexArray();starVao=gl.createVertexArray();lineVao=gl.createVertexArray();starBuf=gl.createBuffer();lineBuf=gl.createBuffer();need(vao&&starVao&&lineVao&&starBuf&&lineBuf,"primitive resources");
  gl.bindVertexArray(starVao);gl.bindBuffer(gl.ARRAY_BUFFER,starBuf);gl.bufferData(gl.ARRAY_BUFFER,starData.byteLength,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,16,0);gl.vertexAttribDivisor(0,1);
  gl.bindVertexArray(lineVao);gl.bindBuffer(gl.ARRAY_BUFFER,lineBuf);gl.bufferData(gl.ARRAY_BUFFER,lineData.byteLength,gl.DYNAMIC_DRAW);
  for(const [loc,n,off] of [[0,4,0],[1,4,16],[2,1,32]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,36,off);gl.vertexAttribDivisor(loc,1);}
  need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"primitive initialization");
 }catch(e){dispose();throw e;}
 function allocate(){
  tex=gl.createTexture();fbo=gl.createFramebuffer();need(tex&&fbo,"transient source target");gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,W,H);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);need(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"transient source framebuffer");allocations++;
 }
 function set(pose,p,vao){gl.useProgram(p.program);gl.bindVertexArray(vao);gl.uniform4f(p.u.uPose,pose.x,pose.y,pose.scale,pose.rx);gl.uniform1f(p.u.uRy,pose.ry);}
 function line(i,x,y,u,v,color,w){lineData.set([x,y,u,v,...color,w],i*9);}
 function prepare(pose,wall){
  need(!closed&&!hidden(),"visible owned passage");
  if(!pose){releaseTarget();return false;}
  need([pose.x,pose.y,pose.scale,pose.rx,pose.ry,pose.age,wall].every(Number.isFinite)&&pose.age>0&&pose.age<3.4&&pose.scale>=1&&pose.scale<=3.2&&pose.rx>=26&&pose.rx<=256&&pose.ry>=60&&pose.ry<=245,"exact authored phase");
  try{
   if(!tex)allocate();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,W,H);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.disable(gl.DEPTH_TEST);gl.colorMask(true,true,true,true);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.disable(gl.BLEND);
   const [left,top,wide,high]=passageBounds(pose),x0=Math.floor(left),y0=Math.floor(top),cw=Math.ceil(left+wide)-x0,ch=Math.ceil(top+high)-y0;
   // The terminal aperture is smaller than 20k pixels. Reuse the exact literal original Canvas painter only here, preserving source coverage and premultiplication without rasterizing or uploading the full logical stage.
   if(cw*ch<=20000){
    if(!sourceCanvas)sourceCanvas=new OffscreenCanvas(cw,ch);if(sourceCanvas.width!==cw)sourceCanvas.width=cw;if(sourceCanvas.height!==ch)sourceCanvas.height=ch;
    const g=sourceCanvas.getContext("2d",{alpha:true,willReadFrequently:true,colorSpace:"srgb"});g.resetTransform();g.clearRect(0,0,cw,ch);g.translate(-x0,-y0);drawNativePassage(g,pose,wall);
    const rgba=g.getImageData(0,0,cw,ch).data,bytes=new Uint8Array(cw*ch*4);for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){const i=(y*cw+x)*4,j=((ch-1-y)*cw+x)*4,a=rgba[i+3];bytes[j+3]=a;for(let c=0;c<3;c++)bytes[j+c]=Math.round(rgba[i+c]*a/255);}
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texSubImage2D(gl.TEXTURE_2D,0,x0,H-y0-ch,cw,ch,gl.RGBA,gl.UNSIGNED_BYTE,bytes);need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"bounded literal aperture upload");cpuPixels+=cw*ch;maxCpuPixels=Math.max(maxCpuPixels,cw*ch);prepared=pose;draws++;return true;
   }
   sourceCanvas=null;
   // Restrict all fragment work to authored ellipse bounds; full clear above retires old pixels.
   gl.enable(gl.SCISSOR_TEST);gl.scissor(x0,H-y0-ch,cw,ch);
   set(pose,sky,vao);gl.drawArrays(gl.TRIANGLES,0,3);
   gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   for(let i=0;i<240;i++)starData.set([(i*137.33)%446-223,-118+(i*43.737)%132,i%9?.45:1,.65+.29*Math.sin(i+wall*1.2)],i*4);
   set(pose,stars,starVao);gl.bindBuffer(gl.ARRAY_BUFFER,starBuf);gl.bufferSubData(gl.ARRAY_BUFFER,0,starData);gl.drawArraysInstanced(gl.TRIANGLES,0,6,240);
   set(pose,fore,vao);gl.drawArrays(gl.TRIANGLES,0,3);
   for(let i=0;i<40;i++){const y=26+i*2.4,x=Math.sin(i*78+wall)*(.08*y);line(i,x-y*.13,y,x+y*.13,y,i%3?[179/255,144/255,1,136/255]:[1,231/255,237/255,204/255],1.1);}
   for(let i=0;i<140;i++){const b=i*2.4+pose.age*.22,r=16+250*((i*.618+pose.age*.5)%1)**2;line(i+40,r*Math.cos(b),r*Math.sin(b),r*1.07*Math.cos(b),r*1.07*Math.sin(b),[129/255,234/255,1,153/255],.6);}
   set(pose,lines,lineVao);gl.bindBuffer(gl.ARRAY_BUFFER,lineBuf);gl.bufferSubData(gl.ARRAY_BUFFER,0,lineData);gl.drawArraysInstanced(gl.TRIANGLES,0,6,40);
   // Advance all three instance fields to the streak portion without copying.
   for(const [loc,n,off] of [[0,4,0],[1,4,16],[2,1,32]])gl.vertexAttribPointer(loc,n,gl.FLOAT,false,36,40*36+off);
   gl.blendFunc(gl.ONE,gl.ONE);gl.drawArraysInstanced(gl.TRIANGLES,0,6,140);
   for(const [loc,n,off] of [[0,4,0],[1,4,16],[2,1,32]])gl.vertexAttribPointer(loc,n,gl.FLOAT,false,36,off);
   gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.SCISSOR_TEST);
   need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"passage GPU source draw");geometryBytes+=starData.byteLength+lineData.byteLength;prepared=pose;draws++;return true;
  }catch(e){gl.disable(gl.SCISSOR_TEST);releaseTarget();throw e;}
 }
 function sample(pose,projection,width,height){
  need(!closed&&!hidden()&&prepared===pose&&tex,"current passage sample");
  const [sx,sy,ox,oy]=projection;gl.useProgram(sampler.program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(sampler.u.uTexture,0);gl.uniform4f(sampler.u.uRect,ox,oy,W*sx,H*sy);gl.uniform2f(sampler.u.uSize,width,height);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.TRIANGLES,0,6);need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"passage final sample");samples++;
 }
 return {prepare,sample,park:releaseTarget,dispose,debugTarget:()=>({texture:tex,framebuffer:fbo}),snapshot:()=>({draws,samples,allocations,releases,geometryBytes,perFramePixelUploads:cpuPixels,maxCpuPixels,residentPixels:tex?W*H:0})};
}
