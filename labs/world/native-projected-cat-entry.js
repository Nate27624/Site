// Scoped actual browser diagnostic, not a game or default renderer. Exact
// original c75 source cat petting hand passes, original sofa/cat art, actual
// WebGL texture upload from two bounded local Canvas2D sources and 1:1 sample.
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {createLoungeCat,petGeometry,paintPetArm,paintPetGlove} from "./lounge-cat.js";
import {sleepBreath} from "../../src/rooms/lounge/cat-sleep.js";
import {createProjectedActorOwner,PROJECTED_TARGET_LIMITS,planProjectedTarget} from "./native-projected-actor-owner.js";
import {createProjectedCatSpecs,projectedPetPass} from "./native-projected-cat.js";
const qp=new URLSearchParams(location.search),loopback=["localhost","127.0.0.1","::1","[::1]"].includes(location.hostname),soft=loopback&&qp.get("softwareCorrectness")==="1";
if(!loopback)throw Error("Diagnostic loopback only");
const canvas=document.querySelector("canvas"),status=document.querySelector("#status");
const root=new URL("../",location.href),manifestSha="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630";
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),v=>v.toString(16).padStart(2,"0")).join("");
async function get(path,hash){const r=await fetch(new URL(path,root),{credentials:"same-origin",redirect:"error"});if(!r.ok)throw Error(path+" "+r.status);const b=await r.arrayBuffer();if(await sha(b)!==hash)throw Error("Unpinned original "+path);return b;}
function identity(){
 const gl=canvas.getContext("webgl2",{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true,preserveDrawingBuffer:true,failIfMajorPerformanceCaveat:!soft});
 let reason=null,renderer=null,vendor=null;if(!gl||gl.isContextLost())reason="no live WebGL2 context";else{const d=gl.getExtension("WEBGL_debug_renderer_info");if(!d)reason="GPU identity unavailable";else{renderer=String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL));vendor=String(gl.getParameter(d.UNMASKED_VENDOR_WEBGL));const s=renderer+" "+vendor;if(/(^|\W)(warp|swiftshader|llvmpipe|softpipe|software|basic render driver|virtualbox|svga3d|virgl)(\W|$)/i.test(s))reason="software or virtual renderer: "+renderer;else if(!/(intel|nvidia|amd|radeon|apple|adreno|mali|powervr|tegra|qualcomm|arc|geforce)/i.test(s))reason="unrecognized GPU: "+renderer;}}
 if(reason&&!soft||!gl)throw Error("HOLD: "+reason);return {gl,witness:{renderer,vendor,reason,correctnessOnly:!!reason,physicalCandidate:!reason}};
}
const V=`#version 300 es
precision highp float;uniform vec2 uSize,uOrigin,uExtent;out vec2 uv;void main(){uv=vec2((gl_VertexID==1||gl_VertexID==3||gl_VertexID==4)?1.:0.,(gl_VertexID==2||gl_VertexID==4||gl_VertexID==5)?1.:0.);vec2 xy=uOrigin+uExtent*uv;gl_Position=vec4(xy.x/uSize.x*2.-1.,1.-xy.y/uSize.y*2.,0.,1.);}`;
const F=`#version 300 es
precision highp float;uniform sampler2D uImage;uniform vec4 uClip;uniform float uH;in vec2 uv;out vec4 outColor;void main(){vec2 p=vec2(gl_FragCoord.x,uH-gl_FragCoord.y);if(p.x<uClip.x||p.y<uClip.y||p.x>uClip.z||p.y>uClip.w)discard;vec2 sz=vec2(textureSize(uImage,0));outColor=texture(uImage,clamp(uv,vec2(.5)/sz,vec2(1.)-vec2(.5)/sz));}`;
const S=createProjectedCatSpecs();
const views=Object.freeze({
 desktop:{size:[1920,1080],projection:[1.2529002320185614,1.2529002320185614,118.05104408352679,66.40371229698383]},
 mobile:{size:[780,1688],projection:[.5565476190476191,.5565476190476191,16,633.625]},
 fractional:{size:[1640,980],projection:[1.473,1.381,25.27,75.12]}
});
const toPremul=(v)=>{const x=new Uint8Array(v.length);for(let i=0;i<v.length;i+=4){for(let k=0;k<3;k++)x[i+k]=Math.round(v[i+k]*v[i+3]/255);x[i+3]=v[i+3];}return x;};
function diff(a,b,rect,origin){
 if(a.length!==b.length)throw Error("Mismatched pixel witness");let peak=0,over5=0,changed=0,alphaPeak=0,alphaChanged=0,outside=0,outsideCandidate=0;const w=origin[2];
 for(let i=0;i<a.length;i+=4){const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2])),ad=Math.abs(a[i+3]-b[i+3]);peak=Math.max(peak,d);alphaPeak=Math.max(alphaPeak,ad);if(d)changed++;if(d>5)over5++;if(ad)alphaChanged++;if(rect&&(a[i+3]||b[i+3])){const x=origin[0]+i/4%w,y=origin[1]+Math.floor(i/4/w);if(x<rect[0]||y<rect[1]||x>=rect[0]+rect[2]||y>=rect[1]+rect[3]){if(b[i+3])outside++;if(a[i+3])outsideCandidate++;}}}
 return {peak,over5,changed,alphaPeak,alphaChanged,outside,outsideCandidate,strict:over5===0&&alphaChanged===0&&outside===0&&outsideCandidate===0};
}
function png(v,w,h){const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d"),im=g.createImageData(w,h);im.data.set(v);g.putImageData(im,0,0);return c.toDataURL("image/png");}
async function main(){
 const {gl,witness}=identity(),manifest=JSON.parse(new TextDecoder().decode(await get("frozen-art-manifest.json",manifestSha))),rows=new Map(manifest.files.map(r=>[r.destination,r]));
 const read=path=>{const r=rows.get(path);if(!r)throw Error("Missing exact canonical asset "+path);return get(path,r.sha256).then(b=>{if(b.byteLength!==r.bytes)throw Error("Art byte count");return b;});};
 const map=JSON.parse(new TextDecoder().decode(await read("test/world.json"))),B=map.boxes.cat,plate=map.layers.find(x=>x[0]==="sofa-0"),pb=[plate[1]/1.5-28,plate[2]/1.5-53,(plate[3]-plate[1])/1.5,(plate[4]-plate[2])/1.5];
 async function image(path){const b=await read(path),r=rows.get(path),u=URL.createObjectURL(new Blob([b],{type:path.endsWith(".png")?"image/png":"image/webp"})),i=new Image();try{i.src=u;await i.decode();if(i.naturalWidth!==r.dimensions[0]||i.naturalHeight!==r.dimensions[1])throw Error("Art dimensions");return i;}finally{URL.revokeObjectURL(u);}}
 const art={cat:await image("test/cat.png"),sofa:await image("test/sofa-0.webp")};
 const sp=createSceneProgram(gl,V,F),vao=gl.createVertexArray(),U=Object.fromEntries(["uSize","uOrigin","uExtent","uClip","uH","uImage"].map(k=>[k,gl.getUniformLocation(sp,k)])),tex={};if(!sp||!vao||Object.values(U).some(v=>v===null))throw Error("Static reference GPU shader ABI");
 gl.useProgram(sp);gl.uniform1i(U.uImage,0);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
 for(const [k,i] of Object.entries(art)){const z=gl.createTexture();tex[k]=z;gl.bindTexture(gl.TEXTURE_2D,z);for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,i);}
 // Actual known hardware-independent visual diagnostic. Software-host timing
 // never treated as performance. Only diagnostic mode explicitly raises CPU
 // guard to collect pixel witnesses; proposed budgets independently evaluated.
 const diagLimits=witness.correctnessOnly?{maxPaintMsPerFrame:1000,maxPaintMsTotal60:30000,maxUploadCallMsPerFrame:1000,maxTotalCpuMsPerFrame:2000,maxPrepareMsPerFrame:3000}:PROJECTED_TARGET_LIMITS;
 let hidden=false;
 const owner=createProjectedActorOwner(gl,S,{hidden:()=>hidden||document.hidden,limits:diagLimits,makeProgram:createSceneProgram});
 const poses=[],all=[];for(const reduced of [false,true])for(const side of ["left","right"]){
  const c=createLoungeCat(B),[x,y,w,h]=B;c.sit([x+w*(side==="left"?.2:.8),y+h*.5],-.7,0,reduced);const current=[];
  for(let i=0;i<=240;i++){const t=i/60,p=petGeometry(c.update(t),B,reduced);if(p?.reach){const q=Object.freeze({t,p:Object.freeze(p),side,reduced});current.push(q);all.push(q);}}
  const pick=(label,condition)=>{const q=current.find(condition);if(!q)throw Error("Missing original authored source pose "+label);poses.push(Object.freeze({...q,label:(reduced?"reduced":"normal")+"-"+side+"-"+label}));};
  if(reduced){pick("steady",q=>q.p.reach===1);}else{pick("early",q=>q.p.reach<.5);pick("touch",q=>q.p.reach===1&&q.p.release===0);pick("release",q=>q.p.release>.8);pick("heart",q=>q.p.heart>.4&&q.p.heart<.6);}
 }
 if(all.length!==881||poses.length!==10)throw Error("Unexpected exact original pose inventory");
 const source=document.createElement("canvas"),g=source.getContext("2d"),direct=document.createElement("canvas"),dg=direct.getContext("2d");
 let active=null,summary=[];
 function restore(){gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.disable(gl.DEPTH_TEST);gl.colorMask(true,true,true,true);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);}
 function clear(opaque){restore();gl.clearColor(opaque?16/255:0,opaque?24/255:0,opaque?41/255:0,opaque?1:0);gl.clear(gl.COLOR_BUFFER_BIT);}
 function rect(v){const [x,y,w,h]=v,[sx,sy,ox,oy]=active.local;return [x*sx+ox,y*sy+oy,w*sx,h*sy];}
 function sprite(key,box,clip=null){const d=rect(box),p=clip?rect(clip):[0,0,canvas.width,canvas.height];gl.useProgram(sp);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex[key]);gl.uniform2f(U.uSize,canvas.width,canvas.height);gl.uniform2f(U.uOrigin,d[0],d[1]);gl.uniform2f(U.uExtent,d[2],d[3]);gl.uniform4f(U.uClip,p[0],p[1],p[0]+p[2],p[1]+p[3]);gl.uniform1f(U.uH,canvas.height);gl.drawArrays(gl.TRIANGLES,0,6);}
 function catRect(q){const [x,y,w,h]=B,b=q.reduced?0:sleepBreath(q.t),p=q.reduced?0:.012*(1+Math.sin(q.t*7)),sx=1+.008*b,sy=1+.034*b+p,cx=x+w*.5,cy=y+h*25.8/30;return [cx+(x-cx)*sx,cy+(y-cy)*sy,w*sx,h*sy];}
 function catCanvas(ctx,q){ctx.save();ctx.beginPath();ctx.rect(...B);ctx.clip();ctx.drawImage(art.cat,...catRect(q));ctx.restore();}
 function sourceFrame(ctx,q,P,opaque,pass=null,without=false){ctx.reset();if(opaque){ctx.fillStyle="#101829";ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);}ctx.setTransform(P[0],0,0,P[1],P[2],P[3]);if(pass===0){paintPetArm(ctx,q.p);return;}if(pass===1){paintPetGlove(ctx,q.p);return;}ctx.drawImage(art.sofa,...pb);if(q.side==="left")catCanvas(ctx,q);if(!without)paintPetArm(ctx,q.p);if(q.side==="right")catCanvas(ctx,q);if(!without)paintPetGlove(ctx,q.p);}
 function readRaw(){const w=canvas.width,h=canvas.height,raw=new Uint8Array(w*h*4),top=new Uint8Array(raw.length);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,raw);for(let y=0;y<h;y++)top.set(raw.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);return top;}
 function original(q,opaque,pass=null,without=false){const {projection:P,size,roi}=active;source.width=size[0];source.height=size[1];sourceFrame(g,q,P,opaque,pass,without);const pixels=g.getImageData(...roi).data;if(pass===null)return pixels;let outsideRoi=0;const [l,t,w,h]=roi;for(const [x,y,a,b] of [[0,0,size[0],t],[0,t,l,h],[l+w,t,size[0]-l-w,h],[0,t+h,size[0],size[1]-t-h]])if(a&&b){const raw=g.getImageData(x,y,a,b).data;for(let i=3;i<raw.length;i+=4)if(raw[i])outsideRoi++;}return {pixels,outsideRoi};}
 function setup(name){const v=views[name];if(!v)throw Error("Unknown exact projection cohort");const [sx,sy,ox,oy]=v.projection,l=Math.floor(375*sx+ox)-3,t=Math.floor(325*sy+oy)-3,r=Math.ceil(540*sx+ox)+3,b=Math.ceil(425*sy+oy)+3,roi=[l,t,r-l,b-t];if(l<0||t<0||r>v.size[0]||b>v.size[1])throw Error("Fixture projection outside full backing");
  let maxPixels=0,maxOne=0;for(const q of all){const plans=Object.values(S).map(s=>planProjectedTarget(s.bounds(q.p),v.projection,s));maxPixels=Math.max(maxPixels,plans.reduce((a,b)=>a+b.pixels,0));maxOne=Math.max(maxOne,...plans.map(p=>p.pixels));}if(maxPixels>PROJECTED_TARGET_LIMITS.maxDirtyPixelsPerFrame||maxPixels>PROJECTED_TARGET_LIMITS.maxResidentPixels)throw Error("Exact source population exceeds global budget");
  active={...v,name,roi,local:[sx,sy,ox-l,oy-t],sourceSupportAll:all.length,maxPixels,maxOne};canvas.width=direct.width=roi[2];canvas.height=direct.height=roi[3];canvas.style.width=roi[2]+"px";canvas.style.height=roi[3]+"px";restore();return active;}
 function caseAt(index,{capture=false,proveRoi=false}={}){
  const q=poses[index];if(!active||!q)throw Error("Missing source case");const groups=[projectedPetPass("pet-arm",Object.freeze({hand:q.p})),projectedPetPass("pet-glove-heart",Object.freeze({hand:q.p}))],before=owner.snapshot();
  const ok=owner.prepare(groups,active.local,{restoreParent:restore});if(!ok)throw Error("Native projected owner did not prepare visible source");
  const after=owner.snapshot(),warm=owner.prepare(groups,active.local,{restoreParent:restore}),reuse=owner.snapshot();if(!warm||reuse.uploads!==after.uploads)throw Error("Unchanged original source uploaded twice");
  const masks=[];for(let i=0;i<2;i++){clear(false);owner.sample(groups[i],canvas.width,canvas.height);const raw=readRaw(),author=original(q,false,i),ref=toPremul(author.pixels),s=Object.values(S)[i],p=planProjectedTarget(s.bounds(q.p),active.local,s),rect=[p.rect[0]+active.roi[0],p.rect[1]+active.roi[1],p.rect[2],p.rect[3]];const metric=diff(raw,ref,rect,active.roi);masks.push({...metric,originalPixelsOutsideRoi:author.outsideRoi,strict:metric.strict&&author.outsideRoi===0});}
  clear(true);sprite("sofa",pb);sprite("cat",catRect(q),B);const staticRaw=readRaw(),staticRef=toPremul(original(q,true,null,true)),baseline=diff(staticRaw,staticRef,null,active.roi);
  clear(true);sprite("sofa",pb);if(q.side==="left")sprite("cat",catRect(q),B);owner.sample(groups[0],canvas.width,canvas.height);if(q.side==="right")sprite("cat",catRect(q),B);owner.sample(groups[1],canvas.width,canvas.height);const raw=readRaw(),ref=original(q,true),opaque=diff(raw,ref,null,active.roi);
  const incremental=new Uint8Array(raw.length),zero=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)incremental[i]=Math.min(255,Math.abs((raw[i]-staticRaw[i])-(ref[i]-staticRef[i])));const delta=diff(incremental,zero,null,active.roi);
  let cropWitness=null;if(proveRoi){sourceFrame(dg,q,active.local,true);cropWitness=diff(dg.getImageData(0,0,direct.width,direct.height).data,ref,null,active.roi);}
  const deltaCounters={uploads:after.uploads-before.uploads,uploadedBytes:after.uploadedBytes-before.uploadedBytes,painted:after.painted-before.painted,dirtyPixels:after.lastDirtyPixels,reused:reuse.reused-after.reused,cold:before.targetCount===0,released:after.releases-before.releases,resident:after.residentPixels,paintMs:after.lastPaintMs,uploadCallMs:after.lastUploadCallMs,prepareMs:after.lastPrepareMs,guardExceeded:after.lastPaintMs>PROJECTED_TARGET_LIMITS.maxPaintMsPerFrame||after.lastUploadCallMs>PROJECTED_TARGET_LIMITS.maxUploadCallMsPerFrame||after.lastPaintMs+after.lastUploadCallMs>PROJECTED_TARGET_LIMITS.maxTotalCpuMsPerFrame||after.lastPrepareMs>PROJECTED_TARGET_LIMITS.maxPrepareMsPerFrame};
  const result={label:q.label,sourceTime:q.t,sourceState:q.p,projection:active,transparent:masks,opaque,staticBaseline:baseline,incrementalDifference:delta,cropWitness,counters:deltaCounters,strict:masks.every(m=>m.strict)&&opaque.strict&&(!cropWitness||cropWitness.strict),softwareTimingQualified:false};
  summary.push(result);
  if(capture)return {...result,reference:png(ref,canvas.width,canvas.height),native:png(raw,canvas.width,canvas.height),baselineNative:png(staticRaw,canvas.width,canvas.height),baselineReference:png(staticRef,canvas.width,canvas.height)};
  return result;
 }
 function park(){hidden=true;const before=owner.snapshot();owner.park();const parked=owner.snapshot();hidden=false;if(parked.targetCount!==0||parked.residentPixels!==0||parked.releases-before.releases!==before.targetCount)throw Error("Projected target park did not release art");return {before,parked};}
 window.__PROJECTED=Object.freeze({setup,caseAt,park,poses:()=>poses.map(q=>({label:q.label,t:q.t,p:q.p})),summary:()=>({witness,rows:summary,owner:owner.snapshot(),sourcePoses:all.length,selected:poses.length,proposedLimits:PROJECTED_TARGET_LIMITS,diagnosticLimits:diagLimits,fullWorld:false,performanceMeasured:false,currentNativeDirectHeld:true,scope:"only actual cat arm+glove/heart passes and original sofa/cat art; no full cat/avatar/world claim"})});
 window.__PROJECTED_READY=true;status.textContent="Scoped original cat source proof (not full world)";
}
main().catch(e=>{window.__PROJECTED_ERROR=String(e);status.textContent=String(e);console.error(e);});
