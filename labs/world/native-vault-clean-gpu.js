import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {VAULT_PATCH} from "./native-vault-dish-map.js";
import {ownsStudyVault} from "./native-study-vault-room.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Vault active patch: "+m);};
export const VAULT_CROP=F([1212.6666666666667,313.6666666666667,74,141.33333333333334]);
export const projectVaultCrop=p=>F([p[2]+VAULT_CROP[0]*p[0],p[3]+VAULT_CROP[1]*p[1],VAULT_CROP[2]*p[0],VAULT_CROP[3]*p[1]]);
const VERT=`#version 300 es
precision highp float;uniform vec4 uRect;uniform vec2 uSize;out vec2 uv;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vec2 p=uRect.xy+c*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=c;}`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uTexture;in vec2 uv;out vec4 color;
void main(){color=texture(uTexture,uv);}`;
export function createVaultCleanGpu(gl,image,{hidden=()=>false}={}){
 let program=null,vao=null,tex=null,closed=false,samples=0;
 function dispose(){if(closed)return;closed=true;if(tex)gl.deleteTexture(tex);if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);}
 try{
  need(!hidden()&&image?.width===VAULT_PATCH.dimensions[0]&&image?.height===VAULT_PATCH.dimensions[1],"verified bounded original clean crop");
  program=createSceneProgram(gl,VERT,FRAG);vao=gl.createVertexArray();tex=gl.createTexture();need(program&&vao&&tex,"one patch allocation");
  const loc=Object.fromEntries(["uRect","uSize","uTexture"].map(k=>[k,gl.getUniformLocation(program,k)]));need(Object.values(loc).every(Boolean),"source ABI");
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
  const a=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL),b=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
  try{gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,image);}
  finally{gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,a);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,b);}
  need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"one verified immutable patch transfer");
  function sample(c,box,w,h){need(!closed&&!hidden()&&ownsStudyVault(c,c.revision,c.state.time,c.state.still)&&!c.state.still&&c.state.age<1.45,"active verified vault receipt");gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(loc.uTexture,0);gl.uniform2f(loc.uSize,w,h);gl.uniform4f(loc.uRect,...box);gl.drawArrays(gl.TRIANGLES,0,6);samples++;}
  return F({sample,dispose,snapshot:()=>F({uploads:1,allocatedPixels:closed?0:VAULT_PATCH.dimensions[0]*VAULT_PATCH.dimensions[1],samples,closed})});
 }catch(e){dispose();throw e;}
}
