// Explicit staged held typed gesture owner: two physical lanes, no callback
// catalog. Only the shared player owner's sealed finite source port may plan or
// paint. Caller supplies the single shared screen/gesture GL transaction guard.
import {PROJECTED_TARGET_LIMITS,PROJECTED_ACTOR_SHADERS,prepareProjectedCanvas} from "./native-projected-actor-owner.js";
import {isOwnedTypedGesturePort} from "./native-typed-lounge-gesture.js";
const F=Object.freeze,lim=PROJECTED_TARGET_LIMITS;
const need=(v,m)=>{if(!v)throw Error("HOLD typed gesture GPU: "+m);};
const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
export function createTypedGestureGpuOwner(gl,provider,{hidden=()=>false,makeCanvas=()=>new OffscreenCanvas(1,1),makeProgram,now=()=>performance.now(),warmReturnTrace=null}={}){
 need(isOwnedTypedGesturePort(provider)&&typeof makeProgram==="function","missing branded sealed source port");
 const deviceMax=gl.getParameter(gl.MAX_TEXTURE_SIZE);need(Number.isSafeInteger(deviceMax)&&deviceMax>0,"device texture limit");
 const targets=new Map();let pending=null,staged=null,closed=false,program=null,vao=null,u=null;
 let residentPixels=0,allocations=0,releases=0,frames=0,paints=0,uploads=0,uploadedPixels=0,reuses=0,draws=0,attempts=0,failures=0,lastFailure=null,history=[],paintMs=0,uploadCallMs=0,lastPaintMs=0,lastUploadMs=0,lastWriteMs=0,lastDirtyPixels=0,maxWriteMs=0;
 // Wall time is an observed performance target, not a validity predicate.
 // A slow but valid bounded Canvas paint/upload must not destroy the world.
 // Structural/resource/source/GL guards and genuine callback exceptions
 // remain fatal and retain the existing atomic transaction behavior.
 let performanceOverrunFrames=0,lastPerformanceOverruns=[],maxFramePaintMs=0,maxFrameUploadMs=0,maxFrameCpuMs=0,maxRollingPaintMs=0;
 const performanceOverruns={paintFrame:0,paintRolling60:0,uploadFrame:0,totalCpu:0,prepareFrame:0};
 const performanceLimits=F({paintFrameMs:lim.maxPaintMsPerFrame,rolling60PaintMs:lim.maxPaintMsTotal60,uploadFrameMs:lim.maxUploadCallMsPerFrame,totalCpuMs:lim.maxTotalCpuMsPerFrame,prepareFrameMs:lim.maxPrepareMsPerFrame});
 function remove(v){if(v.tex)gl.deleteTexture(v.tex);if(v.canvas)v.canvas.width=v.canvas.height=1;residentPixels-=v.pixels;releases++;}
 function park(){for(const v of targets.values())remove(v);targets.clear();pending=staged=null;history=[];}
 function dispose(){if(closed)return;park();if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);vao=program=null;closed=true;}
 try{program=makeProgram(gl,PROJECTED_ACTOR_SHADERS.vertex,PROJECTED_ACTOR_SHADERS.fragment);vao=gl.createVertexArray();need(program&&vao,"sampler allocation");u=Object.fromEntries(["uSize","uOrigin","uExtent","uStart","uHeight","uTexture"].map(k=>[k,gl.getUniformLocation(program,k)]));need(Object.values(u).every(x=>x!==null),"sampler ABI");gl.useProgram(program);gl.uniform1i(u.uTexture,0);}
 catch(e){dispose();throw e;}
 function planFrame(commands,projection){
  need(!closed&&!hidden()&&!pending,"invalid pending gesture transaction");
  const all=provider.plan(commands,projection),entries=[];
  let dirtyPixels=0;
  for(const e of all.entries){
   const c=e.descriptor,s=e.source,p=e.plan,current=targets.get(s.lane);
   need(provider.owns(c)&&s.lane===c.lane&&[0,1].includes(s.lane)&&p.rect[2]<=deviceMax&&p.rect[3]<=deviceMax,"source lane/device mismatch");
   const sig=F([...s.signature,...projection,...p.rect]),changed=!current||!same(current.signature,sig);
   if(changed)dirtyPixels+=p.pixels;
   entries.push(F({c,s,p,sig,changed}));
  }
  need(entries.length<=lim.maxTargets&&all.combinedPixels<=lim.maxResidentPixels&&all.combinedBytes<=lim.maxUploadBytesPerFrame&&dirtyPixels<=lim.maxDirtyPixelsPerFrame&&dirtyPixels*4<=lim.maxUploadBytesPerFrame,"gesture resource cap");
  const token=F({entries:F(entries),pixels:all.pixels,combinedPixels:all.combinedPixels,combinedBytes:all.combinedBytes,dirtyPixels,dirty:dirtyPixels>0});
  pending=token;staged=null;return token;
 }
 function allocate(p){
  const c=makeCanvas(),g=c.getContext("2d",{alpha:true,colorSpace:"srgb"});if(!g||typeof g.reset!=="function"){c.width=c.height=1;throw Error("HOLD typed gesture GPU: exact offscreen context");}
  let tex=null;try{tex=gl.createTexture();need(tex,"texture allocation");gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
   for(const q of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,q,gl.NEAREST);
   for(const q of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,q,gl.CLAMP_TO_EDGE);
   gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,p.rect[2],p.rect[3]);residentPixels+=p.pixels;allocations++;
   return {tex,canvas:c,g,pixels:p.pixels,size:p.rect.slice(2),signature:null,current:null,plan:null};
  }catch(e){if(tex)gl.deleteTexture(tex);c.width=c.height=1;throw e;}
 }
 function writePlan(token,beforeTransfer=()=>{}){
  need(!closed&&!hidden()&&token===pending&&!staged,"foreign pending gesture write");
  const began=now(),next=new Map(token.entries.map(e=>[e.s.lane,e]));let pc=0,uc=0,pp=0,paintTime=0,uploadTime=0,reuse=0;
  // Free absent and differently sized lanes first. Thus even a projection or
  // semantic switch cannot temporarily overrun the two-lane pixel budget.
  for(const [lane,v] of targets){const n=next.get(lane);if(!n||!same(v.size,n.p.rect.slice(2))){remove(v);targets.delete(lane);}}
  for(const e of token.entries){
   need(!hidden()&&provider.owns(e.c),"hidden/stale gesture during staged write");
   let v=targets.get(e.s.lane);
   if(!e.changed){need(v,"unchanged gesture missing");reuse++;continue;}
   if(!v){warmReturnTrace?.detailMark("gesture-alloc-start",e.s.lane);v=allocate(e.p);targets.set(e.s.lane,v);warmReturnTrace?.detailMark("gesture-alloc-end",e.s.lane);}
   need(residentPixels<=token.pixels&&targets.size<=lim.maxTargets,"physical gesture lane cap");
   warmReturnTrace?.detailMark("gesture-paint-start",e.s.lane);const start=now();prepareProjectedCanvas(v.canvas,v.g,e.p,(g,c)=>provider.paintAdmitted(g,c),e.c);const cost=now()-start;warmReturnTrace?.detailMark("gesture-paint-end",e.s.lane);
   need(Number.isFinite(cost)&&cost>=0,"invalid paint clock");paintTime+=cost;pc++;
   
   need(!hidden(),"hidden before transfer");beforeTransfer();
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,v.tex);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
   warmReturnTrace?.detailMark("gesture-upload-start",e.s.lane);const us=now();attempts++;gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,v.canvas);const ut=now()-us;warmReturnTrace?.detailMark("gesture-upload-end",e.s.lane);
   need(Number.isFinite(ut)&&ut>=0,"invalid upload clock");uploadTime+=ut;uc++;pp+=e.p.pixels;
   
  }
  const elapsed=now()-began;need(Number.isFinite(elapsed)&&elapsed>=0,"invalid total gesture write clock");
  const rollingPaintTime=history.reduce((a,b)=>a+b,0)+paintTime,cpuTime=paintTime+uploadTime;
  need([paintTime,uploadTime,rollingPaintTime,cpuTime].every(v=>Number.isFinite(v)&&v>=0),"invalid aggregate gesture clock");
  const overruns=F(Object.entries({paintFrame:paintTime>lim.maxPaintMsPerFrame,paintRolling60:rollingPaintTime>lim.maxPaintMsTotal60,uploadFrame:uploadTime>lim.maxUploadCallMsPerFrame,totalCpu:cpuTime>lim.maxTotalCpuMsPerFrame,prepareFrame:elapsed>lim.maxPrepareMsPerFrame}).filter(([,v])=>v).map(([k])=>k));
  staged=F({pc,uc,pp,paintTime,uploadTime,reuse,elapsed,rollingPaintTime,cpuTime,overruns});
 }
 function readyPlan(token){return !closed&&!hidden()&&token===pending&&!!staged&&token.entries.every(e=>targets.has(e.s.lane)&&provider.owns(e.c));}
 function commitPlan(token){
  need(!closed&&token===pending&&staged,"unverified pending gesture commit");
  // The shared coordinator checks ready for both owners before committing;
  // no GL, source callback, hidden check or other fallible work here.
  for(const e of token.entries){const v=targets.get(e.s.lane);v.signature=e.sig;v.plan=e.p;v.current=e.c;}
  const s=staged;paints+=s.pc;uploads+=s.uc;uploadedPixels+=s.pp;reuses+=s.reuse;paintMs+=s.paintTime;uploadCallMs+=s.uploadTime;
  lastPaintMs=s.paintTime;lastUploadMs=s.uploadTime;lastWriteMs=s.elapsed;maxWriteMs=Math.max(maxWriteMs,s.elapsed);lastDirtyPixels=token.dirtyPixels;
  maxFramePaintMs=Math.max(maxFramePaintMs,s.paintTime);maxFrameUploadMs=Math.max(maxFrameUploadMs,s.uploadTime);maxFrameCpuMs=Math.max(maxFrameCpuMs,s.cpuTime);maxRollingPaintMs=Math.max(maxRollingPaintMs,s.rollingPaintTime);
  lastPerformanceOverruns=s.overruns;if(s.overruns.length){performanceOverrunFrames++;for(const k of s.overruns)performanceOverruns[k]++;}
  frames++;history.push(s.paintTime);if(history.length>=60)history.shift();pending=staged=null;
 }
 function abortPlan(error){failures++;lastFailure=String(error?.message??error);park();}
 function sample(c,width,height){
  const v=targets.get(c.lane);need(!closed&&!hidden()&&!pending&&provider.owns(c)&&v?.current===c&&v.plan&&width>0&&height>0,"uncommitted typed gesture sample");
  const [x,y,w,h]=v.plan.rect;gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,v.tex);
  gl.uniform2f(u.uSize,width,height);gl.uniform2f(u.uOrigin,x,y);gl.uniform2f(u.uExtent,w,h);gl.uniform2i(u.uStart,x,y);gl.uniform1i(u.uHeight,height);gl.drawArrays(gl.TRIANGLES,0,6);draws++;
 }
 return F({planFrame,writePlan,readyPlan,commitPlan,abortPlan,sample,park,dispose,snapshot:()=>({frames,paints,uploads,uploadedPixels,uploadedBytes:uploadedPixels*4,reuses,draws,attempts,failures,lastFailure,residentPixels,targetCount:targets.size,committedLanes:pending?0:[...targets.values()].filter(v=>v.current).length,allocations,releases,paintMs,uploadCallMs,lastPaintMs,lastUploadMs,lastWriteMs,maxWriteMs,lastDirtyPixels,lastUploadBytes:lastDirtyPixels*4,performanceBudget:{observationalOnly:true,limits:performanceLimits,overrunFrames:performanceOverrunFrames,overruns:{...performanceOverruns},lastOverruns:[...lastPerformanceOverruns],maxFramePaintMs,maxFrameUploadMs,maxFrameCpuMs,maxRollingPaintMs,maxPrepareMs:maxWriteMs},closed,qualified:false})});
}
