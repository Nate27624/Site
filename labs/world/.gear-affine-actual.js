import {createGearAffineGpu,GEAR_COUNT} from "./native-gear-affine-probe.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
const need=(v,m)=>{if(!v)throw Error(m)};
const image=async src=>{const i=new Image();i.src=src;await i.decode();return i;};
const part=await image("./gear-part.png"),front=await image("./gear-front.png"),atlas=await image("./gear-cels.webp");
const canvas=document.querySelector("canvas"),gl=canvas.getContext("webgl2",{alpha:true,antialias:false,premultipliedAlpha:true,preserveDrawingBuffer:true});
need(gl&&atlas.width===828&&atlas.height===1116,"actual WebGL/atlas");
const gpu=createGearAffineGpu(gl,part,front),ref=document.createElement("canvas");ref.width=67;ref.height=91;const ctx=ref.getContext("2d",{willReadFrequently:true}),rgba=new Uint8Array(67*91*4);
const cels=[],raster=[];
for(let i=0;i<GEAR_COUNT;i++){
 ctx.resetTransform();ctx.clearRect(0,0,67,91);ctx.drawImage(atlas,(i%12)*69+1,Math.floor(i/12)*93+1,67,91,0,0,67,91);
 const a=ctx.getImageData(0,0,67,91).data;
 gpu.prepare(i);gl.bindFramebuffer(gl.FRAMEBUFFER,gpu.sourceFramebufferForProof());gl.readPixels(0,0,67,91,gl.RGBA,gl.UNSIGNED_BYTE,rgba);need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"actual source readback");
 const errors=[];let rgb=0,alpha=0,max=0;
 for(let y=0;y<91;y++)for(let x=0;x<67;x++){
  const j=(y*67+x)*4,k=((90-y)*67+x)*4;
  for(let ch=0;ch<4;ch++){
   const expect=ch===3?a[j+3]:Math.round(a[j+ch]*a[j+3]/255);
   const d=Math.abs(expect-rgba[k+ch]);errors.push(d);if(ch===3)alpha+=d;else rgb+=d;max=Math.max(max,d);
  }
 }
 errors.sort((a,b)=>a-b);
 raster.push({index:i,mean:errors.reduce((a,b)=>a+b,0)/errors.length,p95:errors[Math.floor(.95*(errors.length-1))],p99:errors[Math.floor(.99*(errors.length-1))],max,alphaMean:alpha/(67*91),rgbMean:rgb/(67*91*3)});
}
const snap=gpu.snapshot();gpu.dispose();
const vs=`#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}`,fs=`#version 300 es
precision highp float;uniform sampler2D uAtlas;uniform vec2 uOrigin;out vec4 color;
void main(){vec2 pixel=vec2(gl_FragCoord.x,91.-gl_FragCoord.y);color=texture(uAtlas,(uOrigin+pixel)/vec2(828.,1116.));}`;
const program=createSceneProgram(gl,vs,fs),vao=gl.createVertexArray(),tex=gl.createTexture();
gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,67,91);gl.disable(gl.BLEND);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.useProgram(program);gl.bindVertexArray(vao);gl.uniform1i(gl.getUniformLocation(program,"uAtlas"),0);
for(let i=0;i<GEAR_COUNT;i++){
 const x=(i%12)*69+1,y=Math.floor(i/12)*93+1;
 ctx.clearRect(0,0,67,91);ctx.drawImage(atlas,x,y,67,91,0,0,67,91);const a=ctx.getImageData(0,0,67,91).data;
 gl.uniform2f(gl.getUniformLocation(program,"uOrigin"),x,y);gl.drawArrays(gl.TRIANGLES,0,3);gl.readPixels(0,0,67,91,gl.RGBA,gl.UNSIGNED_BYTE,rgba);need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"actual atlas readback");
 const errors=[];for(let yy=0;yy<91;yy++)for(let xx=0;xx<67;xx++){const j=(yy*67+xx)*4,k=((90-yy)*67+xx)*4;for(let ch=0;ch<4;ch++)errors.push(Math.abs((ch===3?a[j+3]:Math.round(a[j+ch]*a[j+3]/255))-rgba[k+ch]));}
 errors.sort((a,b)=>a-b);cels.push({index:i,mean:errors.reduce((a,b)=>a+b,0)/errors.length,p95:errors[Math.floor(.95*(errors.length-1))],p99:errors[Math.floor(.99*(errors.length-1))],max:errors.at(-1)});
}
gl.deleteTexture(tex);gl.deleteVertexArray(vao);gl.deleteProgram(program);
window.__gearAffineResult={scope:"actual source-native premultiplied raster; hosted software, no physical FPS",renderer:gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL),raster,cels,snap,celPass:cels.every(r=>r.mean<=.25&&r.p95<=1&&r.p99<=2&&r.max<=4),pass:raster.every(r=>r.mean<=.25&&r.p95<=1&&r.p99<=4&&r.max<=15)&&snap.uploads===2&&snap.draws===136};
