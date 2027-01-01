// Private exact threshold local raster and immutable ordered foreground.
import {drawNativePortalThreshold,THRESHOLD_BOX} from "./native-portal-threshold-source.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Original portal threshold HOLD: "+m);};
export const THRESHOLD_FOREGROUND_BOX=F([643/1.5-28,520/1.5-53,223/1.5,124/1.5]);
const VERT=`#version 300 es
precision highp float;uniform vec4 uRect;uniform vec2 uSize;out vec2 uv;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);
vec2 p=uRect.xy+c*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=c;}`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uTexture;in vec2 uv;out vec4 color;
void main(){color=texture(uTexture,uv);}`;
export function createPrivatePortalThresholdGpu(gl,port,foreground,{hidden=()=>false}={}){
 need(foreground?.width===223&&foreground?.height===124&&typeof port?.owns==="function","Verified foreground/source receipt");
 let program=null,vao=null,tex=null,fore=null,scratch=null,g=null,closed=false,painted=-1,prepared=null,paints=0,uploads=0,samples=0;
 function alloc(w,h){const t=gl.createTexture();need(t,"texture allocation");gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);
  for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);return t;}
 function park(){prepared=null;painted=-1;if(tex)gl.deleteTexture(tex);tex=null;if(scratch)scratch.width=scratch.height=1;scratch=g=null;}
 function dispose(){if(closed)return;closed=true;park();if(fore)gl.deleteTexture(fore);if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);fore=vao=program=null;}
 function transfer(image){
  const a=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL),b=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
  try{gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,image);}
  finally{gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,a);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,b);}
  need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"original threshold upload");
 }
 try{
  need(!hidden(),"Visible ownership");program=createSceneProgram(gl,VERT,FRAG);vao=gl.createVertexArray();need(program&&vao,"Source projection program");
  const rectLoc=gl.getUniformLocation(program,"uRect"),sizeLoc=gl.getUniformLocation(program,"uSize"),texLoc=gl.getUniformLocation(program,"uTexture");
  need(rectLoc&&sizeLoc&&texLoc,"Source projection ABI");
  fore=alloc(223,124);transfer(foreground);foreground=null;
  function prepare(frame){
   need(!closed&&!hidden()&&port.owns(frame)&&frame.threshold,"Exact shared threshold receipt");const p=frame.threshold;
   need(Number.isSafeInteger(p.paintSerial)&&p.paintSerial>=painted&&p.paintSerial>0&&p.pulse>=0&&p.pulse<=1,"Threshold pose serial");
   if(!tex){tex=alloc(184,225);scratch=document.createElement("canvas");scratch.width=184;scratch.height=225;g=scratch.getContext("2d");need(g,"Original threshold scratch");}
   if(p.paintSerial!==painted){
    g.resetTransform();g.clearRect(0,0,184,225);drawNativePortalThreshold(g,p.age);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);transfer(scratch);painted=p.paintSerial;paints++;uploads++;
   }prepared=frame;return true;
  }
  function sample(projection,w,h){
   need(!closed&&!hidden()&&prepared&&port.owns(prepared)&&painted===prepared.threshold.paintSerial,"Prepared threshold receipt");const [sx,sy,ox,oy]=projection;
   gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(texLoc,0);gl.uniform2f(sizeLoc,w,h);
   for(const [t,[x,y,rw,rh]] of [[tex,THRESHOLD_BOX],[fore,THRESHOLD_FOREGROUND_BOX]]){gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform4f(rectLoc,x*sx+ox,y*sy+oy,rw*sx,rh*sy);gl.drawArrays(gl.TRIANGLES,0,6);}
   need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"Threshold/foreground ordered samples");samples++;
  }
  return F({prepare,sample,park,dispose,snapshot:()=>F({paints,uploads,samples,uploadedBytes:223*124*4+uploads*184*225*4,allocatedBytes:(fore?223*124*4:0)+(tex?184*225*4:0),scratchPixels:scratch?184*225:0,painted,preparedRevision:prepared?.revision??null,closed,passageQualified:false,flightQualified:false})});
 }catch(e){dispose();throw e;}
}
