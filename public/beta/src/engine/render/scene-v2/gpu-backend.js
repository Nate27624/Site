import {packAtlas} from './atlas-pack.js';
import {canvas2D} from '../canvas-context.js';
import {sceneOrder} from './canvas-backend.js';

// One texture atlas and one ordered GPU draw for the entire migrated
// scene. Authoring sources upload only when their paint revision changes.
const vertex=`#version 300 es
in vec2 aPosition;
in vec2 aUv;
in vec2 aMin;
in vec2 aMax;
in float aAlpha;
in float aGrade;
uniform vec2 uSize;
out vec2 vUv;
out vec2 vMin;
out vec2 vMax;
out float vAlpha;
out float vGrade;
void main(){
 gl_Position=vec4(aPosition/uSize*vec2(2.0,-2.0)+vec2(-1.0,1.0),0.0,1.0);
 vUv=aUv;vMin=aMin;vMax=aMax;vAlpha=aAlpha;vGrade=aGrade;
}`;
const fragment=`#version 300 es
precision highp float;
uniform sampler2D uAtlas;
in vec2 vUv;
in vec2 vMin;
in vec2 vMax;
in float vAlpha;
in float vGrade;
out vec4 color;
void main(){
 vec4 t=texture(uAtlas,clamp(vUv,vMin,vMax));
 if(vGrade>0.5&&t.a>0.0){
  vec3 rgb=t.rgb/t.a;
  float l=dot(rgb,vec3(.213,.715,.072));
  rgb=mix(vec3(l),rgb,.76)*.97;
  rgb=clamp((rgb-vec3(.5))*.91+vec3(.5),0.0,1.0);
  t.rgb=rgb*t.a;
 }
 color=t*vAlpha;
}`;
function shader(gl,type,src){
 const s=gl.createShader(type);if(!s)throw Error('GL shader allocation');
 gl.shaderSource(s,src);gl.compileShader(s);
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const message=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(message||'GL shader compilation');}
 return s;
}
function program(gl){
 const v=shader(gl,gl.VERTEX_SHADER,vertex),f=shader(gl,gl.FRAGMENT_SHADER,fragment),p=gl.createProgram();
 if(!p)throw Error('GL program allocation');
 gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS)){const message=gl.getProgramInfoLog(p);gl.deleteProgram(p);throw Error(message||'GL program link');}
 return p;
}
const corners=[[0,0],[1,0],[0,1],[1,1]],triangles=[0,1,2,2,1,3];
export function sceneAtlasVertices(records,packed){
 const data=[];
 for(const r of records.filter(r=>r.visible).sort(sceneOrder)){
  const slot=packed.slots.get(r.id);
  if(!slot)continue;
  const u0=slot.x/packed.width,v0=slot.y/packed.height,u1=(slot.x+slot.width)/packed.width,v1=(slot.y+slot.height)/packed.height;
  const minX=(slot.x+.5)/packed.width,minY=(slot.y+.5)/packed.height;
  const maxX=(slot.x+slot.width-.5)/packed.width,maxY=(slot.y+slot.height-.5)/packed.height;
  for(const i of triangles){
   const [a,b]=corners[i],x=r.geometry[2*i],y=r.geometry[2*i+1];
   data.push(x,y,u0+(u1-u0)*a,v0+(v1-v0)*b,minX,minY,maxX,maxY,r.alpha,r.grade?1:0);
  }
 }
 return new Float32Array(data);
}
export function createGpuSceneBackend(canvas,registry,onLost){
 const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false});
 if(!gl)return null;
 let prog,tex,buffer,vao,scratch=null,scratchPen=null;
 const dispose=()=>{
  if(buffer)gl.deleteBuffer(buffer);if(vao)gl.deleteVertexArray(vao);
  if(tex)gl.deleteTexture(tex);if(prog)gl.deleteProgram(prog);
  if(scratch)scratch.width=scratch.height=0;
 };
 try{
  const limit=Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE));
  const required=registry.records.filter(r=>r.visible||(r.element.tagName==='CANVAS'&&(!r.root||r.registered)));
  const sizes=new Map(required.map(r=>{
   // Static texture resolution follows the low-res scene, not the
   // original artwork's high-resolution image. Dynamic authoring canvases
   // retain their native pixels to avoid a resample on each revision.
   const staticSource=r.element.tagName==='IMG'||(r.root&&!r.registered)||r.element.dataset.kitchenPart==='gateway-stonework';
   const [x0,y0,x1,y1,x2,y2]=r.geometry;
   const w=staticSource&&r.visible?Math.min(r.w,Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)))):r.w;
   const h=staticSource&&r.visible?Math.min(r.h,Math.max(1,Math.ceil(Math.hypot(x2-x0,y2-y0)))):r.h;
   return [r.id,{id:r.id,width:w,height:h}];
  }));
  const packed=packAtlas([...sizes.values()],{maxWidth:limit,maxHeight:limit,maxArea:Math.min(limit*limit,8388608)});
  if(!packed)throw Error('Scene atlas exceeds GPU texture bounds');
  prog=program(gl);tex=gl.createTexture();buffer=gl.createBuffer();vao=gl.createVertexArray();
  if(!tex||!buffer||!vao)throw Error('GL resource allocation');
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,packed.width,packed.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const [i,name] of ['aPosition','aUv','aMin','aMax','aAlpha','aGrade'].entries()){
   const location=gl.getAttribLocation(prog,name);if(location<0)throw Error('Missing GL attribute '+name);
   gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,i>=4?1:2,gl.FLOAT,false,40,i<4?i*8:32+(i-4)*4);
  }
  gl.useProgram(prog);gl.uniform2f(gl.getUniformLocation(prog,'uSize'),canvas.width,canvas.height);
  gl.uniform1i(gl.getUniformLocation(prog,'uAtlas'),0);
  gl.viewport(0,0,canvas.width,canvas.height);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0,0,0,0);
  if(gl.getError()!==gl.NO_ERROR)throw Error('GL atlas initialization');
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();onLost();});
  const revisions=new Map();let primed=0,frames=0,geometry=-1,vertexCount=0;
  function upload(r){
   const slot=packed.slots.get(r.id);
   if(!slot||!r.visible||revisions.get(r.id)===r.revision)return false;
   let source=r.element;
   if(slot.width!==r.w||slot.height!==r.h){
    scratch??=document.createElement('canvas');scratch.width=slot.width;scratch.height=slot.height;
    scratchPen??=canvas2D(scratch);if(!scratchPen)throw Error('Low-res source projection unavailable');
    scratchPen.clearRect(0,0,slot.width,slot.height);scratchPen.drawImage(r.element,0,0,slot.width,slot.height);source=scratch;
   }
   gl.texSubImage2D(gl.TEXTURE_2D,0,slot.x,slot.y,gl.RGBA,gl.UNSIGNED_BYTE,source);
   revisions.set(r.id,r.revision);return true;
  }
  return {
   kind:'webgl2',atlasPixels:packed.area,atlasMembers:required.length,
   needsRebuild:()=>registry.records.some(r=>r.visible&&!packed.slots.has(r.id)),
   prime(){
    // Keep native source surfaces visible during initial uploads and
    // spread the texture work across normal animation frames.
    const start=performance.now();let count=0;
    while(primed<registry.records.length&&count<6){
     if(upload(registry.records[primed++]))count++;
     if(count&&performance.now()-start>=2)break;
    }
    return primed===registry.records.length;
   },
   progress:()=>({loaded:primed,total:registry.records.length}),
   render(){
    if(gl.isContextLost())throw Error('GL context lost');
    gl.bindTexture(gl.TEXTURE_2D,tex);let uploads=0;
    for(const r of registry.records)if(upload(r))uploads++;
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    if(geometry!==registry.geometrySerial){
     const data=sceneAtlasVertices(registry.records,packed);
     gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);vertexCount=data.length/10;geometry=registry.geometrySerial;
    }
    gl.clear(gl.COLOR_BUFFER_BIT);gl.useProgram(prog);gl.drawArrays(gl.TRIANGLES,0,vertexCount);
    if((frames++%120===0)&&gl.getError()!==gl.NO_ERROR)throw Error('GL atlas publication');
    return {drawCalls:1,uploads};
   },
   dispose
  };
 }catch{dispose();return null;}
}
