// Explicit two-owner atomic screen + typed gesture upload coordinator.
// A single shared error/loss guard covers every dirty upload this frame.
// No catalog or arbitrary actor callback is accepted by this port.
import {isPreparedCanonicalStaticFinish} from "./native-private-responsive-atlas.js";
import {takePersistentScreenPendingPort} from "./native-persistent-screen-batch.js";
import {takeTypedGesturePendingPort} from "./native-typed-gesture-gpu-owner.js";
import {PROJECTED_TARGET_LIMITS} from "./native-projected-actor-owner.js";
const F=Object.freeze,lim=PROJECTED_TARGET_LIMITS;
const need=(v,m)=>{if(!v)throw Error("HOLD shared actor transaction: "+m);};
export function createSharedActorTransaction(screen,gesture,{hidden=()=>false,now=()=>performance.now()}={}){
 for(const owner of [screen,gesture])for(const k of ["planFrame","writePlan","readyPlan","commitPlan","abortPlan"])need(typeof owner?.[k]==="function","missing staged owner "+k);
 need(typeof screen.guardBatch==="function","missing shared GL guard");
 let frames=0,dirtyBatches=0,combinedBatches=0,screenOnlyBatches=0,gestureOnlyBatches=0,failures=0,lastFailure=null,acceptedBytes=0,maxProjectedPixels=0,maxProjectedBytes=0,lastProjectedPixels=0,elapsed=[];
 function prepare(monitor,crt,commands,projection){
  if(hidden()){screen.park();gesture.park();return false;}
  let stage="plan";const began=now();
  try{
   // Both owners validate source, immutable identity, lanes, and support
   // before any allocation/write/guard. Screen CRT is persistent, never a
   // third projected gesture resource.
   const s=screen.planFrame(monitor,crt,projection),g=gesture.planFrame(commands,projection);
   need(s.crt===crt&&s.plan&&g.combinedPixels===g.pixels+s.plan.pixels&&g.combinedBytes===g.combinedPixels*4&&g.combinedPixels<=lim.maxResidentPixels&&g.combinedBytes<=lim.maxUploadBytesPerFrame,"aggregate projected support mismatch");
   const dirty=s.dirty||g.dirty;let transferChecked=false;
   if(dirty){stage="GL preflight";screen.guardBatch("before shared dirty batch");}
   const beforeTransfer=()=>{if(!transferChecked){screen.guardBatch("before shared transfers",false);transferChecked=true;}};
   stage="screen write";screen.writePlan(s,beforeTransfer);
   stage="typed gesture write";gesture.writePlan(g,beforeTransfer);
   need(transferChecked===dirty,"dirty transfer authority mismatch");
   if(dirty){stage="GL upload";screen.guardBatch("after shared dirty batch");}
   stage="ready";need(!hidden()&&screen.readyPlan(s)&&gesture.readyPlan(g),"unready shared revision");
   // Both commit methods are pure metadata/counter publication after ready.
   screen.commitPlan(s);gesture.commitPlan(g);
   frames++;if(dirty){dirtyBatches++;if(s.dirty&&g.dirty)combinedBatches++;else if(s.dirty)screenOnlyBatches++;else gestureOnlyBatches++;acceptedBytes+=s.bytes+g.dirtyPixels*4;}
   lastProjectedPixels=g.combinedPixels;maxProjectedPixels=Math.max(maxProjectedPixels,g.combinedPixels);maxProjectedBytes=Math.max(maxProjectedBytes,g.combinedBytes);
   if(elapsed.length===512)elapsed.shift();elapsed.push(now()-began);
   return true;
  }catch(error){
   failures++;const fault=Error("HOLD shared actor transaction "+stage+": "+String(error?.message??error),{cause:error});lastFailure=fault.message;
   try{screen.abortPlan(fault);}finally{gesture.abortPlan(fault);}throw fault;
  }
 }
 function stats(){const a=elapsed.slice().sort((x,y)=>x-y),at=p=>a[Math.max(0,Math.ceil(a.length*p)-1)]??0;return {samples:a.length,p50:at(.5),p95:at(.95),p99:at(.99),max:a.at(-1)??0};}
 return F({prepare,snapshot:()=>({frames,dirtyBatches,combinedBatches,screenOnlyBatches,gestureOnlyBatches,failures,lastFailure,acceptedBytes,lastProjectedPixels,maxProjectedPixels,maxProjectedBytes,cpuTransactionMs:stats(),performanceProxy:true,qualified:false})});
}

