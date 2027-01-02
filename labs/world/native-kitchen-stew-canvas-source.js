// Exact native tiny simmer source. No CPU readback, no nested DOM canvas,
// no independent scheduler. Source transfer is explicit and bounded to one
// dirty 77x99 RGBA tile; this is NOT a zero-upload or physical FPS claim.
import {paintStewReference} from "./native-kitchen-stew-motion.js";
const F=Object.freeze,W=77,H=99,BYTES=W*H*4,need=(v,m)=>{if(!v)throw Error("Stew source: "+m)};
export function createStewExactSimmer(gl,{hidden=()=>false}={}){
 const canvas=new OffscreenCanvas(W,H),g=canvas.getContext("2d",{alpha:true,colorSpace:"srgb",willReadFrequently:true}),tex=gl.createTexture();need(g&&tex,"bounded source");
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
 for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
 for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,null);need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"source allocation");
 let sig=null,closed=false,uploads=0;
 function prepare(pose){
  need(!closed&&!hidden()&&!gl.isContextLost()&&Number.isFinite(pose.time)&&Number.isFinite(pose.age),"current visible source");
  const next=pose.time+":"+pose.age;
  if(next===sig)return tex;
  g.resetTransform();g.clearRect(0,0,W,H);g.setTransform(1,0,0,1,-365,-256);g.save();paintStewReference(g,pose.time,pose.age);g.restore();
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
  const names=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS],prior=names.map(n=>gl.getParameter(n));
  try{gl.pixelStorei(names[0],true);gl.pixelStorei(names[1],true);for(const n of names.slice(2))gl.pixelStorei(n,0);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,canvas);}finally{names.forEach((n,i)=>gl.pixelStorei(n,prior[i]));}
  need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"exact texture upload");sig=next;uploads++;return tex;
 }
 return F({prepare,snapshot:()=>F({uploads,uploadedBytes:uploads*BYTES,maxDirtyBytes:BYTES,allocatedPixels:W*H,pixelReadbacks:0}),dispose(){if(closed)return;closed=true;gl.deleteTexture(tex);canvas.width=canvas.height=1;}});
}
