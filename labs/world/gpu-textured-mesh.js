// Reusable immutable textured triangle-list primitive for ordered native GPU scenes.
// No per-frame Canvas, framebuffer texture, image upload, or pixel readback.
// Input mesh vertex records [world x,y, source-image u,v]; source rectangle clamps
// to pixel centers exactly like ordinary packed sprite path. Geometry exact;
// antialias:false edge raster parity is still an explicit browser gate.
import {createSceneProgram} from '../../src/engine/render/scene-v2/gpu-backend.js';
export const MESH_STRIDE=9;
export const MESH_VERTEX_SOURCE=`#version 300 es
in vec2 aPosition;
in vec2 aUv;
in vec4 aClamp;
in float aAlpha;
uniform vec2 uSize;
out vec2 vUv;
flat out vec4 vClamp;
flat out float vAlpha;
void main(){
 gl_Position=vec4(aPosition/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
 vUv=aUv;vClamp=aClamp;vAlpha=aAlpha;
}`;
export const MESH_FRAGMENT_SOURCE=`#version 300 es
precision highp float;
uniform sampler2D uAtlas;
in vec2 vUv;
flat in vec4 vClamp;
flat in float vAlpha;
out vec4 color;
void main(){color=texture(uAtlas,clamp(vUv,vClamp.xy,vClamp.zw))*vAlpha;}`;
export function compileMeshCommands(commands,plan,project,buffer){
 const [sx,sy,ox,oy]=project;
 if(project.length!==4||!project.every(Number.isFinite)||sx<=0||sy<=0)throw Error('Invalid mesh projection');
 if(!(buffer instanceof Float32Array)||buffer.length%MESH_STRIDE)throw Error('Invalid mesh buffer');
 let vertexCount=0;const spans=[];
 for(const c of commands){
  if(!['textured-mesh','repeat-sprite'].includes(c.kind)||c.parentLocal!==null||!Array.isArray(c.mesh)||c.mesh.length%12||c.uvClamp!=='source-edge')throw Error('Unsupported textured mesh');
  const loc=plan.locations.get(c.key);if(!loc)throw Error('Unpinned mesh texture '+c.key);
  const page=plan.pages[loc.page],[x,y,w,h]=c.source;
  if(c.source.length!==4||!c.source.every(Number.isFinite)||w<1||h<1||x<0||y<0||x+w>loc.width||y+h>loc.height||!Number.isFinite(c.alpha)||c.alpha<0||c.alpha>1)throw Error('Invalid mesh source');
  const count=c.mesh.length/4,start=vertexCount,tw=page.width,th=page.height,u0=(loc.x+x+.5)/tw,v0=(loc.y+y+.5)/th,u1=(loc.x+x+w-.5)/tw,v1=(loc.y+y+h-.5)/th;
  if((vertexCount+count)*MESH_STRIDE>buffer.length)throw Error('Mesh vertex capacity');
  for(let i=0;i<c.mesh.length;i+=4){
   const [wx,wy,u,v]=c.mesh.slice(i,i+4);
   if(![wx,wy,u,v].every(Number.isFinite)||u<x-1e-7||v<y-1e-7||u>x+w+1e-7||v>y+h+1e-7)throw Error('Invalid authored mesh vertex');
   buffer.set([wx*sx+ox,wy*sy+oy,(loc.x+u)/tw,(loc.y+v)/th,u0,v0,u1,v1,c.alpha],vertexCount++*MESH_STRIDE);
  }
  spans.push({page:loc.page,start,count});
 }
 return {spans,vertexCount};
}
const ATTR=[['aPosition',2,0],['aUv',2,2],['aClamp',4,4],['aAlpha',1,8]];
export function createTexturedMeshProgram(gl,maxVertices){
 if(!Number.isSafeInteger(maxVertices)||maxVertices<3)throw Error('Mesh vertex budget');
 let program=null,vao=null,vbo=null;
 const dispose=()=>{if(vbo)gl.deleteBuffer(vbo);if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);vbo=vao=program=null};
 try{
  program=createSceneProgram(gl,MESH_VERTEX_SOURCE,MESH_FRAGMENT_SOURCE);vao=gl.createVertexArray();vbo=gl.createBuffer();
  if(!program||!vao||!vbo)throw Error('Mesh GPU allocation');
  const data=new Float32Array(maxVertices*MESH_STRIDE);
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
  const attrs=ATTR.map(([key,n,o])=>[gl.getAttribLocation(program,key),n,o]);if(attrs.some(([l])=>l<0))throw Error('Mesh attribute ABI');
  for(const [l,n,o] of attrs){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,MESH_STRIDE*4,o*4);}
  gl.useProgram(program);gl.uniform1i(gl.getUniformLocation(program,'uAtlas'),0);
  const size=gl.getUniformLocation(program,'uSize');let uploaded=0;
  return {upload(commands,plan,project,width,height){
   const {spans,vertexCount}=compileMeshCommands(commands,plan,project,data);uploaded=vertexCount;
   gl.useProgram(program);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.uniform2f(size,width,height);
   if(vertexCount)gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,vertexCount*MESH_STRIDE);
   return {spans,bytes:vertexCount*MESH_STRIDE*4,vertexCount};
  },draw(start,count){
   if(!Number.isSafeInteger(start)||!Number.isSafeInteger(count)||start<0||count<=0||start+count>uploaded||start%3||count%3)throw Error('Invalid mesh draw range');
   gl.useProgram(program);gl.bindVertexArray(vao);gl.drawArrays(gl.TRIANGLES,start,count);
  },dispose};
 }catch(e){dispose();throw e;}
}