// SOURCE-ONLY pending sampling seam. The caller's geometry/cohort is NOT a
// committed viewport receipt; actual full runtime/compiler binding is held.
// The two concrete branded owner ports transfer exactly once. The callback
// can submit admitted actor samples in painter order, but cannot see tokens.
export function createProvisionalActorSourceTransaction(screen,gesture,{hidden=()=>false,now=()=>performance.now()}={}){
 const sp=takePersistentScreenPendingPort(screen),gp=takeTypedGesturePendingPort(gesture);
 need(sp&&gp,"missing actual provisional source owners");
 let busy=false,terminal=false,jointPending=null,frames=0,dirtyBatches=0,cleanFrames=0,acceptedBytes=0,draws=0,history=[],failures=0,fullGuards=0,staticPendingFrames=0,staticOnlyFrames=0,catBudgetFrames=0,catMaxAggregate=0;
 function execute(monitor,crt,commands,geometry,draw,staticFinish=null,catLease=null){
  if(busy||jointPending){terminal=true;throw Error("HOLD shared actor transaction: reentrant provisional draw");}
  need(!terminal,"terminal provisional source transaction");
  busy=true;let stage="plan",open=false;
  try{
   if(hidden()){screen.park();gesture.park();return false;}
   const began=now();
   need(!staticFinish||isPreparedCanonicalStaticFinish(staticFinish)&&staticFinish.valid(),"foreign static pending finish");
   need(Object.isFrozen(geometry)&&geometry.projection?.length===4&&Object.isFrozen(geometry.projection)&&geometry.projection.every(Number.isFinite)&&geometry.projection[0]>0&&geometry.projection[1]>0&&typeof draw==="function","immutable measured geometry/draw required");
   const s=sp.planPending(monitor,crt,geometry,catLease),g=gp.planPending(commands,geometry),cat=sp.catBudget(s);
   need(s.crt===crt&&s.plan&&g.combinedPixels===g.pixels+s.plan.pixels&&g.combinedBytes===g.combinedPixels*4&&g.combinedPixels<=lim.maxResidentPixels&&g.combinedBytes<=lim.maxUploadBytesPerFrame,"aggregate projected support mismatch");
   need(!catLease===!cat&&(!cat||cat.pixels<=1140&&cat.bytes===cat.pixels*4&&g.combinedPixels+cat.pixels<=19669&&(g.combinedPixels+cat.pixels)*4<=lim.maxUploadBytesPerFrame),"Actual pending cat/CRT/typed aggregate cap");
   const catNextMax=cat?Math.max(catMaxAggregate,g.combinedPixels+cat.pixels):catMaxAggregate;
   const dirty=s.dirty||g.dirty;let transferChecked=false,frameDraws=0;
   if(dirty){stage="GL preflight";screen.guardBatch("before provisional dirty batch");}
   const beforeTransfer=()=>{if(!transferChecked){screen.guardBatch("before provisional transfers",false);transferChecked=true;}};
   stage="write";screen.writePlan(s,beforeTransfer);gesture.writePlan(g,beforeTransfer);
   need(transferChecked===dirty&&!terminal,"provisional transfer mismatch");
   stage="draw";open=true;
   const sampled=(fn,c)=>{need(open&&!terminal,"expired provisional draw");try{fn(c);frameDraws++;}catch(error){terminal=true;throw error;}};
   const sample=F({
    monitor:c=>sampled(c=>sp.sampleMonitorPending(s,c),c),
    crt:c=>sampled(c=>sp.sampleCRTPending(s,c),c),
    gesture:c=>sampled(c=>gp.samplePending(g,c),c),
    dream(c){need(open&&!terminal,"expired provisional cat draw");try{const n=sp.sampleCatPending(s,c);frameDraws+=n;return n;}catch(error){terminal=true;throw error;}}
   });
   let result;try{result=draw(sample);}finally{open=false;}
   need(result===true&&!terminal,"draw/parent restore failed");
   stage="final guard";
   // Dirty frame moves the old upload guard here. Clean source-only frame
   // checks loss only, does not claim queued GL error qualification.
   const fullGuard=dirty||!!staticFinish?.needsFullGuard;
   screen.guardBatch("after provisional draw",fullGuard);
   stage="ready";
   const cost=now()-began;need(Number.isFinite(cost)&&cost>=0,"invalid elapsed clock");
   const nextHistory=history.concat(cost);if(nextHistory.length>512)nextHistory.shift();
   const nextAccepted=acceptedBytes+(dirty?s.bytes+g.dirtyPixels*4:0),nextDraws=draws+frameDraws;
   need(!hidden()&&!terminal,"hidden/retired before joint commit");
   const sc=sp.preparePendingCommit(s),gc=gp.preparePendingCommit(g);
   need(!terminal&&sc.valid()&&gc.valid(),"stale staged joint commit");
   // Precompute every accepted counter and history. The actual backend
   // receives a one-shot pending actor witness only for its branded static
   // finish; it revalidates genuine current runtime and geometry, then
   // commits actor/static/boot/backend metadata in one synchronous stack.
   const publish=()=>{sc.commit();gc.commit();frames++;if(dirty)dirtyBatches++;else cleanFrames++;if(fullGuard)fullGuards++;if(staticFinish?.needsFullGuard){staticPendingFrames++;if(!dirty)staticOnlyFrames++;}if(cat){catBudgetFrames++;catMaxAggregate=catNextMax;}acceptedBytes=nextAccepted;draws=nextDraws;history=nextHistory;};
   if(staticFinish){
    need(staticFinish.valid(),"stale static finish after guard");
    const state={};jointPending=state;
    const valid=()=>!terminal&&jointPending===state&&sc.valid()&&gc.valid();
    return F({valid,commit(){if(!valid())return false;publish();jointPending=null;return true;}});
   }
   publish();return true;
  }catch(error){terminal=true;failures++;const fault=Error("HOLD provisional actor source "+stage+": "+String(error?.message??error),{cause:error});
   try{screen.abortPlan(fault);}finally{gesture.abortPlan(fault);}throw fault;
  }finally{busy=false;open=false;}
 }
 function park(){if(busy||jointPending)terminal=true;jointPending=null;try{screen.park();}finally{gesture.park();}}
 function retirePending(){terminal=true;jointPending=null;}
 return F({execute:(m,c,g,v,d)=>execute(m,c,g,v,d),stageJoint:(m,c,g,v,d,finish,catLease=null)=>{need(isPreparedCanonicalStaticFinish(finish),"missing actual static finish witness");return execute(m,c,g,v,d,finish,catLease);},park,retirePending,snapshot:()=>F({frames,dirtyBatches,cleanFrames,acceptedBytes,draws,failures,terminal,samples:history.length,fullGuards,staticPendingFrames,staticOnlyFrames,catBudgetFrames,catMaxAggregate,sourceOnly:true,staticGenerationBound:staticPendingFrames>0,qualified:false})});
}
