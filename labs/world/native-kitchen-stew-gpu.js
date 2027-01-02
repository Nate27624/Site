// Original 51x35 static pot and 77x99 exact simmer tile through the one
// ordered WebGL renderer. No full kitchen surface, no CPU readback.
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {createStewExactSimmer} from "./native-kitchen-stew-canvas-source.js";
import {STEW_CAP,STEW_WORLD,STEW_POT_WORLD,STEW_SIMMER_WORLD} from "./native-kitchen-stew-room.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Original stew GPU: "+m)};
const VERT=`#version 300 es
precision highp float;uniform vec4 uBox,uProj;uniform vec2 uSize;out vec2 vWorld;
void main(){int n=gl_VertexID;vec2 q=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vWorld=uBox.xy+q*uBox.zw;vec2 p=vWorld*uProj.xy+uProj.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uPot,uSimmer,uPost;uniform vec4 uPotBox,uSimmerBox,uPostBox;uniform float uAngle;in vec2 vWorld;out vec4 color;
vec4 over(vec4 a,vec4 b){return a+b*(1.-a.a);}
bool inside(vec2 q){return all(greaterThanEqual(q,vec2(0)))&&all(lessThanEqual(q,vec2(1)));}
vec4 kitchenFilter(vec4 e){if(e.a<=0.)return vec4(0);vec3 c=e.rgb/e.a;float l=dot(c,vec3(.213,.715,.072));c=mix(vec3(l),c,.76);c=clamp(c,0.,1.)*.97;c=clamp((c-.5)*.91+.5,0.,1.);return vec4(c*e.a,e.a);}
void main(){
 vec2 pivot=uPotBox.xy+uPotBox.zw*vec2(26./51.,30./35.);float k=cos(uAngle),s=sin(uAngle);vec2 d=vWorld-pivot;
 vec2 x=pivot+vec2(k*d.x+s*d.y,-s*d.x+k*d.y);
 vec2 qp=(x-uPotBox.xy)/uPotBox.zw,qs=(vWorld-uSimmerBox.xy)/uSimmerBox.zw,qpost=(vWorld-uPostBox.xy)/uPostBox.zw;
 vec4 pot=inside(qp)?texture(uPot,qp):vec4(0),sim=inside(qs)?texture(uSimmer,vec2(qs.x,1.-qs.y)):vec4(0),post=inside(qpost)?texture(uPost,qpost):vec4(0);
 vec4 e=kitchenFilter(over(sim,pot));color=vec4(post.rgb*e.a+e.rgb*(1.-post.a),e.a);
}`;
export function createStewGpu(gl,{sources,hidden=()=>false}){
 let closed=false,program=null,vao=null,simmer=null,prepared=null,samples=0;const textures=[];
 function dispose(){if(closed)return;closed=true;simmer?.dispose();for(const t of textures)gl.deleteTexture(t);if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);}
 try{
  need(!hidden()&&sources?.length===2&&sources[0]?.width===51&&sources[0]?.height===35&&sources[1]?.width===95&&sources[1]?.height===115,"exact static pot and foreground sources");
  simmer=createStewExactSimmer(gl,{hidden});program=createSceneProgram(gl,VERT,FRAG);vao=gl.createVertexArray();need(program&&vao,"source program");
  const loc=Object.fromEntries(["uBox","uProj","uSize","uPotBox","uSimmerBox","uPostBox","uAngle","uPot","uSimmer","uPost"].map(x=>[x,gl.getUniformLocation(program,x)]));need(Object.values(loc).every(Boolean),"source uniforms");
  for(const im of sources){const tex=gl.createTexture();need(tex,"immutable texture");textures.push(tex);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);const keys=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS],old=keys.map(k=>gl.getParameter(k));try{for(const k of keys)gl.pixelStorei(k,0);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);}finally{keys.forEach((k,i)=>gl.pixelStorei(k,old[i]));}}
  need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"immutable uploads");
  function prepare(c){need(!closed&&!hidden()&&c.kind===STEW_CAP,"owned current stew descriptor");prepared={command:c,tex:simmer.prepare(c.state)};return true;}
  function sample(c,projection,w,h){need(!closed&&!hidden()&&prepared?.command===c&&projection.length===4,"accepted exact source");
    gl.useProgram(program);gl.bindVertexArray(vao);
    for(const [i,t,key] of [[0,textures[0],"uPot"],[1,prepared.tex,"uSimmer"],[2,textures[1],"uPost"]]){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(loc[key],i);}
    gl.uniform4fv(loc.uBox,STEW_WORLD);gl.uniform4fv(loc.uProj,projection);gl.uniform2f(loc.uSize,w,h);gl.uniform4fv(loc.uPotBox,STEW_POT_WORLD);gl.uniform4fv(loc.uSimmerBox,STEW_SIMMER_WORLD);gl.uniform4fv(loc.uPostBox,STEW_WORLD);gl.uniform1f(loc.uAngle,c.state.angle*Math.PI/180);
    gl.drawArrays(gl.TRIANGLES,0,6);gl.activeTexture(gl.TEXTURE0);need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"ordered stew sample");samples++;
  }
  return F({prepare,sample,park(){prepared=null;},dispose,snapshot:()=>F({...simmer.snapshot(),staticUploads:2,staticPixels:51*35+95*115,samples})});
 }catch(e){dispose();throw e;}
}
