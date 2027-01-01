// Private native-GPU avatar occlusion. Static authored c75 depth alpha planes.
// A group is composited once, exactly as native depthPainter's multipart source-in.
// No Canvas, CPU bitmap, GPU readback or per-frame texture upload.
import {activeDepth,depthScratchRect,objectLevel} from "./depth-occlusion.js";
import {packAtlas} from "../../src/engine/render/scene-v2/atlas-pack.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
export const DEPTH_PLANE_LIMIT=40,DEPTH_SCRATCH_LIMIT=256;
const atten=[0,.20,.43,.62],clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const maxima=new WeakMap();function peak(p){if(!maxima.has(p)){let n=0;for(const a of p.alpha)n=Math.max(n,a);maxima.set(p,n);}return maxima.get(p);}
export function planDepthAtlas(data,maxDim=2048){
 const planes=[],lookup=new Map();
 for(const g of data.groups)for(const p of g.planes){const key="p"+planes.length;planes.push({key,plane:p});lookup.set(p,key);}
 if(planes.length>DEPTH_PLANE_LIMIT)throw Error("Too many authored depth planes");
 const pack=packAtlas(planes.map(({key,plane:p})=>({id:key,width:p.w,height:p.h})),{maxWidth:maxDim,maxHeight:maxDim,maxArea:2_000_000});
 if(!pack)throw Error("Depth atlas allocation");
 return {...pack,planes,lookup};
}
// Same backing-domain bounds/index arithmetic as fillDepthImage. Restrict
// CPU work to exact center overlap scalar and early-exit mask presence.
function activeSamples(active,projection,rect){
 const [originX,originY,width,height]=rect,{scaleX,scaleY,offsetX,offsetY}=projection;
 return active.map(a=>{
  if(a.sample)throw Error("Dynamic depth plane not ported; retain native actor path");
  const p=a.plane,[l,t,bw,bh]=p.box,ax=scaleX*l+offsetX-originX-.5,ay=scaleY*t+offsetY-originY-.5;
  return {...a,ax,ay,dx:scaleX*bw,dy:scaleY*bh,left:clamp(Math.ceil(ax),0,width),right:clamp(Math.ceil(ax+scaleX*bw),0,width),top:clamp(Math.ceil(ay),0,height),bottom:clamp(Math.ceil(ay+scaleY*bh),0,height)};
 });
}
function pixelAlpha(samples,px,py,includeRail=true){
 let object=0,rail=0;
 for(const a of samples){
  if(px<a.left||px>=a.right||py<a.top||py>=a.bottom||a.rail&&!includeRail)continue;
  const p=a.plane,x=clamp((px-a.ax)*p.w/a.dx-.5,0,p.w-1),y=clamp((py-a.ay)*p.h/a.dy-.5,0,p.h-1),i0=Math.floor(x),i1=Math.min(i0+1,p.w-1),b0=Math.floor(y),b1=Math.min(b0+1,p.h-1),f=x-i0,d=y-b0;
  const alpha=((p.alpha[b0*p.w+i0]*(1-f)+p.alpha[b0*p.w+i1]*f)*(1-d)+(p.alpha[b1*p.w+i0]*(1-f)+p.alpha[b1*p.w+i1]*f)*d)*a.opacity;
  if(a.rail)rail+=alpha*(1-rail/255);else object+=alpha*(1-object/255);
 }
 const level=objectLevel(object),alpha=Math.round(255*(1-atten[level])*(1-rail/255));
 return {level,alpha};
}
export function depthGroupPlan(data,point,projection,multi=false){
 const original=activeDepth(data,point,projection.unit,!!projection.skipDesk,!!projection.skipBag,projection.puppyDepth??null);
 const active=original.map(a=>{if(!a.sample)return a;const alpha=projection.puppyDepth?.alpha;if(a.id!=="lab-bench"||!(alpha instanceof Uint8Array)||alpha.length!==3072)throw Error("Exact dynamic puppy depth source unavailable");return {...a,plane:{box:a.plane.box,w:64,h:48,alpha},sample:null,dynamicPuppy:true};});
 if(!active.length)return null;
 if(active.some(a=>a.sample))throw Error("Dynamic depth plane not ported; retain native actor path");
 const rect=depthScratchRect(point,projection),[originX,originY,w,h]=rect,{scaleX,scaleY,offsetX,offsetY,unit}=projection;
 if(w<1||h<1||w>DEPTH_SCRATCH_LIMIT||h>DEPTH_SCRATCH_LIMIT||w*h*(multi?2:1)>65536)throw Error("Depth scratch exceeds bounded avatar extent");
 const samples=activeSamples(active,projection,rect);
 // Immutable plane maxima give a conservative upper bound on any pixel;
 // avoid scanning a large scratch on near-zero contact opacity.
 let objectMax=0,railMax=0;
 for(const a of samples){const v=peak(a.plane)*a.opacity;if(a.rail)railMax+=v*(1-railMax/255);else objectMax+=v*(1-objectMax/255);}
 if(objectMax<78&&railMax<=.5)return {rect,active,samples,overlap:false,masked:false,centerSamples:0,presenceSamples:0};
 const cx=point[0]+1/unit,cy=point[1]-18/unit,r=11.5/unit,r2=r*r;
 const minX=clamp(Math.ceil((cx-r)*scaleX+offsetX-originX-.5),0,w),maxX=clamp(Math.ceil((cx+r)*scaleX+offsetX-originX-.5),0,w),
  minY=clamp(Math.ceil((cy-r)*scaleY+offsetY-originY-.5),0,h),maxY=clamp(Math.ceil((cy+r)*scaleY+offsetY-originY-.5),0,h);
 let covered=0,masked=false,overlap=false,centerSamples=0,presenceSamples=0;
 center:for(let py=minY;py<maxY;py++){
  const wy=(originY+py+.5-offsetY)/scaleY;
  for(let px=minX;px<maxX;px++){
   const wx=(originX+px+.5-offsetX)/scaleX;
   if((wx-cx)**2+(wy-cy)**2>=r2)continue;
   const {level}=pixelAlpha(samples,px,py,false);centerSamples++;
   if(level){masked=true;covered+=level;}
   if(covered*4*unit*unit/(scaleX*scaleY)>600){overlap=true;break center;}
  }
 }
 // Source returns false if no pixel alpha changes. Preserve that path rather
 // than route a nonmasked pose through a tiny offscreen group.
 if(!masked){
  const l=Math.min(...samples.map(a=>a.left)),r=Math.max(...samples.map(a=>a.right)),t=Math.min(...samples.map(a=>a.top)),b=Math.max(...samples.map(a=>a.bottom));
  presence:for(let py=t;py<b;py++)for(let px=l;px<r;px++){
   presenceSamples++;if(pixelAlpha(samples,px,py,true).alpha<255){masked=true;break presence;}
  }
 }
 return {rect,active,samples,overlap,masked,centerSamples,presenceSamples};
}
// Reference diagnostic per-pixel only; never used to upload a runtime mask.
export function depthPlanAlpha(plan,px,py){return pixelAlpha(plan.samples,px,py,true).alpha;}
const VERT=`#version 300 es
uniform vec2 uMainSize;uniform vec4 uRect;
out vec2 vLocal;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);
vec2 pos=uRect.xy+c*uRect.zw;gl_Position=vec4(pos/uMainSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);vLocal=c*uRect.zw;}`;
const FRAG=`#version 300 es
precision highp float;precision highp int;
uniform sampler2D uAvatar;uniform sampler2D uDepth;uniform vec4 uRect;
uniform int uCount;uniform vec4 uBox[40];uniform vec4 uAtlas[40];uniform vec4 uMeta[40];uniform vec4 uBounds[40];uniform float uOverlap;
in vec2 vLocal;out vec4 color;
float alphaAt(int j,vec2 pixel){
 vec4 box=uBox[j],a=uAtlas[j],bounds=uBounds[j];
 if(any(lessThan(pixel,bounds.xy))||any(greaterThanEqual(pixel,bounds.zw)))return 0.;
 vec2 uv=clamp((pixel-box.xy)*a.zw/box.zw-.5,vec2(0.),a.zw-1.);ivec2 b=ivec2(floor(uv)),e=min(b+1,ivec2(a.zw)-1),o=ivec2(a.xy);vec2 f=fract(uv);
 float a0=floor(texelFetch(uDepth,o+b,0).r*255.+.5),a1=floor(texelFetch(uDepth,o+ivec2(e.x,b.y),0).r*255.+.5),a2=floor(texelFetch(uDepth,o+ivec2(b.x,e.y),0).r*255.+.5),a3=floor(texelFetch(uDepth,o+e,0).r*255.+.5);
 return ((a0*(1.-f.x)+a1*f.x)*(1.-f.y)+(a2*(1.-f.x)+a3*f.x)*f.y)*uMeta[j].x;
}
void main(){
 ivec2 pixel=ivec2(floor(vLocal)),texel=ivec2(pixel.x,int(uRect.w)-1-pixel.y);
 vec4 body=texelFetch(uAvatar,texel,0);
 if(body.a==0.){color=vec4(0.);return;}
 float object=0.,rail=0.;
 for(int j=0;j<40;j++){
  if(j>=uCount)break;float a=alphaAt(j,vec2(pixel));
  if(uMeta[j].y>.5)rail+=a*(1.-rail/255.);else object+=a*(1.-object/255.);
 }
 float att=object<78.?0.:object<139.?.20:object<206.?.43:.62;
 float alpha=floor(255.*(1.-att)*(1.-rail/255.)+.5)/255.;
 color=body*(alpha*uOverlap);
}`;
export function createGpuDepthGroups(gl,data,{hidden=()=>false,includePuppy=false}={}){
 const atlas=planDepthAtlas(data,Math.min(2048,gl.getParameter(gl.MAX_TEXTURE_SIZE)));
 const puppySlot=includePuppy?Object.freeze({x:260,y:0,width:64,height:48}):null;
 if(puppySlot&&(atlas.width!==464||atlas.height!==1246||atlas.planes.length!==39||[...atlas.slots.values()].some(r=>r.x<324&&r.x+r.width>260&&r.y<48&&r.y+r.height>0)))throw Error("Original packed dynamic depth reservation overlap");
 const mask=gl.createTexture(),body=gl.createTexture(),fbo=gl.createFramebuffer(),vao=gl.createVertexArray();
 if(!mask||!body||!fbo||!vao)throw Error("Depth resource allocation");
 let program=null,closed=false,active=false,rendered=null,lastKey=null,last=null,groups=0,uploads=0,puppyUploads=0,puppyKey=null,puppyDepthGroups=0;
 const box=new Float32Array(DEPTH_PLANE_LIMIT*4),loc=new Float32Array(DEPTH_PLANE_LIMIT*4),meta=new Float32Array(DEPTH_PLANE_LIMIT*4),bounds=new Float32Array(DEPTH_PLANE_LIMIT*4);
 const dispose=()=>{if(closed)return;closed=true;gl.deleteTexture(mask);gl.deleteTexture(body);gl.deleteFramebuffer(fbo);gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);};
 try{
  if(hidden())throw Error("Hidden before depth atlas");
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,mask);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,atlas.width,atlas.height,0,gl.RED,gl.UNSIGNED_BYTE,null);
  for(const {key,plane:p} of atlas.planes){if(hidden())throw Error("Hidden during depth atlas");const slot=atlas.slots.get(key);gl.texSubImage2D(gl.TEXTURE_2D,0,slot.x,slot.y,p.w,p.h,gl.RED,gl.UNSIGNED_BYTE,p.alpha);uploads++;}
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
  gl.bindTexture(gl.TEXTURE_2D,body);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,DEPTH_SCRATCH_LIMIT,DEPTH_SCRATCH_LIMIT,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,body,0);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Avatar group framebuffer incomplete");
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);program=createSceneProgram(gl,VERT,FRAG);
  gl.useProgram(program);gl.uniform1i(gl.getUniformLocation(program,"uAvatar"),0);gl.uniform1i(gl.getUniformLocation(program,"uDepth"),1);
  if(gl.getError()!==gl.NO_ERROR)throw Error("Depth GPU initialization failed");
 }catch(e){gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);dispose();throw e;}
 const projectionOf=(p,unit,flags)=>({scaleX:p[0],scaleY:p[1],offsetX:p[2],offsetY:p[3],unit,skipDesk:!!flags?.skipDesk,skipBag:!!flags?.skipBag,puppyDepth:flags?.puppyDepth});
 return {...(puppySlot?{writePuppy(key,alpha){if(closed||hidden()||typeof key!=="string"||!(alpha instanceof Uint8Array)||alpha.length!==3072)throw Error("Invalid staged original depth raster");gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,mask);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);try{gl.texSubImage2D(gl.TEXTURE_2D,0,260,0,64,48,gl.RED,gl.UNSIGNED_BYTE,alpha);}finally{gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);}puppyKey=key;puppyUploads++;},parkPuppy(){puppyKey=null;lastKey=null;last=null;}}:{}),prepare(point,p,unit,multi,flags){
  if(closed||hidden())throw Error("Depth group unavailable");
  const projection=projectionOf(p,unit,flags);
  if(flags?.labPuppy&&(!puppySlot||!flags.puppyDepth||flags.puppyDepth.alpha&&flags.puppyDepth.key!==puppyKey))throw Error("Uncommitted original puppy depth raster");
  const key=[...point,...p,unit,multi,!!flags?.skipDesk,!!flags?.skipBag,!!flags?.staticFixture,flags?.puppyDepth?.key??""].join(":");
  if(key!==lastKey){last=depthGroupPlan(data,point,projection,multi);
   if(last?.active.some(a=>a.id==="lab-bench")&&!flags?.puppyDepth&&!flags?.staticFixture)throw Error("Lab dynamic depth state required; retain native actor path");
   lastKey=key;}
  return last;
 },begin(plan){
  if(active||closed||!plan?.masked)throw Error("Invalid depth group begin");
  const [x,y,w,h]=plan.rect;active=true;rendered=null;
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,w,h);gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  return [w,h,x,y];
 },finish(plan){
  if(!active||closed||!plan?.masked)throw Error("Invalid depth group end");
  active=false;rendered=plan;gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 },composite(plan,p,mainWidth,mainHeight,clip){
  if(active||closed||rendered!==plan)throw Error("Invalid depth group composite");
  gl.viewport(0,0,mainWidth,mainHeight);
  const [l,t,r,b]=clip;gl.enable(gl.SCISSOR_TEST);gl.scissor(l,mainHeight-b,r-l,b-t);
  for(let i=0;i<plan.active.length;i++){const a=plan.samples[i],slot=a.dynamicPuppy?puppySlot:atlas.slots.get(atlas.lookup.get(a.plane));
   if(!slot)throw Error("Depth plane atlas lookup");box.set([a.ax,a.ay,a.dx,a.dy],i*4);bounds.set([a.left,a.top,a.right,a.bottom],i*4);loc.set([slot.x,slot.y,a.plane.w,a.plane.h],i*4);meta.set([a.opacity,a.rail?1:0,0,0],i*4);}
  gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,body);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,mask);
  gl.uniform2f(gl.getUniformLocation(program,"uMainSize"),mainWidth,mainHeight);gl.uniform4fv(gl.getUniformLocation(program,"uRect"),plan.rect);
  gl.uniform1i(gl.getUniformLocation(program,"uCount"),plan.active.length);gl.uniform4fv(gl.getUniformLocation(program,"uBox[0]"),box.subarray(0,plan.active.length*4));gl.uniform4fv(gl.getUniformLocation(program,"uAtlas[0]"),loc.subarray(0,plan.active.length*4));gl.uniform4fv(gl.getUniformLocation(program,"uMeta[0]"),meta.subarray(0,plan.active.length*4));gl.uniform4fv(gl.getUniformLocation(program,"uBounds[0]"),bounds.subarray(0,plan.active.length*4));gl.uniform1f(gl.getUniformLocation(program,"uOverlap"),plan.overlap?.84:1);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.TRIANGLES,0,6);gl.activeTexture(gl.TEXTURE0);groups++;if(plan.active.some(a=>a.dynamicPuppy))puppyDepthGroups++;
 },abort(){active=false;rendered=null;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0);},dispose,snapshot:()=>({groups,uploads,allocatedAlphaPixels:closed?0:atlas.area,avatarScratchPixels:closed?0:DEPTH_SCRATCH_LIMIT**2,...(puppySlot?{puppyUploads,puppyDepthGroups}:{}),closed})};
}
