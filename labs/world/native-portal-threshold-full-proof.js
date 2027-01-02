// Test-only full-scene raw context reference. Never bundled by normal entry.
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {createViewportPlateCache} from "./viewport-plate-cache.js";
import {HOUSE3_BOX,THRESHOLD_CEL_ASSETS} from "./native-portal-threshold-cels.js";
const VERT=`#version 300 es
precision highp float;uniform vec4 uRect,uUv;uniform vec2 uSize;out vec2 uv;
void main(){int i=gl_VertexID;vec2 p=vec2(i==1||i==4||i==5?1.:0.,i==2||i==3||i==5?1.:0.);uv=uUv.xy+p*uUv.zw;gl_Position=vec4((uRect.xy+p*uRect.zw)/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uTexture;in vec2 uv;out vec4 frag;void main(){frag=texture(uTexture,uv);}`;
const need=(v,m)=>{if(!v)throw Error("Threshold context proof: "+m)};
export function proveThresholdContext(gl,W,H,projection,mode,index,holes,old,sheets,support,before,observed,drawOriginal){
 const active=new OffscreenCanvas(956,650),g=active.getContext("2d",{alpha:true});g.drawImage(old,0,0);for(let i=0;i<2;i++){const [x,y]=THRESHOLD_CEL_ASSETS[i].rect,[w,h]=THRESHOLD_CEL_ASSETS[i].size;g.clearRect(x,y,w,h);g.drawImage(sheets[i],index%8*w,Math.floor(index/8)*h,w,h,x,y,w,h);}
 const program=createSceneProgram(gl,VERT,FRAG),vao=gl.createVertexArray(),fbo=gl.createFramebuffer(),target=gl.createTexture();need(program&&vao&&fbo&&target,"reference GPU objects");
 const loc=Object.fromEntries(["uSize","uRect","uUv","uTexture"].map(k=>[k,gl.getUniformLocation(program,k)])),priorA=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL),priorB=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
 function tex(image){const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,image);return t;}
 function src(image){
  if(mode==="linear"){const [sx,sy,ox,oy]=projection,[x,y,w,h]=HOUSE3_BOX,t=tex(image);return {rows:[{t,box:[ox+x*sx,oy+y*sy,w*sx,h*sy],uv:[0,0,1,1]}],close:()=>gl.deleteTexture(t)};}
  const cache=createViewportPlateCache({enabled:true,maxPixels:650000}),q=cache.prepareFullFrame(image,HOUSE3_BOX,projection,[W,H],support);need(q,"exact actual viewport cache");const rows=[],ts=[];for(const p of q.parts){const t=tex(p.bitmap);ts.push(t);for(const c of p.copies){const [x,y,w,h]=c.source;rows.push({t,box:c.dest,uv:[x/p.bitmap.width,y/p.bitmap.height,w/p.bitmap.width,h/p.bitmap.height]});}}return {rows,close:()=>{for(const t of ts)gl.deleteTexture(t);cache.reset();}};
 }
 function draw(image,root=false){
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,target);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,before);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target,0);need(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"reference framebuffer");
  const source=root?null:src(image);try{gl.viewport(0,0,W,H);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.disable(gl.DEPTH_TEST);gl.colorMask(true,true,true,true);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(program);gl.bindVertexArray(vao);gl.uniform1i(loc.uTexture,0);gl.uniform2f(loc.uSize,W,H);if(root){drawOriginal();}else for(const r of source.rows){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,r.t);gl.uniform4f(loc.uRect,...r.box);gl.uniform4f(loc.uUv,...r.uv);gl.drawArrays(gl.TRIANGLES,0,6);}const raw=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,raw);need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"reference raw read");return raw;}finally{source?.close();}
 }
 try{
  const ref=draw(active),rest=draw(old,true);let peak=0,insidePeak=0,outsidePeak=0,outsideChanged=0,changed=0,above1=0;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const i=((H-1-y)*W+x)*4,inHole=holes.some(([l,t,r,b])=>x>=l&&x<r&&y>=t&&y<b);let d=0,d0=0;
   for(let c=0;c<4;c++){d=Math.max(d,Math.abs((inHole?ref:rest)[i+c]-observed[i+c]));d0=Math.max(d0,Math.abs(rest[i+c]-observed[i+c]));}
   peak=Math.max(peak,d);if(d>1)above1++;if(inHole)insidePeak=Math.max(insidePeak,d);else{outsidePeak=Math.max(outsidePeak,d);if(d0)outsideChanged++;}if(d0)changed++;
  }
  return {index,mode,holes,peak,insidePeak,outsidePeak,outsideChanged,changed,above1,pass:peak<=1&&outsideChanged===0&&changed>0};
 }finally{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fbo);gl.deleteTexture(target);gl.deleteVertexArray(vao);gl.deleteProgram(program);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,priorA);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,priorB);gl.viewport(0,0,W,H);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);}
}
