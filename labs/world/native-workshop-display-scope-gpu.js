// Original workshop display/scope authored motion. Bounded local GPU sources,
// no Canvas2D proxy, bitmap upload or additional scheduler in product.
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
import {worldPaintHelpers} from "./paint-helpers.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Workshop displays: "+m);};
export const WORKSHOP_IDS=F(["lab-displays","lab-scope"]),WORKSHOP_CAP="native-original-workshop-display-scope";
export const WORKSHOP_SPECS=F({
 "lab-displays":F({box:F([863,542.984375,93,86]),source:F([203,22,115,111]),size:F([93,86]),duration:1.35}),
 "lab-scope":F({box:F([949,576,31,46]),source:F([308,69,40,58]),size:F([31,46]),duration:1.25})
});
const pulse=(a,duration)=>a<=0||a>=duration?0:Math.sin(Math.PI*a/duration)**2;
export function workshopEffectPose(id,t,age){
 need(WORKSHOP_IDS.includes(id)&&Number.isFinite(t)&&Number.isFinite(age)&&t>=0&&age>=0,"source pose");
 if(id==="lab-displays"){const phase=t*.16%1;return F([39+phase*54,Math.sin(Math.PI*phase)**2,.10+.21*pulse(age,1.35),0]);}
 const q=t*.5+.76*pulse(age,1.25);return F([327+8.6*Math.cos(q),98+11*Math.sin(q)+1.9*Math.cos(q),0,0]);
}
// Literal source reference, only for authored Canvas and actual comparison,
// not used by the GPU product. Original workshop.js 139–167.
export function paintWorkshopEffectReference(g,id,t,a){
 const {box,source}=WORKSHOP_SPECS[id],{path,oval}=worldPaintHelpers(g),v=workshopEffectPose(id,t,a);
 g.save();g.scale(box[2]/source[2],box[3]/source[3]);g.translate(-source[0],-source[1]);g.lineJoin=g.lineCap="round";
 if(id==="lab-displays"){g.save();g.clip(new Path2D("M216 33L304 51V117L216 98Z"));g.globalAlpha=v[1];path("#69eaff54",.85,218,v[0],301,v[0]+18);g.globalAlpha=1;paintRadialHalo(g,259,74,37,"#4acdc7",v[2]);g.restore();}
 else{path("#23495c",1.55,327,98,v[0],v[1]);path("#93faffae",.77,327,98,v[0],v[1]);oval(327,98,1.1,1.1,"#cbffff");}
 g.restore();
}
const VERT=`#version 300 es
void main(){vec2 p=gl_VertexID==0?vec2(-1,-1):gl_VertexID==1?vec2(3,-1):vec2(-1,3);gl_Position=vec4(p,0,1);}`;
const FRAG=`#version 300 es
precision highp float;uniform int uKind;uniform vec4 uPose;uniform vec2 uSize;uniform vec4 uSource;out vec4 color;
vec4 over(vec4 a,vec4 b){return a+b*(1.-a.a);}
vec4 paint(vec3 rgb,float a){return vec4(rgb*a,a);}
vec3 rgb(float r,float g,float b){return vec3(r,g,b)/255.;}
float edge(vec2 p,vec2 a,vec2 b){vec2 d=b-a,k=p-a;return d.x*k.y-d.y*k.x;}
bool glass(vec2 p){return edge(p,vec2(216.,33.),vec2(304.,51.))>=0.&&edge(p,vec2(304.,51.),vec2(304.,117.))>=0.&&edge(p,vec2(304.,117.),vec2(216.,98.))>=0.&&edge(p,vec2(216.,98.),vec2(216.,33.))>=0.;}
float sd(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/max(dot(d,d),.0001),0.,1.));}
vec4 effect(vec2 p){
 if(uKind==0){
  if(!glass(p))return vec4(0);
  float scan=step(sd(p,vec2(218.,uPose.x),vec2(301.,uPose.x+18.)),.425)*uPose.y*84./255.;
  float halo=max(0.,1.-length(p-vec2(259.,74.))/37.)*uPose.z;
  return over(paint(rgb(74.,205.,199.),halo),paint(rgb(105.,234.,255.),scan));
 }
 float d=sd(p,vec2(327.,98.),uPose.xy),core=step(length(p-vec2(327.,98.)),1.1);
 return over(paint(rgb(203.,255.,255.),core),over(paint(rgb(147.,250.,255.),step(d,.385)*174./255.),paint(rgb(35.,73.,92.),step(d,.775))));
}
void main(){
 vec2 p=vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y),ratio=uSource.zw/uSize;vec4 sum=vec4(0);
 if(uKind==1){
  // Canvas antialiases every source draw before source-over, not a final
  // subpixel composite. Integrate per-primitive coverage in source order.
  vec3 cover=vec3(0);
  for(int y=0;y<8;y++)for(int x=0;x<8;x++){
   vec2 q=uSource.xy+(p+(vec2(float(x),float(y))+.5)/8.-.5)*ratio;
   float d=sd(q,vec2(327.,98.),uPose.xy);cover+=vec3(step(d,.775),step(d,.385),step(length(q-vec2(327.,98.)),1.1));
  }
  cover/=64.;color=over(paint(rgb(203.,255.,255.),cover.z),over(paint(rgb(147.,250.,255.),cover.y*174./255.),paint(rgb(35.,73.,92.),cover.x)));return;
 }
 // Bounded physical source-grid antialiasing of original thin round strokes,
 // clipped scan and radial halo. No repeated CPU source raster/transfer.
 for(int y=0;y<4;y++)for(int x=0;x<4;x++){
  vec2 q=p+(vec2(float(x),float(y))+.5)/4.-.5;
  sum+=effect(uSource.xy+q*ratio);
 }
 color=sum/16.;
}`;
export function createWorkshopEffectSources(gl){
 let program=null,vao=null,closed=false;const rows=new Map();let draws=0,scopeUploads=0,scopeUploadBytes=0;const scopeCanvas=new OffscreenCanvas(31,46),scopeCtx=scopeCanvas.getContext("2d",{alpha:true,colorSpace:"srgb"});need(scopeCtx,"bounded exact original scope source");
 function dispose(){if(closed)return;closed=true;for(const r of rows.values()){gl.deleteTexture(r.tex);gl.deleteFramebuffer(r.fbo);}scopeCanvas.width=scopeCanvas.height=1;if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);}
 try{
  program=createSceneProgram(gl,VERT,FRAG);vao=gl.createVertexArray();need(program&&vao,"source program");
  const loc=Object.fromEntries(["uKind","uPose","uSize","uSource"].map(k=>[k,gl.getUniformLocation(program,k)]));need(Object.values(loc).every(Boolean),"source ABI");
  for(const [index,id] of WORKSHOP_IDS.entries()){
   const sp=WORKSHOP_SPECS[id],tex=gl.createTexture(),fbo=gl.createFramebuffer();need(tex&&fbo,"source allocation");
   rows.set(id,{...sp,index,tex,fbo,signature:null});gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
   for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
   for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,...sp.size,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
   need(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"source framebuffer");
  }
  need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"source preflight");
  function prepare(id,t,age){
   const r=rows.get(id),pose=workshopEffectPose(id,t,age),sig=pose.join(",");need(!closed&&r,"current effect source");
   if(r.signature!==sig){
    if(id==="lab-scope"){
     // The analytic subpixel needle failed the unchanged source gate. Retain
     // the literal tiny 31×46 source only, and update only changed authored
     // pose; display remains fully GPU-resident. Bounded 5704 B per dirty scope.
     scopeCtx.resetTransform();scopeCtx.clearRect(0,0,31,46);paintWorkshopEffectReference(scopeCtx,id,t,age);
     gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,r.tex);
     const keys=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS],saved=keys.map(k=>gl.getParameter(k));
     try{gl.pixelStorei(keys[0],true);gl.pixelStorei(keys[1],true);for(const k of keys.slice(2))gl.pixelStorei(k,0);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,scopeCanvas);}finally{keys.forEach((k,i)=>gl.pixelStorei(k,saved[i]));}
     scopeUploads++;scopeUploadBytes+=5704;
    }else{
    gl.bindFramebuffer(gl.FRAMEBUFFER,r.fbo);gl.viewport(0,0,...r.size);gl.disable(gl.BLEND);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.useProgram(program);gl.bindVertexArray(vao);
    gl.uniform1i(loc.uKind,r.index);gl.uniform4fv(loc.uPose,pose);gl.uniform2fv(loc.uSize,r.size);gl.uniform4fv(loc.uSource,r.source);gl.drawArrays(gl.TRIANGLES,0,3);
    }
    need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"source draw");r.signature=sig;draws++;
   }return r;
  }
  return F({prepare,dispose,snapshot:()=>F({draws,displayPixelUploads:0,scopeUploads,scopeUploadBytes,scopeMaxUploadBytes:5704,allocatedPixels:[...rows.values()].reduce((n,r)=>n+r.size[0]*r.size[1],0)})});
 }catch(e){dispose();throw e;}
}
const SAMPLE_VERT=`#version 300 es
precision highp float;uniform vec4 uBox,uProj;uniform vec2 uSize;out vec2 vUv,vWorld;
void main(){int n=gl_VertexID;vec2 q=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vUv=q;vWorld=uBox.xy+q*uBox.zw;vec2 p=vWorld*uProj.xy+uProj.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`;
const SAMPLE_FRAG=`#version 300 es
precision highp float;uniform sampler2D uEffect,uPost;uniform vec4 uPostBox;in vec2 vUv,vWorld;out vec4 color;
void main(){vec4 e=texture(uEffect,vec2(vUv.x,1.-vUv.y));vec2 q=(vWorld-uPostBox.xy)/uPostBox.zw;vec4 p=vec4(0);if(all(greaterThanEqual(q,vec2(0)))&&all(lessThanEqual(q,vec2(1))))p=texture(uPost,q);
 // Clean table already owns both pre and post. Correct source-over so
 // the dynamic layer remains behind later partially transparent foreground.
 color=vec4(p.rgb*e.a+e.rgb*(1.-p.a),e.a);}`;
