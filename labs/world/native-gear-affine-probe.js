// Private lab-gear source-only affine prototype. Exact source geometry from
// original workshop.js; no new clock, DOM or runtime selection.
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Original lab gear: "+m)};
export const GEAR_ID="lab-gear",GEAR_SIZE=F([67,91]),GEAR_PART=F([98,119]),GEAR_RETURN=2.25,GEAR_FPS=60,GEAR_COUNT=136;
export const GEAR_BOX=F([1088.234375,545.375,67.5,91.453125]);
export function gearIndex(age){need(Number.isFinite(age)&&age>=0,"finite age");return age>=GEAR_RETURN?135:Math.min(135,Math.max(0,Math.round(age*GEAR_FPS)));}
export function gearRadians(index){need(Number.isInteger(index)&&index>=0&&index<GEAR_COUNT,"valid source cel index");return 2*Math.PI*(.5-.5*Math.cos(Math.PI*Math.min(1,index/GEAR_FPS/GEAR_RETURN)));}
const VERT=`#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}`;
const FRAG=`#version 300 es
precision highp float;
uniform sampler2D uPart,uFront;uniform vec2 uCS;out vec4 color;
void main(){
 vec2 pixel=vec2(gl_FragCoord.x,91.-gl_FragCoord.y);
 vec2 q=pixel/vec2(62./90.,83./108.)+vec2(484.,23.)-vec2(534.,82.);
 vec2 v=vec2(q.x*1.25,q.y+q.x*.3125);
 vec2 r=vec2(uCS.x*v.x+uCS.y*v.y,-uCS.y*v.x+uCS.x*v.y);
 vec2 uv=(vec2(.8*r.x,r.y-.25*r.x)+vec2(534.,82.)-vec2(484.,23.))/vec2(98.,119.);
 vec4 e=all(greaterThanEqual(uv,vec2(0)))&&all(lessThanEqual(uv,vec2(1)))?texture(uPart,uv):vec4(0);
 vec4 f=texture(uFront,pixel/vec2(67.,91.));color=vec4(f.rgb*e.a+e.rgb*(1.-f.a),e.a);
}`;
const SAMPLE_VERT=`#version 300 es
precision highp float;uniform vec4 uBox,uProj;uniform vec2 uSize;out vec2 vUv;
void main(){int n=gl_VertexID;vec2 q=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vUv=q;vec2 p=(uBox.xy+q*uBox.zw)*uProj.xy+uProj.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`;
const SAMPLE_FRAG=`#version 300 es
precision highp float;uniform sampler2D uEffect;in vec2 vUv;out vec4 color;
void main(){color=texture(uEffect,vec2(vUv.x,1.-vUv.y));}`;
export function createGearAffineGpu(gl,part,front,{hidden=()=>false}={}){
 let src=null,fore=null,target=null,fbo=null,vao=null,program=null,sampleProg=null,closed=false,index=-1,draws=0,samples=0;
 function dispose(){if(closed)return;closed=true;if(src)gl.deleteTexture(src);if(fore)gl.deleteTexture(fore);if(target)gl.deleteTexture(target);if(fbo)gl.deleteFramebuffer(fbo);if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);if(sampleProg)gl.deleteProgram(sampleProg);}
 try{
  need(!hidden()&&part?.width===98&&part?.height===119&&front?.width===67&&front?.height===91,"verified original part and source-local foreground");
  src=gl.createTexture();fore=gl.createTexture();target=gl.createTexture();fbo=gl.createFramebuffer();vao=gl.createVertexArray();
  program=createSceneProgram(gl,VERT,FRAG);sampleProg=createSceneProgram(gl,SAMPLE_VERT,SAMPLE_FRAG);
  need(src&&fore&&target&&fbo&&vao&&program&&sampleProg,"immutable source/target allocation");
  const loc=Object.fromEntries(["uPart","uFront","uCS"].map(k=>[k,gl.getUniformLocation(program,k)])),sloc=Object.fromEntries(["uBox","uProj","uSize","uEffect"].map(k=>[k,gl.getUniformLocation(sampleProg,k)]));
  need([...Object.values(loc),...Object.values(sloc)].every(Boolean),"gear shader ABI");
  const setup=tex=>{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);};
  setup(src);const keys=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS],saved=keys.map(k=>gl.getParameter(k));
  try{gl.pixelStorei(keys[0],false);gl.pixelStorei(keys[1],true);for(const k of keys.slice(2))gl.pixelStorei(k,0);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,part);setup(fore);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,front);}
  finally{keys.forEach((k,i)=>gl.pixelStorei(k,saved[i]));}
  setup(target);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,67,91,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target,0);
  need(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE&&!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"verified source allocation");
  function prepare(i){
   need(!closed&&!hidden(),"visible gear");const theta=gearRadians(i);
   if(index===i)return false;
   gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,67,91);gl.disable(gl.BLEND);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);
   gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,src);gl.uniform1i(loc.uPart,0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,fore);gl.uniform1i(loc.uFront,1);gl.uniform2f(loc.uCS,Math.cos(theta),Math.sin(theta));gl.drawArrays(gl.TRIANGLES,0,3);gl.activeTexture(gl.TEXTURE0);
   need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"gear source draw");index=i;draws++;return true;
  }
  function sample(i,proj,w,h){
   need(!closed&&!hidden()&&index===i&&proj?.length===4&&proj.every(Number.isFinite),"ordered current gear sample");
   gl.useProgram(sampleProg);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,target);gl.uniform1i(sloc.uEffect,0);gl.uniform4fv(sloc.uBox,GEAR_BOX);gl.uniform4fv(sloc.uProj,proj);gl.uniform2f(sloc.uSize,w,h);gl.drawArrays(gl.TRIANGLES,0,6);need(!gl.isContextLost(),"sample current gear");samples++;
  }
  return F({prepare,sample,sourceFramebufferForProof:()=>fbo,dispose,snapshot:()=>F({uploads:2,uploadedPixels:98*119+67*91,allocatedPixels:closed?0:98*119+2*67*91,draws,samples,lastIndex:index,closed})});
 }catch(e){dispose();throw e;}
}
