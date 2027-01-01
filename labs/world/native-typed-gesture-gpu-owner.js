// Explicit staged held typed gesture owner: two physical lanes, no callback
// catalog. Only the shared player owner's sealed finite source port may plan or
// paint. Caller supplies the single shared screen/gesture GL transaction guard.
import {PROJECTED_TARGET_LIMITS,PROJECTED_ACTOR_SHADERS,prepareProjectedCanvas} from "./native-projected-actor-owner.js";
import {isOwnedTypedGesturePort} from "./native-typed-lounge-gesture.js";
const provisionalPorts=new WeakMap();
export function takeTypedGesturePendingPort(owner){const port=provisionalPorts.get(owner);provisionalPorts.delete(owner);return port;}
const F=Object.freeze,lim=PROJECTED_TARGET_LIMITS;
const need=(v,m)=>{if(!v)throw Error("HOLD typed gesture GPU: "+m);};
const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
export function createTypedGestureGpuOwner(gl,provider,{hidden=()=>false,makeCanvas=()=>new OffscreenCanvas(1,1),makeProgram,now=()=>performance.now(),provisionalSourceOnly=false}={}){
 need(isOwnedTypedGesturePort(provider)&&typeof makeProgram==="function","missing branded sealed source port");
 const deviceMax=gl.getParameter(gl.MAX_TEXTURE_SIZE);need(Number.isSafeInteger(deviceMax)&&deviceMax>0,"device texture limit");
 const targets=new Map();let provisional=null,pending=null,staged=null,closed=false,program=null,vao=null,u=null;
 let residentPixels=0,allocations=0,releases=0,frames=0,paints=0,uploads=0,uploadedPixels=0,reuses=0,draws=0,attempts=0,failures=0,lastFailure=null,history=[],paintMs=0,uploadCallMs=0,lastPaintMs=0,lastUploadMs=0,lastWriteMs=0,lastDirtyPixels=0,maxWriteMs=0;
 function remove(v){if(v.tex)gl.deleteTexture(v.tex);if(v.canvas)v.canvas.width=v.canvas.height=1;residentPixels-=v.pixels;releases++;}
 function park(){provisional=null;for(const v of targets.values())remove(v);targets.clear();pending=staged=null;history=[];}
 function dispose(){if(closed)return;park();if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);vao=program=null;closed=true;}
 function retireFault(){
  if(closed)return;closed=true;pending=staged=provisional=null;history=[];
  let fault=null;const attempt=fn=>{try{fn();}catch(e){fault??=e;}};
  for(const v of targets.values()){residentPixels-=v.pixels;releases++;if(v.tex)attempt(()=>gl.deleteTexture(v.tex));if(v.canvas)attempt(()=>{v.canvas.width=v.canvas.height=1;});}
  targets.clear();const va=vao,pr=program;vao=program=null;if(va)attempt(()=>gl.deleteVertexArray(va));if(pr)attempt(()=>gl.deleteProgram(pr));if(fault)throw fault;
 }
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
   if(!v){v=allocate(e.p);targets.set(e.s.lane,v);}
   need(residentPixels<=token.pixels&&targets.size<=lim.maxTargets,"physical gesture lane cap");
   const start=now();prepareProjectedCanvas(v.canvas,v.g,e.p,(g,c)=>provider.paintAdmitted(g,c),e.c);const cost=now()-start;
   need(Number.isFinite(cost)&&cost>=0,"invalid paint clock");paintTime+=cost;pc++;
   need(paintTime<=lim.maxPaintMsPerFrame&&history.reduce((a,b)=>a+b,0)+paintTime<=lim.maxPaintMsTotal60,"CPU local paint budget exceeded");
   need(!hidden(),"hidden before transfer");beforeTransfer();
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,v.tex);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
   const us=now();attempts++;gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,v.canvas);const ut=now()-us;
   need(Number.isFinite(ut)&&ut>=0,"invalid upload clock");uploadTime+=ut;uc++;pp+=e.p.pixels;
   need(uploadTime<=lim.maxUploadCallMsPerFrame&&paintTime+uploadTime<=lim.maxTotalCpuMsPerFrame,"upload/total CPU budget exceeded");
  }
  const elapsed=now()-began;need(Number.isFinite(elapsed)&&elapsed>=0&&elapsed<=lim.maxPrepareMsPerFrame,"total gesture write CPU budget exceeded");
  staged=F({pc,uc,pp,paintTime,uploadTime,reuse,elapsed});
 }
 function readyPlan(token){return !closed&&!hidden()&&token===pending&&!!staged&&token.entries.every(e=>targets.has(e.s.lane)&&provider.owns(e.c));}
 function commitPlan(token){
  need(!closed&&token===pending&&staged,"unverified pending gesture commit");
  // The shared coordinator checks ready for both owners before committing;
  // no GL, source callback, hidden check or other fallible work here.
  for(const e of token.entries){const v=targets.get(e.s.lane);v.signature=e.sig;v.plan=e.p;v.current=e.c;}
  const s=staged;paints+=s.pc;uploads+=s.uc;uploadedPixels+=s.pp;reuses+=s.reuse;paintMs+=s.paintTime;uploadCallMs+=s.uploadTime;
  lastPaintMs=s.paintTime;lastUploadMs=s.uploadTime;lastWriteMs=s.elapsed;maxWriteMs=Math.max(maxWriteMs,s.elapsed);lastDirtyPixels=token.dirtyPixels;
  frames++;history.push(s.paintTime);if(history.length>=60)history.shift();pending=staged=null;
 }
 function abortPlan(error){failures++;lastFailure=String(error?.message??error);park();}
 function sample(c,width,height){
  const v=targets.get(c.lane);need(!closed&&!hidden()&&!pending&&provider.owns(c)&&v?.current===c&&v.plan&&width>0&&height>0,"uncommitted typed gesture sample");
  drawLane(v,v.plan,width,height);draws++;
 }
 function drawLane(v,plan,width,height){
  const [x,y,w,h]=plan.rect;gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,v.tex);
  gl.uniform2f(u.uSize,width,height);gl.uniform2f(u.uOrigin,x,y);gl.uniform2f(u.uExtent,w,h);gl.uniform2i(u.uStart,x,y);gl.uniform1i(u.uHeight,height);gl.drawArrays(gl.TRIANGLES,0,6);
 }
 function planPending(commands,geometry){
  need(!provisional&&Object.isFrozen(commands)&&commands.every(c=>Object.isFrozen(c)&&Object.isFrozen(c.state))&&Object.isFrozen(geometry)&&Object.isFrozen(geometry.projection),"invalid provisional cohort");
  const token=planFrame(commands,geometry.projection);
  provisional={token,geometry,seen:new Set()};return token;
 }
 function currentPending(token){return provisional?.token===token&&readyPlan(token);}
 function samplePending(token,c){
  need(currentPending(token),"unwritten/stale provisional gesture batch");
  const e=token.entries.find(e=>e.c===c),v=e&&targets.get(e.s.lane);
  need(e&&v&&same(v.size,e.p.rect.slice(2))&&!provisional.seen.has(c)&&(e.changed||same(v.signature,e.sig)),"foreign/stale/duplicate provisional gesture");
  drawLane(v,e.p,provisional.geometry.width,provisional.geometry.height);provisional.seen.add(c);
 }
 function preparePendingCommit(token){
  need(currentPending(token)&&provisional.seen.size===token.entries.length,"incomplete pending gesture draw");
  const state=provisional,s=staged,lanes=token.entries.map(e=>({v:targets.get(e.s.lane),e}));
  need(lanes.every(({v,e})=>v&&same(v.size,e.p.rect.slice(2))&&(e.changed||same(v.signature,e.sig))),"stale pending lane");
  const nextHistory=history.concat(s.paintTime);if(nextHistory.length>=60)nextHistory.shift();
  const nextMax=Math.max(maxWriteMs,s.elapsed),nextDraws=draws+state.seen.size;
  return F({valid:()=>!closed&&pending===token&&staged===s&&provisional===state,
   commit(){for(const {v,e} of lanes){v.signature=e.sig;v.plan=e.p;v.current=e.c;}
    paints+=s.pc;uploads+=s.uc;uploadedPixels+=s.pp;reuses+=s.reuse;paintMs+=s.paintTime;uploadCallMs+=s.uploadTime;lastPaintMs=s.paintTime;lastUploadMs=s.uploadTime;lastWriteMs=s.elapsed;maxWriteMs=nextMax;lastDirtyPixels=token.dirtyPixels;frames++;draws=nextDraws;history=nextHistory;pending=staged=provisional=null;}});
 }
 const owner=F({planFrame,writePlan,readyPlan,commitPlan,abortPlan,sample,park,dispose,retireFault,snapshot:()=>({frames,paints,uploads,uploadedPixels,uploadedBytes:uploadedPixels*4,reuses,draws,attempts,failures,lastFailure,residentPixels,targetCount:targets.size,committedLanes:pending?0:[...targets.values()].filter(v=>v.current).length,allocations,releases,paintMs,uploadCallMs,lastPaintMs,lastUploadMs,lastWriteMs,maxWriteMs,lastDirtyPixels,lastUploadBytes:lastDirtyPixels*4,closed,qualified:false})});
 if(provisionalSourceOnly)provisionalPorts.set(owner,F({planPending,samplePending,preparePendingCommit}));
 return owner;
}
