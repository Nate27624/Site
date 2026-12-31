// Opt-in destination-pixel native sprite shadow groups. The author supplies
// a single original atlas affine sprite; no CPU raster, pixel read or upload.
// Prior native stripe calibration [2,9,28,54,68,54,28,9,2]/254 is not an
// exact Canvas kernel proof. Strict raster qualification remains false.
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
export const NATIVE_SHADOW_CAP="native-destination-sprite-shadow";
export const SHADOW_DIM=128;
const DIM=SHADOW_DIM,KEYS=Object.freeze({"pond-koi-orange":"orangeAtlas","pond-koi-blue":"blueAtlas"});
const finite=a=>Array.isArray(a)&&a.every(Number.isFinite);
const VERT=`#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}`;
const HORIZONTAL=`#version 300 es
precision highp float;precision highp int;
uniform sampler2D uBody;uniform ivec2 uExtent;
out vec4 frag;
const float w[9]=float[9](2.,9.,28.,54.,68.,54.,28.,9.,2.);
float alphaAt(ivec2 p){return any(lessThan(p,ivec2(0)))||any(greaterThanEqual(p,uExtent))?0.:texelFetch(uBody,p,0).a;}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);float a=0.;for(int i=0;i<9;i++)a+=w[i]*alphaAt(p+ivec2(i-4,0));frag=vec4(a/254.,0.,0.,1.);}`;
const COMPOSITE_VERT=`#version 300 es
precision highp float;uniform vec2 uSize,uOrigin,uExtentF;
void main(){vec2 p=vec2((gl_VertexID==1||gl_VertexID==3||gl_VertexID==4)?1.:0.,(gl_VertexID==2||gl_VertexID==4||gl_VertexID==5)?1.:0.);vec2 xy=uOrigin+p*uExtentF;gl_Position=vec4(2.*xy.x/uSize.x-1.,1.-2.*xy.y/uSize.y,0.,1.);}`;
const COMPOSITE=`#version 300 es
precision highp float;precision highp int;
uniform sampler2D uBody,uHorizontal;uniform ivec2 uBase,uExtent;
out vec4 frag;
const float w[9]=float[9](2.,9.,28.,54.,68.,54.,28.,9.,2.);
float alphaAt(ivec2 p){return any(lessThan(p,ivec2(0)))||any(greaterThanEqual(p,uExtent))?0.:texelFetch(uHorizontal,p,0).r;}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy)-uBase;
 if(any(lessThan(p,ivec2(0)))||any(greaterThanEqual(p,uExtent)))discard;
 float a=0.;for(int i=0;i<9;i++)a+=w[i]*alphaAt(p+ivec2(0,3+i-4));
 a=a*(160./255.)/254.;vec4 shadow=vec4(vec3(4.,46.,82.)/255.*a,a);
 vec4 body=texelFetch(uBody,p,0);frag=body+shadow*(1.-body.a);
}`;
export function validateNativeShadowGroup(c){
 const b=c?.body,s=c?.shadow;
 if(c?.kind!=="native-sprite-shadow-group"||!Object.hasOwn(KEYS,c.key)||!b||b.key!==KEYS[c.key]||![undefined,"sprite"].includes(b.kind)||b.parentLocal!=null||b.alpha!==1||!finite(b.source)||b.source.length!==4||b.source[0]<0||b.source[1]<0||b.source[2]<=0||b.source[3]<=0||!finite(b.quad)||b.quad.length!==8||Math.abs(b.quad[6]-b.quad[2]-b.quad[4]+b.quad[0])>1e-6||Math.abs(b.quad[7]-b.quad[3]-b.quad[5]+b.quad[1])>1e-6||s?.color!=="#042e52a0"||s.blur!==3||s.units!=="destination-canvas-pixels"||s.offset?.length!==2||s.offset[0]!==0||s.offset[1]!==3)throw Error("HOLD unsupported exact native sprite shadow group");
 return b;
}
export function planNativeShadow(c,projection){
 const b=validateNativeShadowGroup(c);
 if(!finite(projection)||projection.length!==4||projection[0]<=0||projection[1]<=0)throw Error("Invalid native shadow projection");
 const [sx,sy,ox,oy]=projection,q=b.quad.map((v,i)=>v*(i%2?sy:sx)+(i%2?oy:ox));
 const xs=q.filter((_,i)=>i%2===0),ys=q.filter((_,i)=>i%2);
 // conservative transparent apron around actual source affine body plus
 // measured 4px blur support and +3px destination y shadow offset.
 const l=Math.floor(Math.min(...xs))-5,t=Math.floor(Math.min(...ys))-5,r=Math.ceil(Math.max(...xs))+5,bot=Math.ceil(Math.max(...ys))+8;
 const w=r-l,h=bot-t;
 if(w<=0||h<=0||w>DIM||h>DIM)throw Error("HOLD native sprite shadow target exceeds fixed bounds");
 return Object.freeze({rect:Object.freeze([l,t,w,h]),localProjection:Object.freeze([sx,sy,ox-l,oy-t]),pixels:w*h});
}
export function createNativeSpriteShadowOwner(gl,{hidden=()=>false,makeProgram=createSceneProgram}={}){
 const targets=new Map();let hprog,prog,vao,hu,u,closed=false,blocked=null,builds=0,bodyDraws=0,blurDraws=0,compositeDraws=0,allocations=0,releases=0,lastPixels=0,maxPixels=0,gpuCalls=0;
 function uniforms(p,keys){const a=Object.fromEntries(keys.map(k=>[k,gl.getUniformLocation(p,k)]));if(Object.values(a).some(x=>x===null))throw Error("Native shadow shader ABI");return a;}
 function release(t){if(t.fboBody)gl.deleteFramebuffer(t.fboBody);if(t.fboHorizontal)gl.deleteFramebuffer(t.fboHorizontal);if(t.body)gl.deleteTexture(t.body);if(t.horizontal)gl.deleteTexture(t.horizontal);}
 function park(){for(const t of targets.values()){release(t);releases++;}targets.clear();lastPixels=0;}
 function dispose(){if(closed)return;park();closed=true;if(hprog)gl.deleteProgram(hprog);if(prog)gl.deleteProgram(prog);if(vao)gl.deleteVertexArray(vao);}
 try{
  if(gl.getParameter(gl.MAX_TEXTURE_SIZE)<DIM)throw Error("Native shadow fixed target unsupported");
  hprog=makeProgram(gl,VERT,HORIZONTAL);prog=makeProgram(gl,COMPOSITE_VERT,COMPOSITE);vao=gl.createVertexArray();if(!hprog||!prog||!vao)throw Error("Native shadow GPU resources unavailable");
  hu=uniforms(hprog,["uBody","uExtent"]);u=uniforms(prog,["uBody","uHorizontal","uSize","uOrigin","uExtentF","uExtent","uBase"]);
  gl.useProgram(hprog);gl.uniform1i(hu.uBody,0);gl.useProgram(prog);gl.uniform1i(u.uBody,0);gl.uniform1i(u.uHorizontal,1);
 }catch(e){dispose();throw e;}
 function texture(){const t=gl.createTexture();if(!t)throw Error("Native shadow texture allocation");gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,DIM,DIM);for(const v of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,v,gl.NEAREST);for(const v of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,v,gl.CLAMP_TO_EDGE);return t;}
 function fbo(t){const f=gl.createFramebuffer();if(!f)throw Error("Native shadow FBO allocation");gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){gl.deleteFramebuffer(f);throw Error("Native shadow FBO incomplete");}return f;}
 function allocate(){const t={body:null,horizontal:null,fboBody:null,fboHorizontal:null};try{gl.activeTexture(gl.TEXTURE0);t.body=texture();t.horizontal=texture();t.fboBody=fbo(t.body);t.fboHorizontal=fbo(t.horizontal);allocations++;return t;}catch(e){release(t);throw e;}}
 function prepare(groups,projection,{renderBody,restoreParent}){
  if(closed||blocked)throw Error(blocked??"Native shadow owner closed");if(hidden()){park();return false;}
  if(!Array.isArray(groups)||groups.length>2||typeof renderBody!=="function"||typeof restoreParent!=="function")throw Error("Native shadow group capacity or callbacks");
  const next=new Map();
  for(const c of groups){if(next.has(c.key))throw Error("Duplicate native shadow group");next.set(c.key,{c,p:planNativeShadow(c,projection)});}
  try{
   for(const [k,t] of targets)if(!next.has(k)){release(t);targets.delete(k);releases++;}
   lastPixels=0;
   for(const [key,{c,p}] of next){
    if(hidden()){park();return false;}
    let t=targets.get(key);if(!t){t=allocate();targets.set(key,t);}
    const [, ,w,h]=p.rect;lastPixels+=p.pixels;
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,t.fboBody);gl.viewport(0,0,w,h);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.disable(gl.DEPTH_TEST);gl.colorMask(true,true,true,true);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    renderBody(c.body,p.localProjection,w,h);bodyDraws++;if(hidden()){park();return false;}
    gl.bindFramebuffer(gl.FRAMEBUFFER,t.fboHorizontal);gl.viewport(0,0,w,h);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.BLEND);gl.useProgram(hprog);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t.body);gl.uniform2i(hu.uExtent,w,h);gl.drawArrays(gl.TRIANGLES,0,3);blurDraws++;gpuCalls++;
    t.plan=p;t.command=c;builds++;
   }
   maxPixels=Math.max(maxPixels,lastPixels);return true;
  }catch(e){blocked=String(e);park();throw e;}
  finally{gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);restoreParent();}
 }
 function sample(c,width,height){
  const t=targets.get(c.key);if(closed||blocked||hidden()||!t||t.command!==c)throw Error("Unprepared native shadow group");
  const [l,top,w,h]=t.plan.rect;gl.useProgram(prog);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t.body);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,t.horizontal);
  gl.uniform2f(u.uSize,width,height);gl.uniform2f(u.uOrigin,l,top);gl.uniform2f(u.uExtentF,w,h);gl.uniform2i(u.uExtent,w,h);gl.uniform2i(u.uBase,l,height-top-h);
  gl.drawArrays(gl.TRIANGLES,0,6);compositeDraws++;gpuCalls++;gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);
 }
 return {capabilities:Object.freeze([NATIVE_SHADOW_CAP]),rasterQualified:false,prepare,sample,park,dispose,snapshot:()=>({builds,bodyDraws,blurDraws,compositeDraws,allocations,releases,lastPixels,maxPixels,targetCount:targets.size,residentPixels:targets.size*DIM*DIM*2,residentBytes:targets.size*DIM*DIM*2*4,gpuCalls,cpuPixelUploads:0,cpuReadbacks:0,blocked,closed})};
}
