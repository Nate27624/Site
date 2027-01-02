import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
const F=Object.freeze,need=(ok,m)=>{if(!ok)throw Error("Star beam raster: "+m);};
const VERT=`#version 300 es
precision highp float;uniform vec4 uRect;uniform vec2 uSize;out vec2 uv;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vec2 p=uRect.xy+c*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=c;}`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uTexture;in vec2 uv;out vec4 color;
void main(){color=texture(uTexture,uv);}`;
export function createBeamRasterGpu(gl,{hidden=()=>false, box,size,admitted}={}){
 let program=null,vao=null,tex=null,signature=null,prepared=null,rect=null,closed=false,uploads=0,samples=0;
 function park(){prepared=null;signature=rect=null;if(tex)gl.deleteTexture(tex);tex=null;}
 function dispose(){if(closed)return;closed=true;park();if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);}
 try{
  program=createSceneProgram(gl,VERT,FRAG);vao=gl.createVertexArray();need(program&&vao,"source GPU program");
  const loc=Object.fromEntries(["uRect","uSize","uTexture"].map(k=>[k,gl.getUniformLocation(program,k)]));need(Object.values(loc).every(Boolean),"original source shader ABI");
  function prepare(c,p){
   const row=admitted.get(c);need(!closed&&!hidden()&&row&&p?.length===4&&p.every(Number.isFinite)&&p[0]>0&&p[1]>0&&row.canvas.width===size[0]&&row.canvas.height===size[1],"current original source");
   if(signature!==row.signature){
    const first=!tex;
    if(first){tex=gl.createTexture();need(tex,"source texture");}
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
    if(first){for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);}
    const keys=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS],saved=keys.map(k=>gl.getParameter(k));
    try{gl.pixelStorei(keys[0],false);gl.pixelStorei(keys[1],true);for(const k of keys.slice(2))gl.pixelStorei(k,0);
     if(first)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,row.canvas);else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,row.canvas);
    }finally{keys.forEach((k,i)=>gl.pixelStorei(k,saved[i]));}
    need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"bounded source texture transfer");signature=row.signature;uploads++;
   }
   const [x,y,w,h]=box;rect=[p[2]+x*p[0],p[3]+y*p[1],w*p[0],h*p[1]];prepared=c;return true;
  }
  function sample(c,w,h){
   need(!closed&&!hidden()&&prepared===c&&tex&&rect,"current ordered beam sample");
   gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(loc.uTexture,0);gl.uniform2f(loc.uSize,w,h);gl.uniform4f(loc.uRect,...rect);gl.drawArrays(gl.TRIANGLES,0,6);need(!gl.isContextLost(),"source sample");samples++;
  }
  return F({prepare,sample,park,dispose,snapshot:()=>F({uploads,samples,bytes:uploads*size[0]*size[1]*4,allocatedPixels:tex?size[0]*size[1]:0,preparedRevision:prepared?.revision??null,closed})});
 }catch(e){dispose();throw e;}
}
