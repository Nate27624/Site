// Isolated actual GPU correctness diagnostic only. No normal renderer entry.
import {bakeRackResponseAtlas,createRackSourceGridGpu} from "./native-server-rack-source-grid-gpu.js";
import {rackLightCommands,RACK_BOX,RACK_SOURCE} from "../labs/world/native-server-rack-source.js";
import {paintRadialHalo} from "../src/engine/render/radial-light.js";
import {measurePrivateBootView} from "../labs/world/native-static-projected-boot.js";
const need=(x,m)=>{if(!x)throw Error(m);};
const toB64=b=>{let s="";for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);};
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
const verified=async(path,sha)=>{const r=await fetch(path,{cache:"no-store",redirect:"error"});need(r.ok,"missing exact rack fixture "+path);const b=await r.arrayBuffer();need(await digest(b)===sha,"unverified exact rack fixture "+path);return b;};
const json=b=>JSON.parse(new TextDecoder().decode(b));
const cvs=(w,h,alpha=true)=>{const canvas=new OffscreenCanvas(w,h),ctx=canvas.getContext("2d",{alpha});need(ctx,"original default OffscreenCanvas unavailable");return {canvas,ctx};};
const px=(ctx,w,h)=>new Uint8Array(ctx.getImageData(0,0,w,h).data);
function premul(b){
 const out=b.slice();for(let i=0;i<out.length;i+=4){const a=out[i+3];for(let j=0;j<3;j++)out[i+j]=Math.round(out[i+j]*a/255);}return out;
}
function straight(b){
 const out=b.slice();for(let i=0;i<out.length;i+=4){const a=out[i+3];for(let j=0;j<3;j++)out[i+j]=a?Math.min(255,Math.round(out[i+j]*255/a)):0;}return out;
}
function flip(b,w,h){
 const out=new Uint8Array(b.length),stride=w*4;
 for(let y=0;y<h;y++)out.set(b.subarray(y*stride,(y+1)*stride),(h-1-y)*stride);
 return out;
}
function stats(a,b,mask,w,h){
 need(a.length===b.length&&a.length===w*h*4,"mismatched comparison inventory");
 let peak=0,rgbPeak=0,alphaPeak=0,outsidePeak=0,changed=0,gt1=0,gt2=0,gt5=0,insideChanged=0,left=w,top=h,right=-1,bottom=-1;
 for(let i=0;i<a.length;i+=4){
  let p=0;for(let j=0;j<4;j++){const d=Math.abs(a[i+j]-b[i+j]);p=Math.max(p,d);if(j===3)alphaPeak=Math.max(alphaPeak,d);else rgbPeak=Math.max(rgbPeak,d);}
  peak=Math.max(peak,p);const k=i/4;if(!mask[k])outsidePeak=Math.max(outsidePeak,p);
  if(p){changed++;if(mask[k])insideChanged++;const x=k%w,y=Math.floor(k/w);left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}
  if(p>1)gt1++;if(p>2)gt2++;if(p>5)gt5++;
 }
 return {pixels:w*h,peak,rgbPeak,alphaPeak,outsidePeak,changed,gt1,gt2,gt5,insideChanged,bbox:changed?[left,top,right+1,bottom+1]:null};
}
function alphaOutside(a,mask){let n=0;for(let i=0;i<mask.length;i++)if(!mask[i])n=Math.max(n,a[i*4+3]);return n;}
const maskFor=(support,p,w,h)=>{
 const [sx,sy,ox,oy]=p,m=new Uint8Array(w*h);
 for(const [l,t,r,b] of support){
  const x0=Math.max(0,Math.floor((l/1.5-28)*sx+ox)),x1=Math.min(w,Math.ceil((r/1.5-28)*sx+ox));
  const y0=Math.max(0,Math.floor((t/1.5-53)*sy+oy)),y1=Math.min(h,Math.ceil((b/1.5-53)*sy+oy));
  for(let y=y0;y<y1;y++)m.fill(1,y*w+x0,y*w+x1);
 }
 need(m.some(v=>v===1),"empty original projected support");return m;
};
function cropView(id,measurement){
 if(id==="native-source-grid")return {id,width:98,height:126,projection:[1,1,-715,-541],origin:[0,0],measured:null};
 const a=measurePrivateBootView(measurement).view,[sx,sy,ox,oy]=a.projection;
 const [x,y,w,h]=RACK_BOX,l=Math.floor(x*sx+ox)-4,t=Math.floor(y*sy+oy)-4,r=Math.ceil((x+w)*sx+ox)+4,b=Math.ceil((y+h)*sy+oy)+4;
 return {id,width:r-l,height:b-t,projection:[sx,sy,ox-l,oy-t],origin:[l,t],measured:{w:a.w,h:a.h,width:a.width,height:a.height,unit:a.unit,projection:a.projection}};
}
function originalLocal(literal,t,age){
 const source=document.createElement("canvas");source.id="layered-server-rack";source.width=98;source.height=126;
 const g=source.getContext("2d");need(g,"original default HTML canvas context unavailable");const v={canvas:source,ctx:g},[sx,sy,sw,sh]=RACK_SOURCE;
 g.setTransform(98/sw,0,0,126/sh,0,0);g.translate(-sx,-sy);g.lineCap=g.lineJoin="round";
 literal(t,age,(...args)=>paintRadialHalo(g,...args),Math.sin);return v;
}
function projectedOriginal(local,p,w,h,back=null){
 const o=cvs(w,h,!back),g=o.ctx;
 if(back)g.drawImage(back,0,0);
 const [sx,sy,ox,oy]=p;g.setTransform(sx,0,0,sy,ox,oy);
 g.drawImage(local,...RACK_BOX);return o;
}
function backdrop(plate,box,p,w,h){
 const v=cvs(w,h,false),g=v.ctx;g.fillStyle="#101829";g.fillRect(0,0,w,h);
 const [sx,sy,ox,oy]=p;g.setTransform(sx,0,0,sy,ox,oy);g.drawImage(plate,...box);return v;
}
function actualGpu(w,h,meta,bytes){
 const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
 const gl=canvas.getContext("webgl2",{alpha:true,antialias:false,depth:false,stencil:true,premultipliedAlpha:true,preserveDrawingBuffer:true});
 need(gl&&!gl.isContextLost(),"actual WebGL2 unavailable");const ext=gl.getExtension("WEBGL_debug_renderer_info");
 need(ext,"actual renderer identity unavailable");const renderer=String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)),vendor=String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));
 need(/swiftshader|software|llvmpipe|softpipe|warp|basic render driver/i.test(renderer+" "+vendor),"explicit isolated software renderer witness required");
 const grid=createRackSourceGridGpu(gl,meta,bytes),fbo=gl.createFramebuffer(),texture=gl.createTexture();
 need(fbo&&texture,"isolated common backdrop allocation failed");gl.viewport(0,0,w,h);
 function read(){const b=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"actual readback GL error");return flip(b,w,h);}
 function blank(){gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.colorMask(true,true,true,true);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);need(gl.getError()===gl.NO_ERROR,"actual clear GL error");}
 function seed(opaque){
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,flip(opaque,w,h));
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
  need(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"diagnostic seed FBO not complete");
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
  gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);need(gl.getError()===gl.NO_ERROR,"diagnostic seed copy GL error");
  return read();
 }
 function draw(p){grid.draw(p,w,h);need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"Actual projected source-grid submission error");return {pixels:read(),calls:1};}
 return {blank,seed,draw,prepare:grid.prepare,readSource:grid.readSource,cost:grid.stats,witness:{renderer,vendor,softwareOnly:true,dither:gl.isEnabled(gl.DITHER),context:gl.getContextAttributes()},dispose(){grid.dispose();gl.deleteFramebuffer(fbo);gl.deleteTexture(texture);gl.getExtension("WEBGL_lose_context")?.loseContext();}};
}
async function loadLiteral(){
 const literalRow=await (await fetch("./literal.json",{cache:"no-store",redirect:"error"})).json();
 need(literalRow.workshopBlob==="8129c5ca7bff6a0fc8750844b2cd2205aa58efff"&&literalRow.radialBlob==="208198b090880126eabc3a7875cc0265cf3a9c33"&&literalRow.body.includes("halo(x,y,3.2,'#68e7df'"),"wrong independent original source callback seal");
 need(await digest(new TextEncoder().encode(literalRow.body))===literalRow.bodySHA256,"literal source body digest changed");
 return {literalRow,literal:new Function("t","a","halo","sin",literalRow.body)};
}
window.bakeRackDiagnostic=async()=>{const {literal}=await loadLiteral();return bakeRackResponseAtlas(literal);};
window.runRackDiagnostic=async()=>{
 const map=json(await verified("./world.json","47f0def69892a18a932815cbc95a3f87143fb358b96663e7fad74ce8a80bb879"));
 const manifest=json(await verified("./manifest.json","07e17f24a3dcfbe1772f59fbb937f0e6079c1adc51731506a24edd0ced50f5b5"));
 await verified("./table-consolidated-2.webp","2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c");
 const plate=new Image();plate.src="./table-consolidated-2.webp";await plate.decode();need(plate.naturalWidth===1793&&plate.naturalHeight===957,"wrong exact backdrop geometry");
 const {literalRow,literal}=await loadLiteral();
 const meta=await (await fetch("./rack-response.json",{cache:"no-store",redirect:"error"})).json();
 const atlasBytes=new Uint8Array(await verified("./rack-response.bin",meta.sha256));
 const [,l,t,r,b]=map.layers.find(x=>x[0]==="table-consolidated-2"),box=[l/1.5-28,t/1.5-53,(r-l)/1.5,(b-t)/1.5];
 need(manifest.support.length===12,"wrong original support inventory");
 const views=[cropView("native-source-grid"),cropView("desktop",{w:1920,h:1080,dpr:1}),cropView("compact",{w:390,h:844,dpr:2})];
 const phases=[{id:"steady",t:1.75,age:100},{id:"click-age-sample",t:2.1,age:.16},{id:"reduced-cold-rest",t:0,age:100},{id:"unseen-click-start",t:.473,age:0},{id:"unseen-click-decay",t:3.213,age:.891},{id:"unseen-ambient",t:7.219,age:100}];
 const samples=[],artifacts={},witnesses=[];
 for(const v of views){
  const {width:w,height:h,projection:p}=v,mask=maskFor(manifest.support,p,w,h),back=backdrop(plate,box,p,w,h),backPixels=px(back.ctx,w,h);
  need(backPixels.every((u,i)=>i%4!==3||u===255),"nonopaque common contextual backdrop");
  const gpu=actualGpu(w,h,meta,atlasBytes);witnesses.push({view:v.id,...gpu.witness});
  try{
   const seed=gpu.seed(backPixels),seedStats=stats(seed,backPixels,mask,w,h);
   need(seedStats.peak===0,"pre-draw exact opaque backdrop seed differs");
   for(const p0 of phases){
    const local=originalLocal(literal,p0.t,p0.age),refRawStraight=px(projectedOriginal(local.canvas,p,w,h).ctx,w,h),refRaw=premul(refRawStraight),refContext=px(projectedOriginal(local.canvas,p,w,h,back.canvas).ctx,w,h);
    const commands=rackLightCommands(p0.t,p0.age);need(commands.length===12,"literal source rack command inventory changed");
    gpu.prepare(commands);const sourceGpu=gpu.readSource(),sourcePremul=premul(px(local.ctx,98,126)),sourceMask=maskFor(manifest.support,[1,1,-715,-541],98,126),sourceStats=stats(sourceGpu,sourcePremul,sourceMask,98,126);
    gpu.blank();const raw=gpu.draw(p);const rawStats=stats(raw.pixels,refRaw,mask,w,h),straightStats=stats(straight(raw.pixels),refRawStraight,mask,w,h);
    const currentSeed=gpu.seed(backPixels);need(stats(currentSeed,backPixels,mask,w,h).peak===0,"actual backdrop reseed mismatch");
    const context=gpu.draw(p),ctxStats=stats(context.pixels,refContext,mask,w,h);
    const refOutside=alphaOutside(refRaw,mask),gpuOutside=alphaOutside(raw.pixels,mask),outsideContextRef=stats(refContext,backPixels,mask,w,h).outsidePeak,outsideContextGpu=stats(context.pixels,backPixels,mask,w,h).outsidePeak;
    const opaque=refContext.every((u,i)=>i%4!==3||u===255)&&context.pixels.every((u,i)=>i%4!==3||u===255);
    const strict=sourceStats.peak<=1&&sourceStats.outsidePeak===0&&rawStats.peak<=1&&ctxStats.peak<=1&&rawStats.outsidePeak===0&&ctxStats.outsidePeak===0&&refOutside===0&&gpuOutside===0&&outsideContextRef===0&&outsideContextGpu===0&&opaque;
    const id=v.id+"-"+p0.id;
    artifacts[id]={width:w,height:h,refRaw:toB64(refRaw),gpuRaw:toB64(raw.pixels),refRawStraight:toB64(refRawStraight),gpuRawStraight:toB64(straight(raw.pixels)),refContext:toB64(refContext),gpuContext:toB64(context.pixels),background:toB64(backPixels),mask:toB64(mask),sourceLocal:toB64(px(local.ctx,98,126)),sourcePremul:toB64(sourcePremul),sourceGpu:toB64(sourceGpu),sourceMask:toB64(sourceMask)};
    samples.push({id,view:v,phase:p0,rawPremulRGBA:rawStats,rawStraightRGBA:straightStats,contextOpaqueRGBA:ctxStats,sourceOutsideAlpha:refOutside,gpuOutsideAlpha:gpuOutside,sourceOutsideBackdrop:outsideContextRef,gpuOutsideBackdrop:outsideContextGpu,opaque,commandCount:commands.length,sourceGridPremulRGBA:sourceStats,actualProjectionCalls:[raw.calls,context.calls],cost:gpu.cost(),strictPass:strict});
   }
   const cost=gpu.cost();need(cost.immutableTextureUploads===3&&cost.sourceDraws===phases.length&&cost.projectionDraws===phases.length*2,"Unexpected per-pose GPU resource counts");
  }finally{gpu.dispose();}
 }
 return {report:{scope:"isolated software WebGL2 correctness only; original literal default HTML 98x126 raster then projected by Canvas2D vs immutable offline compressed source response table + one fixed GPU source-grid render + one premultiplied projection on common exact captured clean table backdrop",comparison:"strict native source premultiplied RGBA, projected raw premultiplied RGBA and opaque contextual RGBA max<=1; outside projected original support exactly zero; straight RGBA report is diagnostic",literalSource:literalRow.workshopBlob,radialSource:literalRow.radialBlob,atlas:{bytes:meta.bytes,sha256:meta.sha256,runCount:meta.runCount,paletteCount:meta.paletteCount,maxRuns:meta.maxRuns,levels:meta.levels,cropVerification:meta.cropVerification,maxObservedAlpha:meta.maxObservedAlpha},viewCount:views.length,phaseCount:phases.length,samples,witnesses,strictPass:samples.every(s=>s.strictPass),fullWorld:false,inputQualified:false,actualCadenceQualified:false,physicalDeviceVerified:false,releaseGatePass:false},artifacts};
};
