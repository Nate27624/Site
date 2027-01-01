// Private isolated fixed-density CSS-compositor vs tight-source WebGL
// diagnostic. No world runtime/gameplay/entry/default route or shared cap.
import {drawPondFrogFlight} from "../../src/rooms/pond/frog.js";
import {placeSceneBox} from "../../src/engine/core/scene-space.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {createPondAnimals} from "./pond-animals.js";
import {planFixedFrogConditionalSupport} from "./native-frog-fixed-raster-source.js";
import {measurePrivateBootView} from "./native-static-projected-boot.js";
import {createSceneProgram,sceneInstanceStride} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {compilePackedCommands} from "./gpu-packed-backend.js";
const need=(v,s)=>{if(!v)throw Error(s);},F=Object.freeze;
const MAX_W=96,MAX_H=52,GUTTER=2;
const attrs=[["iWorldX",4,0],["iWorldY",2,4],["iUv",4,6],["iClamp",4,10],["iLocal",4,14],["iMeta",4,18],["iRamp",2,22],["iShadow",4,24],["iParentX",4,28],["iParentY",2,32]];
const quad=([x,y,w,h])=>[x,y,x+w,y,x,y+h,x+w,y+h];
const num=(a,b)=>Math.max(a,Math.min(b,0));
let scene=null;
function init({w,h,dpr,shift=[0,0]}){
 need(!scene&&innerWidth===w&&innerHeight===h&&devicePixelRatio===dpr,"isolated CSS viewport/DPR mismatch");
 const view=measurePrivateBootView({w,h,dpr}).view;need(view.width===w*dpr&&view.height===h*dpr,"backing differs from physical screenshot grid");
 document.documentElement.style.cssText="margin:0;padding:0;background:transparent;overflow:hidden";
 document.body.style.cssText="margin:0;padding:0;background:transparent;overflow:hidden";
 const stage=document.createElement("div");Object.assign(stage.style,{position:"absolute",left:(view.left+shift[0]/dpr)+"px",top:(view.top+shift[1]/dpr)+"px",width:(1344*view.unit)+"px",height:(756*view.unit)+"px"});document.body.append(stage);
 const source=document.createElement("canvas");source.width=220;source.height=170;source.style.pointerEvents="none";placeSceneBox(source,349,526,110,85);stage.append(source);
 const gpu=document.createElement("canvas");gpu.width=view.width;gpu.height=view.height;Object.assign(gpu.style,{position:"absolute",left:"0",top:"0",width:w+"px",height:h+"px",pointerEvents:"none",visibility:"hidden"});document.body.append(gpu);
 const g=source.getContext("2d");
 need(g.lineCap==="butt"&&g.lineJoin==="miter"&&g.miterLimit===10&&getComputedStyle(source).imageRendering==="auto","original Canvas/CSS style");
 const gl=gpu.getContext("webgl2",{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true,failIfMajorPerformanceCaveat:false});need(gl,"actual WebGL2 unavailable");
 const debug=gl.getExtension("WEBGL_debug_renderer_info"),renderer=debug?String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)):"";need(/swiftshader/i.test(renderer),"SwiftShader correctness only");
 const prog=createSceneProgram(gl),vao=gl.createVertexArray(),vbo=gl.createBuffer(),tex=gl.createTexture(),fbo=gl.createFramebuffer(),data=new Float32Array(sceneInstanceStride);
 gl.useProgram(prog);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
 for(const [name,n,offset] of attrs){const at=gl.getAttribLocation(prog,name);need(at>=0,"actual atlas shader attribute "+name);gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,n,gl.FLOAT,false,sceneInstanceStride*4,offset*4);gl.vertexAttribDivisor(at,1);}
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,MAX_W,MAX_H,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.uniform1i(gl.getUniformLocation(prog,"uAtlas"),0);gl.uniform2f(gl.getUniformLocation(prog,"uSize"),view.width,view.height);gl.viewport(0,0,view.width,view.height);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 const box=source.getBoundingClientRect(),device=[box.left*dpr,box.top*dpr,box.width*dpr,box.height*dpr];
 const roi={x:Math.max(0,Math.floor(box.left)-4),y:Math.max(0,Math.floor(box.top)-4),width:Math.min(w,Math.ceil(box.right)+4)-Math.max(0,Math.floor(box.left)-4),height:Math.min(h,Math.ceil(box.bottom)+4)-Math.max(0,Math.floor(box.top)-4)};
 const projection=[device[2]/110,device[3]/85,device[0]-349*device[2]/110,device[1]-526*device[3]/85];
 need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"actual atlas shader init");
 const state=createPondAnimals();need(state.jump(0,false),"original leap initiation");
 scene={source,gpu,g,gl,prog,vao,vbo,tex,fbo,data,view,device,roi,projection,state,renderer,uploads:0,draws:0};
 return {renderer,view,device,roi,projection,cssFilter:getComputedStyle(source).imageRendering,texture:[MAX_W,MAX_H],fixedSource:[220,170],fullSourcePixels:37400,fullSourceBytes:149600,shift};
}
function literal(g,phase,w,h,x=0,y=0){
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h);g.setTransform(2,0,0,2,-x,-y);g.globalAlpha=1;g.globalCompositeOperation="source-over";g.lineCap="butt";g.lineJoin="miter";g.miterLimit=10;
 if(phase!==null)drawPondFrogFlight(g,phase,worldPaintHelpers(g));
}
function premul(c,a){return Math.round(c*a/255);}
function prepare(time,reduced=false){
 const S=scene,{source,g,gl,device,projection}=S;
 let f;if(reduced){const still=createPondAnimals();still.jump(0,true);f=still.update(0).frog;}else f=S.state.update(time).frog;
 const phase=f.active?f.phase:null,plan=phase===null?null:planFixedFrogConditionalSupport(phase,projection);
 literal(g,phase,220,170);const full=g.getImageData(0,0,220,170).data;
 let crop=null,cropDevice=null,sourceChanged=0,sourcePremulChanged=0,sourceMax=0,outsideSource=0,edgeAlpha=0,rawCropAlphaChanged=0,rawCropFirst=null;
 gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
 if(plan?.sourceRect){
  const [x,y,w,h]=plan.sourceRect,x0=x-GUTTER,y0=y-GUTTER,cw=w+2*GUTTER,ch=h+2*GUTTER;
  need(x0>=0&&y0>=0&&x0+cw<=220&&y0+ch<=170&&cw<=MAX_W&&ch<=MAX_H,"isolated crop cap/transparent gutter");
  crop=[x0,y0,cw,ch];
  need(cw*ch<=4992&&cw*ch*4<=19968,"isolated exact source upload cap");
  // Direct TexImageSource subrectangle from the *same original full source
  // canvas*. No second paint, Canvas crop copy, or get/putImageData path.
  gl.bindTexture(gl.TEXTURE_2D,S.tex);gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,x0);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,y0);
  try{gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,cw,ch,gl.RGBA,gl.UNSIGNED_BYTE,source);}
  finally{gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,0);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,0);}
  need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"actual TexImageSource crop upload failed");S.uploads++;
  // Read the one existing texture directly before any sprite sampling.
  // Canvas getImageData is straight RGBA; compare its canonical rounded
  // premul and alpha (not a claim to hidden Canvas backing byte access).
  gl.bindFramebuffer(gl.FRAMEBUFFER,S.fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,S.tex,0);
  need(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"exact crop read framebuffer");
  const sub=new Uint8Array(cw*ch*4);gl.readPixels(0,0,cw,ch,gl.RGBA,gl.UNSIGNED_BYTE,sub);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"actual crop texture read failed");
  for(let j=0;j<170;j++)for(let i=0;i<220;i++){
   const a=(j*220+i)*4;if(i<x0||j<y0||i>=x0+cw||j>=y0+ch){if(full[a+3])outsideSource++;continue;}
   const u=i-x0,v=j-y0,b=(v*cw+u)*4;let pm=false;
   for(let k=0;k<4;k++){const expected=k===3?full[a+3]:premul(full[a+k],full[a+3]),d=Math.abs(expected-sub[b+k]);if(d)pm=true;sourceMax=Math.max(sourceMax,d);}
   if(full[a+3]!==sub[b+3])rawCropAlphaChanged++;
   if(pm){sourcePremulChanged++;if(!rawCropFirst)rawCropFirst={x:i,y:j,source:[...full.slice(a,a+4)],gpuPremul:[...sub.slice(b,b+4)]};}
   if((u<GUTTER||v<GUTTER||u>=cw-GUTTER||v>=ch-GUTTER)&&sub[b+3])edgeAlpha++;
  }
  cropDevice=[device[0]+x0*device[2]/220,device[1]+y0*device[3]/170,cw*device[2]/220,ch*device[3]/170];
  const atlas={pages:[{width:MAX_W,height:MAX_H}],locations:new Map([["isolatedPatch",{page:0,x:0,y:0,width:MAX_W,height:MAX_H}]])};
  const cmd={kind:"sprite",key:"isolatedPatch",source:[0,0,cw,ch],quad:quad(cropDevice),alpha:1};
  compilePackedCommands([cmd],atlas,[1,1,0,0],S.data);
  gl.bindTexture(gl.TEXTURE_2D,S.tex);gl.bindBuffer(gl.ARRAY_BUFFER,S.vbo);gl.bufferSubData(gl.ARRAY_BUFFER,0,S.data);gl.drawArraysInstanced(gl.TRIANGLES,0,6,1);S.draws++;
 }else for(let i=3;i<full.length;i+=4)if(full[i])outsideSource++;
 // Read only actual local crop ROI for diagnostic premultiplied evidence.
 const rr=cropDevice??device,l=Math.max(0,Math.floor(rr[0])-2),t=Math.max(0,Math.floor(rr[1])-2),r=Math.min(S.view.width,Math.ceil(rr[0]+rr[2])+2),b=Math.min(S.view.height,Math.ceil(rr[1]+rr[3])+2),rw=r-l,rh=b-t,raw=new Uint8Array(rw*rh*4);
 gl.readPixels(l,S.view.height-b,rw,rh,gl.RGBA,gl.UNSIGNED_BYTE,raw);need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"actual crop draw/read error");
 let premulViolations=0,rawOutside=0,rawAlphaPixels=0;for(let j=0;j<rh;j++)for(let i=0;i<rw;i++){const k=(j*rw+i)*4,a=raw[k+3],x=l+i,y=b-j-1;if(a)rawAlphaPixels++;if(raw[k]>a||raw[k+1]>a||raw[k+2]>a)premulViolations++;if(a&&(x+1<=rr[0]||y+1<=rr[1]||x>=rr[0]+rr[2]||y>=rr[1]+rr[3]))rawOutside++;}
 return {time,reduced,phase,state:f.state,crop,cropDevice,sourceRepainted:false,rawCropPremulChanged:sourcePremulChanged,rawCropPremulMax:sourceMax,outsideSource,edgeAlpha,premulViolations,rawOutside,rawAlphaPixels,rawCropAlphaChanged,rawCropFirst,sourceMethod:"direct-original-TexImageSource-subrect",uploads:S.uploads,draws:S.draws,bytes:crop?crop[2]*crop[3]*4:0};
}
function show(mode,bg){document.body.style.background=bg==="transparent"?"transparent":bg;scene.source.style.visibility=mode==="reference"?"visible":"hidden";scene.gpu.style.visibility=mode==="candidate"?"visible":"hidden";}
function dispose(){if(!scene)return;const {gl,tex,fbo,vao,vbo,prog}=scene;gl.deleteFramebuffer(fbo);gl.deleteTexture(tex);gl.deleteVertexArray(vao);gl.deleteBuffer(vbo);gl.deleteProgram(prog);scene.source.width=scene.source.height=1;scene.gpu.width=scene.gpu.height=1;scene=null;}
window.frogCropDiagnostic={init,prepare,show,dispose};
