// Optional conventional ordered instanced stroke-union draw.
// Same binary source segment membership, same per-path premultiplied blend.
// Existing parent stencil/scissor stays active. No child stencil, FBO or texture.
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
export const STROKE_BATCH_SEGMENTS=9,STROKE_BATCH_GROUPS=64,STROKE_BATCH_ATTRIBS=13,STROKE_BATCH_VARYINGS=12,STROKE_BATCH_STRIDE=52;
const finite=v=>Array.isArray(v)&&v.every(Number.isFinite);
const segmentAttrs=Array.from({length:STROKE_BATCH_SEGMENTS},(_,i)=>"iSegment"+i);
const attrs=["iSupport","iProject","iColor","iMeta",...segmentAttrs];
export const STROKE_BATCH_VERT=`#version 300 es
precision highp float;
in vec4 iSupport,iProject,iColor,iMeta;
${segmentAttrs.map(n=>"in vec4 "+n+";").join("\n")}
uniform vec2 uSize;
flat out vec4 vProject,vColor,vMeta,vSegments[9];
void main(){
 vec2 q=vec2(gl_VertexID==1||gl_VertexID==4||gl_VertexID==5?1.:0.,gl_VertexID==2||gl_VertexID==3||gl_VertexID==5?1.:0.);
 vec2 p=mix(iSupport.xy,iSupport.zw,q);
 gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
 vProject=iProject;vColor=iColor;vMeta=iMeta;
 ${segmentAttrs.map((n,i)=>"vSegments["+i+"]="+n+";").join("\n")}
}`;
export const STROKE_BATCH_FRAG=`#version 300 es
precision highp float;
precision highp int;
uniform vec2 uSize;
flat in vec4 vProject,vColor,vMeta,vSegments[9];
out vec4 color;
void main(){
 vec2 p=(vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y)-vProject.zw)/vProject.xy;
 for(int i=0;i<9;i++){
  if(i>=int(vMeta.x))break;vec4 e=vSegments[i];vec2 a=e.xy,d=e.zw-a;
  float dd=dot(d,d),t=dd>0.?clamp(dot(p-a,d)/dd,0.,1.):0.;
  if(length(p-(a+t*d))<=vMeta.y){color=vColor;return;}
 }
 discard;
}`;
// Exact original float32 uniform rows, now carried through flat instance varyings.
// Return false for unsupported group (old path), null for empty dirty support.
export function packStrokeBatchInstance(c,projection,dirty,support,buffer,offset=0){
 if(!c||c.kind!=="native-stroke-union"||!Array.isArray(c.segments)||!c.segments.length||c.segments.length>STROKE_BATCH_SEGMENTS||c.segments.some(v=>!finite(v)||v.length!==4)||!Number.isFinite(c.width)||c.width<=0||
  !finite(c.premul)||c.premul.length!==4||c.premul.some(v=>v<0||v>1)||c.premul.slice(0,3).some(v=>v>c.premul[3]+1e-7)||
  !finite(c.sourceToWorld)||c.sourceToWorld.length!==4||!c.sourceToWorld[0]||!c.sourceToWorld[1]||!finite(projection)||projection.length!==4||!projection[0]||!projection[1]||
  !Array.isArray(dirty)||!dirty.every(Number.isSafeInteger)||dirty.length!==4||dirty[0]>=dirty[2]||dirty[1]>=dirty[3]||!(buffer instanceof Float32Array)||offset<0||offset+STROKE_BATCH_STRIDE>buffer.length)return false;
 const [sx,sy,ox,oy]=projection,[a,b,x,y]=c.sourceToWorld,m=[sx*a,sy*b,sx*x+ox,sy*y+oy],radius=c.width/2;
 // Reject overflow/underflow instead of changing original float semantics.
 if(!m.every(v=>Number.isFinite(Math.fround(v)))||!Math.fround(m[0])||!Math.fround(m[1])||!Number.isFinite(Math.fround(radius))||Math.fround(radius)<=0||
  c.segments.some(s=>s.some(v=>!Number.isFinite(Math.fround(v)))))return false;
 const r=support(c.segments,c.width,projection,c.sourceToWorld,dirty);
 if(!r)return null;
 if(!r.every(v=>Number.isSafeInteger(v)&&Math.fround(v)===v)||r[0]<dirty[0]||r[1]<dirty[1]||r[2]>dirty[2]||r[3]>dirty[3]||r[0]>=r[2]||r[1]>=r[3])return false;
 buffer.set(r,offset);buffer.set(m,offset+4);buffer.set(c.premul,offset+8);buffer.set([c.segments.length,radius,0,0],offset+12);
 for(let i=0;i<c.segments.length;i++)buffer.set(c.segments[i],offset+16+i*4);
 return r;
}
export function createNativeStrokeBatch(gl,{support}){
 const maxAttribs=gl.getParameter(gl.MAX_VERTEX_ATTRIBS),maxVaryings=gl.getParameter(gl.MAX_VARYING_VECTORS);
 if(!Number.isInteger(maxAttribs)||maxAttribs<STROKE_BATCH_ATTRIBS||!Number.isInteger(maxVaryings)||maxVaryings<STROKE_BATCH_VARYINGS)return {available:false,reason:"instance-attribute-varying-cap"};
 let program=null,vao=null,vbo=null,uSize=null,closed=false,batches=0,groups=0,fallbackGroups=0,culledGroups=0,vertexBytes=0;
 function dispose(){if(closed)return;closed=true;if(vbo)gl.deleteBuffer(vbo);if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);}
 const data=new Float32Array(STROKE_BATCH_STRIDE*STROKE_BATCH_GROUPS);
 try{
  program=createSceneProgram(gl,STROKE_BATCH_VERT,STROKE_BATCH_FRAG);vao=gl.createVertexArray();vbo=gl.createBuffer();
  if(!program||!vao||!vbo)throw Error("Stroke batch program/buffer");
  uSize=gl.getUniformLocation(program,"uSize");if(uSize===null)throw Error("Stroke batch uniform");
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
  for(let i=0;i<attrs.length;i++){const loc=gl.getAttribLocation(program,attrs[i]);if(loc<0)throw Error("Stroke batch attribute "+attrs[i]);gl.enableVertexAttribArray(loc);gl.vertexAttribDivisor(loc,1);gl.vertexAttribPointer(loc,4,gl.FLOAT,false,STROKE_BATCH_STRIDE*4,i*16);}
 }catch(e){dispose();throw e;}
 function draw(commands,projection,dirty,size,fallback){
  if(closed||!Array.isArray(commands)||!commands.length)throw Error("Stroke batch unavailable");
  let n=0,calls=0;
  const flush=()=>{
   if(!n)return;
   gl.useProgram(program);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
   gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,n*STROKE_BATCH_STRIDE);
   gl.uniform2fv(uSize,size);gl.drawArraysInstanced(gl.TRIANGLES,0,6,n);
   vertexBytes+=n*STROKE_BATCH_STRIDE*4;batches++;groups+=n;calls++;n=0;
  };
  for(const c of commands){
   if(n===STROKE_BATCH_GROUPS)flush();
   const r=packStrokeBatchInstance(c,projection,dirty,support,data,n*STROKE_BATCH_STRIDE);
   if(r===false){flush();calls+=fallback(c);fallbackGroups++;continue;}
   if(r===null){culledGroups++;continue;}
   n++;
  }
  flush();return calls;
 }
 return {available:true,draw,dispose,snapshot:()=>({enabled:true,batches,groups,fallbackGroups,culledGroups,vertexBytes,bufferBytes:data.byteLength,attributeCap:STROKE_BATCH_ATTRIBS,segmentCap:STROKE_BATCH_SEGMENTS,groupCap:STROKE_BATCH_GROUPS})};
}