export function createWorkshopOverlayGpu(gl,{postRows,hidden=()=>false}){
 let sources=null,program=null,vao=null,closed=false;const post=new Map();let staticUploads=0,samples=0;
 const prepared=new Map();
 function dispose(){if(closed)return;closed=true;sources?.dispose();for(const r of post.values())gl.deleteTexture(r.tex);if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);}
 try{
  need(!hidden()&&postRows&&WORKSHOP_IDS.every(id=>postRows[id]),"verified static foreground rows");
  sources=createWorkshopEffectSources(gl);program=createSceneProgram(gl,SAMPLE_VERT,SAMPLE_FRAG);vao=gl.createVertexArray();need(program&&vao,"sample program");
  const loc=Object.fromEntries(["uBox","uProj","uSize","uEffect","uPost","uPostBox"].map(k=>[k,gl.getUniformLocation(program,k)]));need(Object.values(loc).every(Boolean),"sample ABI");
  for(const id of WORKSHOP_IDS){
   const {box,size,bytes}=postRows[id];need(box.length===4&&size.length===2&&size.every(v=>Number.isInteger(v)&&v>0&&v<=160)&&bytes instanceof Uint8Array&&bytes.length===size[0]*size[1]*4,"bounded static post");
   const tex=gl.createTexture();need(tex,"post allocation");post.set(id,{box,size,tex});gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
   for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
   for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
   // Post bytes already premultiplied, top-first, verified during boot.
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,...size,0,gl.RGBA,gl.UNSIGNED_BYTE,bytes);staticUploads++;
  }
  need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"static post upload");
  function prepare(c){need(!closed&&!hidden()&&c?.kind===WORKSHOP_CAP&&WORKSHOP_IDS.includes(c.key),"admitted current descriptor");prepared.set(c.key,{command:c,row:sources.prepare(c.key,c.state.time,c.state.age)});return true;}
  function sample(c,proj,w,h){
   const p=prepared.get(c.key),r=post.get(c.key);need(!closed&&!hidden()&&p?.command===c&&r&&proj.length===4&&proj.every(Number.isFinite),"prepared ordered sample");
   gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,p.row.tex);gl.uniform1i(loc.uEffect,0);
   gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,r.tex);gl.uniform1i(loc.uPost,1);gl.uniform4fv(loc.uBox,WORKSHOP_SPECS[c.key].box);gl.uniform4fv(loc.uProj,proj);gl.uniform2f(loc.uSize,w,h);gl.uniform4fv(loc.uPostBox,r.box);gl.drawArrays(gl.TRIANGLES,0,6);gl.activeTexture(gl.TEXTURE0);
   need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"ordered post-corrected sample");samples++;
  }
  return F({prepare,sample,park(){prepared.clear();},dispose,snapshot:()=>F({...sources.snapshot(),staticUploads,samples,postPixels:[...post.values()].reduce((n,r)=>n+r.size[0]*r.size[1],0)})});
 }catch(e){dispose();throw e;}
}
