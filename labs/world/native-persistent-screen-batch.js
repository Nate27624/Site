// HELD source-only option: one existing monitor texture, three original
// monitor crops plus an exact projected CRT subregion. No runtime selects
// this owner until source integration and independent contextual qualification.
// This replaces the monitor target, never coexists with a second monitor owner.
import {ownsCanonicalCatDreamLease} from "./native-world-runtime.js";
import {CAT_DREAM_RESERVED,checkCatDreamReserve,planCatDreamGeometry,paintCatDreamGap,catDreamSparseTransferRows} from "./native-cat-dream-pending-geometry.js";
import {createMonitorMotion,monitorRegions,monitorBox} from "./monitor-motion.js";
import {MONITOR_TARGET,MONITOR_SIZE} from "./native-monitor-provider.js";
import {planProjectedTarget} from "./native-projected-actor-owner.js";
import {planNativeTargets,validateNativeTargetGroups,NATIVE_TARGET_VERTEX,NATIVE_TARGET_FRAGMENT} from "./gpu-native-target-owner.js";
const W=514,H=191,MONITOR_PIXELS=W*H,MONITOR_BYTES=MONITOR_PIXELS*4;
export const CRT_RESERVED=Object.freeze([133,111,80,73]);
// physical unit <= sqrt(cap/(w*h))*min(w/1344,h/862) <= this bound;
// backing dimension flooring and horizontal padding can only reduce it.
export const CRT_MAX_PROJECTION=Math.sqrt(2100000/(1344*862));
const BOX=Object.freeze([239,386,294,436]),KEY="wii-crt";
const demand=(ok,s)=>{if(!ok)throw Error("HOLD persistent screens: "+s);};
const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));
const provisionalPorts=new WeakMap();
export function takePersistentScreenPendingPort(owner){const port=provisionalPorts.get(owner);provisionalPorts.delete(owner);return port;}
const monitorPlan=planNativeTargets({[MONITOR_TARGET]:{width:W,height:H,stencil:false,raster:true}});
const quad=([x,y,w,h])=>[x,y,x+w,y,x,y+h,x+w,y+h];
const crops=monitorRegions.map(([x,y,w,h])=>[monitorBox[0]+x*monitorBox[2]/W,monitorBox[1]+y*monitorBox[3]/H,w*monitorBox[2]/W,h*monitorBox[3]/H]);
export function planPersistentCRT(projection){
 demand(projection?.length===4&&projection[0]<=CRT_MAX_PROJECTION+1e-12&&projection[1]<=CRT_MAX_PROJECTION+1e-12,"unqualified projection");
 const p=planProjectedTarget(BOX,projection,{maxWorldWidth:55,maxWorldHeight:50,apron:2,maxDim:128,maxTargetPixels:12288});
 const [x,y,w,h]=p.rect,[ax,ay,aw,ah]=CRT_RESERVED;
 demand(w<=aw&&h<=ah&&ax+w<=W&&ay+h<=H,"CRT reserved support exceeded");
 // All current monitor outputs are clamped to their own crop half-texel
 // centers. Keep at least two unused texels between the CRT and their bounds.
 for(const [l,t,q,r] of monitorRegions)demand(ax>=l+q+2||ax+w<=l-2||ay>=t+r+2||ay+h<=t-2,"CRT intersects monitor crop apron");
 return Object.freeze({...p,atlas:Object.freeze([ax,ay,w,h]),upload:Object.freeze([ax,H-ay-h]),bytes:w*h*4});
}
// Source callback is owned by exactly one media provider bound to the same
// player and source clock. No independently advancing state. The caller
// refreshes at the *same* shared t after park before handing out a descriptor.
export function bindPersistentCRTSource(media){
 demand(media?.update&&media?.park&&media?.dispose,"missing owned original media");
 let current=null,descriptor=null,serial=0,closed=false;
 function update(clock){
  demand(!closed&&clock?.visible===true&&Number.isFinite(clock.t)&&clock.t>=0,"invalid shared CRT clock");
  const d=media.update({time:clock.t,visible:true});
  demand(d?.kind==="native-crt-raster"&&same(d.size,[55,50])&&d.painterSlot==="table:mountain-screen"&&typeof d.paint==="function","invalid original CRT descriptor");
  if(d!==descriptor){descriptor=d;current=Object.freeze({kind:"projected-authored-target",key:KEY,state:Object.freeze({serial:++serial})});}
  return current;
 }
 function paint(g,command){
  demand(!closed&&command===current&&descriptor,"stale CRT source");
  g.save();try{g.translate(BOX[0],BOX[1]);descriptor.paint(g);}finally{g.restore();}
 }
 function park(){if(closed)return;current=descriptor=null;media.park();}
 function dispose(){if(closed)return;park();closed=true;media.dispose();}
 return Object.freeze({update,paint,park,dispose,owns:c=>!closed&&c===current,snapshot:()=>({serial,revision:descriptor?.revision??null,closed})});
}
export const CRT_ATLAS_VERTEX=`#version 300 es
precision highp float;uniform vec2 uSize,uOrigin,uExtent;void main(){
 vec2 p=vec2((gl_VertexID==1||gl_VertexID==3||gl_VertexID==4)?1.:0.,(gl_VertexID==2||gl_VertexID==4||gl_VertexID==5)?1.:0.);
 vec2 q=uOrigin+uExtent*p;gl_Position=vec4(q.x/uSize.x*2.-1.,1.-q.y/uSize.y*2.,0.,1.);
}`;
export const CRT_ATLAS_FRAGMENT=`#version 300 es
precision highp float;precision highp int;uniform sampler2D uTexture;
uniform ivec2 uStart,uAtlas;uniform int uHeight;out vec4 frag;
void main(){
 ivec2 local=ivec2(int(floor(gl_FragCoord.x)),uHeight-1-int(floor(gl_FragCoord.y)))-uStart;
 frag=texelFetch(uTexture,ivec2(uAtlas.x+local.x,190-uAtlas.y-local.y),0);
}`;
export function crtAtlasTexel(plan,physicalX,physicalTopY){
 const [x,y,w,h]=plan.rect,[ax,ay]=plan.atlas;
 demand(Number.isInteger(physicalX)&&Number.isInteger(physicalTopY)&&physicalX>=x&&physicalX<x+w&&physicalTopY>=y&&physicalTopY<y+h,"CRT sample outside support");
 return [ax+physicalX-x,H-1-ay-(physicalTopY-y)];
}
export function createPersistentScreenBatch(gl,image,crtSource,{hidden=()=>false,makeCanvas=(w,h)=>new OffscreenCanvas(w,h),makeProgram,now=()=>performance.now(),provisionalSourceOnly=false,catDiagnosticSourceOnly=false,catWriterSourceOnly=false}={}){
 demand(image?.width===771&&image?.height===287&&crtSource?.owns&&typeof makeProgram==="function"&&typeof gl.getError==="function"&&typeof gl.isContextLost==="function","invalid bitmap, source or GL ownership");
 demand(gl.getParameter(gl.MAX_TEXTURE_SIZE)>=W,"texture limit");
 demand((!catDiagnosticSourceOnly||provisionalSourceOnly)&&(!catWriterSourceOnly||catDiagnosticSourceOnly),"cat source diagnostic requires pending owner");if(catDiagnosticSourceOnly)checkCatDreamReserve(CRT_RESERVED,CRT_MAX_PROJECTION);
 let catReducedSurface=null,catSignature=null,catDiagnosticFrames=0,catDiagnosticPaints=0,catFullGapIntents=0,catPartialIntents=0,catPartialBytes=0,catAcceptedUploads=0,catAcceptedBytes=0,catAcceptedSamples=0,catMaxPixels=0,catLast=null,provisional=null,texture=null,monitorSurface=null,crtSurface=null,monitorState=null,crtState=null,closed=false,pending=null,written=false;
 let monitorProgram=null,crtProgram=null,vao=null,mu=null,cu=null;
 let allocations=0,releases=0,monitorPaints=0,crtPaints=0,monitorUploads=0,crtUploads=0,monitorBytes=0,crtBytes=0,attempts=0,commits=0,guards=0,lostChecks=0,failures=0,lastFailure=null,checks=[];
 const stat=()=>{const a=checks.slice().sort((x,y)=>x-y),at=p=>a[Math.max(0,Math.ceil(a.length*p)-1)]??0;return {samples:a.length,p50:at(.5),p95:at(.95),p99:at(.99),max:a.at(-1)??0};};
 const source=createMonitorMotion(image,{makeCanvas(w,h){demand(!monitorSurface&&w===W&&h===H&&!hidden(),"monitor source cap");const c=makeCanvas(w,h);if(c?.width!==w||c.height!==h){if(c)c.width=c.height=1;throw Error("monitor source dimensions");}return monitorSurface=c;}});
 function releaseCatReduced(){if(catReducedSurface){catReducedSurface.width=catReducedSurface.height=1;catReducedSurface=null;}}
 function clearSurfaces(){releaseCatReduced();if(monitorSurface){source.release();monitorSurface=null;}if(crtSurface){crtSurface.width=crtSurface.height=1;crtSurface=null;}}
 function releaseTexture(){if(texture){gl.deleteTexture(texture);texture=null;releases++;}}
 function park(){provisional=null;catSignature=null;catLast=null;releaseTexture();clearSurfaces();monitorState=crtState=pending=null;written=false;}
 function dispose(){if(closed)return;park();if(vao)gl.deleteVertexArray(vao);if(monitorProgram)gl.deleteProgram(monitorProgram);if(crtProgram)gl.deleteProgram(crtProgram);vao=monitorProgram=crtProgram=null;closed=true;}
 // Used only by source-diagnostic terminal backend cleanup. Every CPU
 // scratch and authority is retired even when a driver deletion throws.
 function retireFault(){
  if(closed)return;closed=true;pending=provisional=monitorState=crtState=null;written=false;
  let fault=null;const attempt=fn=>{try{fn();}catch(e){fault??=e;}};
  const tex=texture,ms=monitorSurface,cs=crtSurface,ds=catReducedSurface,v=vao,mp=monitorProgram,cp=crtProgram;texture=monitorSurface=crtSurface=catReducedSurface=vao=monitorProgram=crtProgram=null;catSignature=catLast=null;
  if(tex){releases++;attempt(()=>gl.deleteTexture(tex));}
  if(ms){attempt(()=>source.release());attempt(()=>{ms.width=ms.height=1;});}
  if(cs)attempt(()=>{cs.width=cs.height=1;});if(ds)attempt(()=>{ds.width=ds.height=1;});
  if(v)attempt(()=>gl.deleteVertexArray(v));if(mp)attempt(()=>gl.deleteProgram(mp));if(cp)attempt(()=>gl.deleteProgram(cp));
  if(fault)throw fault;
 }
 function guard(phase,readError=true){
  const began=now();try{lostChecks++;demand(!gl.isContextLost(),"GL context lost "+phase);
   if(readError){guards++;const code=gl.getError();demand(code===gl.NO_ERROR,"GL error 0x"+code.toString(16)+" "+phase);lostChecks++;demand(!gl.isContextLost(),"GL context lost "+phase);}
  }finally{if(checks.length===512)checks.shift();checks.push(now()-began);}
 }
 function uniforms(p,keys){const u=Object.fromEntries(keys.map(k=>[k,gl.getUniformLocation(p,k)]));demand(Object.values(u).every(x=>x!==null),"screen sampler ABI");return u;}
 try{
  monitorProgram=makeProgram(gl,NATIVE_TARGET_VERTEX,NATIVE_TARGET_FRAGMENT);crtProgram=makeProgram(gl,CRT_ATLAS_VERTEX,CRT_ATLAS_FRAGMENT);vao=gl.createVertexArray();demand(monitorProgram&&crtProgram&&vao,"screen sampler allocation");
  mu=uniforms(monitorProgram,["uSize","uOrigin","uDx","uDy","uParentOrigin","uParentDx","uParentDy","uTarget","uSource","uTargetSize","uAlpha","uParentClip"]);
  cu=uniforms(crtProgram,["uSize","uOrigin","uExtent","uStart","uAtlas","uHeight","uTexture"]);
  gl.useProgram(monitorProgram);gl.uniform1i(mu.uTarget,0);gl.useProgram(crtProgram);gl.uniform1i(cu.uTexture,0);
 }catch(e){dispose();throw e;}
 function allocate(){
  texture=gl.createTexture();demand(texture,"GL screen allocation");
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
  for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
  allocations++;
 }
 function exactMonitor(groups){
  demand(Array.isArray(groups)&&(groups.length===0||groups.length===3),"monitor crop count");
  if(!groups.length)return null;
  const {seen}=validateNativeTargetGroups(groups,monitorPlan,monitorState?new Map([[MONITOR_TARGET,monitorState]]):new Map());
  demand(seen.size===1&&groups.every((g,i)=>same(g.source,monitorRegions[i])&&same(g.quad,quad(crops[i]))&&g.alpha===1&&g.parentLocal===null),"monitor crop mapping");
  return groups[0];
 }
 // Staged transaction port. Planning touches no pixels or committed metadata.
 function planFrame(groups,crt,projection){
  demand(!closed&&!hidden()&&!pending,"invalid pending screen transaction");
  const mon=exactMonitor(groups);demand(crt==null||crtSource.owns(crt),"stale CRT revision");
  let plan=null,crtKey=null;if(crt){plan=planPersistentCRT(projection);crtKey=Object.freeze([crt.state.serial,...projection,...plan.rect]);}
  const monitorDirty=!!mon&&(!texture||!monitorState||monitorState.revision!==mon.revision);
  const crtDirty=!!crt&&(!texture||!crtState||!same(crtState.key,crtKey)||!crtSurface);
  const crtWrite=!!crt&&(crtDirty||monitorDirty);
  const token=Object.freeze({mon,crt,plan,crtKey,monitorDirty,crtDirty,crtWrite,dirty:monitorDirty||crtWrite,bytes:(monitorDirty?MONITOR_BYTES:0)+(crtWrite?plan.bytes:0)});
  pending=token;written=false;return token;
 }
 function paintDiagnosticCat(token){
  const c=provisional?.cat;if(!c||!c.paint||c.painted)return;
  demand(ownsCanonicalCatDreamLease(c.lease,provisional.geometry),"Stale actual cat diagnostic lease");
  if(token.mon){demand(monitorSurface&&!catReducedSurface,"Exact occupied monitor scratch");paintCatDreamGap(monitorSurface,CAT_DREAM_RESERVED,c.lease.descriptor.state,c.plan);}
  else{
   demand(!monitorSurface,"Reduced cat cannot coexist with monitor scratch");
   if(!catReducedSurface)catReducedSurface=makeCanvas(70,80);
   demand(catReducedSurface?.width===70&&catReducedSurface.height===80,"Exact reduced scratch replacement");
   paintCatDreamGap(catReducedSurface,Object.freeze([0,0,70,80]),c.lease.descriptor.state,c.plan);
  }
  c.painted=true;
 }
 // Source-only sparse writer. Exact TexImageSource rectangle with flip-Y
 // bottom skip (Chromium GetSourceRect); no get/putImageData or new texture.
 // Real browser byte parity remains HOLD. Restore all affected unpack/PBO/
 // texture/active state once for the entire finite row batch.
 function writeDiagnosticCatRows(token,beforeTransfer){
  const c=provisional?.cat;if(!catWriterSourceOnly||!c?.partial.length)return;
  demand(c.painted&&ownsCanonicalCatDreamLease(c.lease,provisional.geometry),"Unpainted/stale cat sparse write");
  const im=token.mon?monitorSurface:catReducedSurface,rows=catDreamSparseTransferRows(c.plan,!!token.mon);
  demand(im&&rows.length===c.partial.length&&c.plan.pixels<=1140,"Exact finite cat source rows");
  beforeTransfer();const active=gl.getParameter(gl.ACTIVE_TEXTURE),pbo=gl.getParameter(gl.PIXEL_UNPACK_BUFFER_BINDING);
  const params=[gl.UNPACK_ALIGNMENT,gl.UNPACK_ROW_LENGTH,gl.UNPACK_IMAGE_HEIGHT,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS,gl.UNPACK_SKIP_IMAGES,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_FLIP_Y_WEBGL],prior=params.map(p=>gl.getParameter(p));
  let priorTexture=null,unitSelected=false;
  try{
   gl.activeTexture(gl.TEXTURE0);unitSelected=true;priorTexture=gl.getParameter(gl.TEXTURE_BINDING_2D);
   gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,null);gl.bindTexture(gl.TEXTURE_2D,texture);
   gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0);gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT,0);gl.pixelStorei(gl.UNPACK_SKIP_IMAGES,0);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
   for(const row of rows){gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,row.skip[0]);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,row.skip[1]);attempts++;gl.texSubImage2D(gl.TEXTURE_2D,0,...row.upload,row.w,row.h,gl.RGBA,gl.UNSIGNED_BYTE,im);c.writtenRows++;c.writtenBytes+=row.w*row.h*4;}
  }finally{
   let fault=null;const restore=fn=>{try{fn();}catch(e){fault??=e;}};
   for(let i=0;i<params.length;i++)restore(()=>gl.pixelStorei(params[i],prior[i]));
   restore(()=>gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,pbo));if(unitSelected)restore(()=>gl.bindTexture(gl.TEXTURE_2D,priorTexture));restore(()=>gl.activeTexture(active));if(fault)throw fault;
  }
 }
 function writePlan(token,beforeTransfer=()=>{}){
  demand(!closed&&!hidden()&&token===pending&&!written,"foreign pending screen write");
  const {mon,crt,plan,monitorDirty,crtDirty,crtWrite,dirty}=token;let stage="source paint";
  try{
   if(!mon&&!crt){releaseTexture();clearSurfaces();written=true;return;}
   if(provisional?.cat){if(mon)releaseCatReduced();else if(monitorSurface){source.release();monitorSurface=null;}if(!provisional.cat.plan.rows.length)releaseCatReduced();}
   if(dirty){
    stage="GL allocation";if(!texture)allocate();
    stage="source paint";
    if(monitorDirty){source.activate(mon.rasterPose.activation);source.update(mon.rasterPose.t,false);demand(monitorSurface?.width===W&&monitorSurface.height===H,"monitor source invalid");}
    // Full monitor paint overwrites the reserved gap: source-only fakeGL
    // fixture proves the original dream repaint precedes existing full
    // upload. Sparse writer/sample source-only path below; real browser parity HOLD.
    if(provisional?.cat)paintDiagnosticCat(token);
    if(crtDirty){
     const [,,w,h]=plan.rect;if(!crtSurface)crtSurface=makeCanvas(w,h);else if(crtSurface.width!==w||crtSurface.height!==h){crtSurface.width=w;crtSurface.height=h;}
     demand(crtSurface?.width===w&&crtSurface.height===h,"CRT source dimensions");
     const g=crtSurface.getContext("2d",{alpha:true,colorSpace:"srgb"});demand(g&&typeof g.reset==="function","CRT source context");
     g.reset();g.setTransform(plan.local[0],0,0,plan.local[1],plan.local[2],plan.local[3]);crtSource.paint(g,crt);
    }
    demand(!hidden(),"hidden before transfer");stage="GL upload";if(monitorDirty||crtWrite){beforeTransfer();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
    try{
     gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
     if(monitorDirty){attempts++;gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,monitorSurface);}
     // Full monitor upload replaces every pixel; restore even a frozen CRT.
     if(crtWrite){attempts++;gl.texSubImage2D(gl.TEXTURE_2D,0,...plan.upload,gl.RGBA,gl.UNSIGNED_BYTE,crtSurface);}
    }finally{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);}}
    writeDiagnosticCatRows(token,beforeTransfer);
   }
   if(provisional?.cat&&!dirty)paintDiagnosticCat(token);
   if(!mon&&monitorSurface){source.release();monitorSurface=null;}if(!crt&&crtSurface){crtSurface.width=crtSurface.height=1;crtSurface=null;}
   written=true;
  }catch(error){throw Error("HOLD persistent screens "+stage+": "+String(error?.message??error),{cause:error});}
 }
 function readyPlan(token){return !closed&&!hidden()&&token===pending&&written;}
 function commitPlan(token){
  demand(!closed&&token===pending&&written,"unverified pending screen commit");
  const {mon,crt,plan,crtKey,monitorDirty,crtDirty,crtWrite,dirty}=token;
  // Only pure metadata/counter publication after the shared guard.
  if(monitorDirty){monitorPaints++;monitorUploads++;monitorBytes+=MONITOR_BYTES;}
  if(crtDirty)crtPaints++;
  if(crtWrite){crtUploads++;crtBytes+=plan.bytes;}
  monitorState=mon;crtState=crt?{key:crtKey,command:crt,plan}:null;if(dirty)commits++;pending=null;written=false;
 }
 function abortPlan(error){failures++;lastFailure=String(error?.message??error);park();}
 function prepare(groups,crt,projection){
  demand(!closed,"disposed owner");if(hidden()){park();return false;}
  let stage="source validation";
  try{
   const token=planFrame(groups,crt,projection);
   if(token.dirty){stage="GL preflight";guard("before dirty batch");}
   stage="source/GL write";writePlan(token,()=>guard("before transfers",false));
   if(token.dirty){stage="GL upload";guard("after dirty batch");}demand(readyPlan(token),"hidden before commit");
   commitPlan(token);return true;
  }catch(error){const fault=Error("HOLD persistent screens "+stage+": "+String(error?.message??error),{cause:error});abortPlan(fault);throw fault;}
 }
 function bind(program,staging=false){demand(!closed&&!hidden()&&(staging||!pending)&&texture,"screen target unavailable");gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);}
 function sampleMonitor(g,projection,width,height){
  demand(monitorState&&g.revision===monitorState.revision&&g.rasterPose===monitorState.rasterPose&&g.commands===monitorState.commands&&monitorRegions.some((r,i)=>same(r,g.source)&&same(g.quad,quad(crops[i]))),"uncommitted monitor crop");
  drawMonitor(g,projection,width,height);
 }
 function drawMonitor(g,projection,width,height,staging=false){
  bind(monitorProgram,staging);const [sx,sy,ox,oy]=projection,q=g.quad;
  gl.uniform2f(mu.uSize,width,height);gl.uniform2f(mu.uOrigin,q[0]*sx+ox,q[1]*sy+oy);gl.uniform2f(mu.uDx,(q[2]-q[0])*sx,(q[3]-q[1])*sy);gl.uniform2f(mu.uDy,(q[4]-q[0])*sx,(q[5]-q[1])*sy);
  gl.uniform4fv(mu.uSource,g.source);gl.uniform2f(mu.uTargetSize,W,H);gl.uniform1f(mu.uAlpha,1);gl.uniform1i(mu.uParentClip,0);gl.drawArrays(gl.TRIANGLES,0,6);
 }
 function sampleCRT(c,width,height){
  demand(crtState&&c===crtState.command&&crtSource.owns(c),"uncommitted CRT crop");
  drawCRT(crtState.plan,width,height);
 }
 function drawCRT(plan,width,height,staging=false){
  bind(crtProgram,staging);const [x,y,w,h]=plan.rect,[ax,ay]=plan.atlas;
  gl.uniform2f(cu.uSize,width,height);gl.uniform2f(cu.uOrigin,x,y);gl.uniform2f(cu.uExtent,w,h);gl.uniform2i(cu.uStart,x,y);gl.uniform2i(cu.uAtlas,ax,ay);gl.uniform1i(cu.uHeight,height);gl.drawArrays(gl.TRIANGLES,0,6);
 }
 // Private owner-issued port; no pending texture or plan escapes the
 // synchronous coordinator. Binding entire compiled runtime frame is held.
 function planPending(groups,crt,geometry,catLease=null){
  demand(!provisional&&!pending&&geometry&&Object.isFrozen(geometry)&&Object.isFrozen(geometry.projection)&&Number.isSafeInteger(geometry.width)&&Number.isSafeInteger(geometry.height)&&geometry.width>0&&geometry.height>0,"invalid measured geometry");
  demand(Object.isFrozen(groups)&&groups.every(g=>Object.isFrozen(g)&&Object.isFrozen(g.rasterPose)&&Object.isFrozen(g.commands)),"mutable monitor crop cohort");
  let token=planFrame(groups,crt,geometry.projection);
  if(groups.length)demand(groups.every(g=>g.revision===token.mon.revision&&g.rasterPose===token.mon.rasterPose&&g.commands===token.mon.commands),"mixed monitor source identity");
  demand(catDiagnosticSourceOnly===!!catLease&&(!catLease||catLease.writerSourceOnly===catWriterSourceOnly&&ownsCanonicalCatDreamLease(catLease,geometry)&&!!token.mon===!catLease.descriptor.state.still),"Missing/stale actual cat diagnostic lease");
  let cat=null;
  if(catLease){
   const plan=planCatDreamGeometry(catLease.descriptor.state,geometry.projection),changed=!same(catSignature,plan.signature);
   cat={lease:catLease,plan,paint:plan.rows.length>0&&(changed||token.monitorDirty),painted:false,partial:!token.monitorDirty&&changed?plan.rows:Object.freeze([]),writtenRows:0,writtenBytes:0,sampled:false,sampleRows:0};
   if(catWriterSourceOnly&&cat.partial.length){token=Object.freeze({...token,dirty:true,bytes:token.bytes+plan.bytes});pending=token;}
  }
  provisional={token,groups,geometry,seen:new Set(),crtSampled:false,cat};
  return token;
 }
 function catBudget(token){
  demand(provisional?.token===token&&pending===token&&!written,"Foreign cat diagnostic budget");
  const c=provisional.cat;return c?Object.freeze({pixels:c.plan.pixels,bytes:c.plan.bytes}):null;
 }
 function currentPending(token){return provisional?.token===token&&token===pending&&written&&!closed&&!hidden()&&(!token.crt||crtSource.owns(token.crt));}
 function sampleMonitorPending(token,c){
  demand(currentPending(token)&&provisional.groups.includes(c)&&!provisional.seen.has(c),"foreign/stale/duplicate pending monitor crop");
  const {projection,width,height}=provisional.geometry;drawMonitor(c,projection,width,height,true);provisional.seen.add(c);
 }
 function sampleCRTPending(token,c){
  demand(currentPending(token)&&c===token.crt&&!provisional.crtSampled,"foreign/stale/duplicate pending CRT");
  const {width,height}=provisional.geometry;drawCRT(token.plan,width,height,true);provisional.crtSampled=true;
 }
 function sampleCatPending(token,descriptor){
  const c=provisional?.cat;
  demand(catWriterSourceOnly&&currentPending(token)&&c&&descriptor===c.lease.descriptor&&!c.sampled&&ownsCanonicalCatDreamLease(c.lease,provisional.geometry)&&c.writtenRows===c.partial.length&&c.writtenBytes===(c.partial.length?c.plan.bytes:0),"Foreign/stale/duplicate or unwritten cat support");
  const {width,height}=provisional.geometry;
  // Only current disjoint integer support. Old texture bytes outside these
  // rows are never fetched. Reuse the exact existing CRT texelFetch program.
  for(const row of c.plan.rows){drawCRT(row,width,height,true);c.sampleRows++;}
  c.sampled=true;return c.sampleRows;
 }
 function preparePendingCommit(token){
  demand(currentPending(token)&&provisional.seen.size===provisional.groups.length&&provisional.crtSampled===!!token.crt,"incomplete pending screen draw");
  const {mon,crt,plan,crtKey,monitorDirty,crtDirty,crtWrite,dirty}=token;
  const nextCRT=crt?{key:crtKey,command:crt,plan}:null;
  const state=provisional,c=state.cat;
  demand(!c||ownsCanonicalCatDreamLease(c.lease,state.geometry)&&(!c.paint||c.painted)&&(!catWriterSourceOnly||c.sampled&&c.sampleRows===c.plan.rows.length&&c.writtenRows===c.partial.length&&c.writtenBytes===(c.partial.length?c.plan.bytes:0)),"Stale/incomplete original cat source paint/write/sample");
  const catNext=c?Object.freeze({revision:c.lease.revision,backendGeneration:c.lease.backendGeneration,ordinal:c.lease.ordinal,projection:c.plan.projection,state:c.lease.descriptor.state,pixels:c.plan.pixels,rows:c.plan.rows.length,partialRows:c.partial.length,partialBytes:c.partial.length?c.plan.bytes:0,fullMonitorGapIntent:!!(token.monitorDirty&&c.paint),painted:c.painted,sourceWriterOnly:catWriterSourceOnly,actualCatPartialUploads:c.writtenRows,actualCatSamples:c.sampleRows,sourceWriterBytes:c.writtenBytes,legacyPixelParity:false,...(c.lease.legacyOrder?{legacyOrder:c.lease.legacyOrder}:{})}):null;
  const catNextMax=c?Math.max(catMaxPixels,c.plan.pixels):catMaxPixels;
  return Object.freeze({valid:()=>!closed&&pending===token&&written&&provisional===state,
   commit(){if(monitorDirty){monitorPaints++;monitorUploads++;monitorBytes+=MONITOR_BYTES;}if(crtDirty)crtPaints++;if(crtWrite){crtUploads++;crtBytes+=plan.bytes;}monitorState=mon;crtState=nextCRT;if(dirty)commits++;if(c){catDiagnosticFrames++;if(c.painted)catDiagnosticPaints++;if(catNext.fullMonitorGapIntent)catFullGapIntents++;if(c.partial.length){catPartialIntents++;catPartialBytes+=catNext.partialBytes;}catAcceptedUploads+=c.writtenRows;catAcceptedBytes+=c.writtenBytes;catAcceptedSamples+=c.sampleRows;catSignature=c.plan.signature;catLast=catNext;catMaxPixels=catNextMax;}pending=null;written=false;provisional=null;}});
 }
 const owner=Object.freeze({prepare,planFrame,writePlan,readyPlan,commitPlan,abortPlan,guardBatch:guard,sampleMonitor,sampleCRT,park,dispose,retireFault,snapshot:()=>({textureCount:texture?1:0,allocatedPixels:texture?MONITOR_PIXELS:0,monitorSourcePixels:monitorSurface?MONITOR_PIXELS:0,crtSourcePixels:crtSurface?crtSurface.width*crtSurface.height:0,monitorRevision:pending?null:monitorState?.revision??null,crtSerial:pending?null:crtState?.command.state.serial??null,allocations,releases,monitorPaints,crtPaints,monitorUploads,crtUploads,monitorBytes,crtBytes,attempts,commits,guards,lostChecks,failures,lastFailure,cpuGuardCheckMs:stat(),...(catDiagnosticSourceOnly?{catSourceDiagnostic:{frames:catDiagnosticFrames,paints:catDiagnosticPaints,fullGapIntents:catFullGapIntents,partialIntents:catPartialIntents,plannedPartialBytes:catPartialBytes,maxSparsePixels:catMaxPixels,reducedScratchPixels:catReducedSurface?5600:0,last:catLast,actualPartialUploads:catAcceptedUploads,actualSamples:catAcceptedSamples,sourceWriterBytes:catAcceptedBytes,sourceWriterOnly:catWriterSourceOnly,qualified:false}}:{}),qualified:false})});
 if(provisionalSourceOnly)provisionalPorts.set(owner,Object.freeze({planPending,catBudget,sampleMonitorPending,sampleCRTPending,sampleCatPending,preparePendingCommit}));
 return owner;
}
