import {isFrogGridOwner} from "./native-frog-grid-owner.js";
// Explicit two-owner atomic screen + typed gesture upload coordinator.
// A single shared error/loss guard covers every dirty upload this frame.
// No catalog or arbitrary actor callback is accepted by this port.
import {PROJECTED_TARGET_LIMITS} from "./native-projected-actor-owner.js";
const F=Object.freeze,lim=PROJECTED_TARGET_LIMITS;
const need=(v,m)=>{if(!v)throw Error("HOLD shared actor transaction: "+m);};
export function createSharedActorTransaction(screen,gesture,{hidden=()=>false,now=()=>performance.now(),frog=null}={}){
 need(!frog||isFrogGridOwner(frog),"unbranded exact frog grid");
 for(const owner of [screen,gesture,...(frog?[frog]:[])])for(const k of ["planFrame","writePlan","readyPlan","commitPlan","abortPlan"])need(typeof owner?.[k]==="function","missing staged owner "+k);
 need(typeof screen.guardBatch==="function","missing shared GL guard");
 let frames=0,dirtyBatches=0,combinedBatches=0,screenOnlyBatches=0,gestureOnlyBatches=0,failures=0,lastFailure=null,acceptedBytes=0,maxProjectedPixels=0,maxProjectedBytes=0,lastProjectedPixels=0,elapsed=[];
 let frogBytes=0,maxFrogBytes=0;
 function prepare(monitor,crt,commands,projection,frogCommands=[]){
  if(hidden()){screen.park();gesture.park();frog?.park();return false;}
  let stage="plan";const began=now();
  try{
   // Both owners validate source, immutable identity, lanes, and support
   // before any allocation/write/guard. Screen CRT is persistent, never a
   // third projected gesture resource.
   const s=screen.planFrame(monitor,crt,projection),g=gesture.planFrame(commands,projection);
   need(s.crt===crt&&s.plan&&g.combinedPixels===g.pixels+s.plan.pixels&&g.combinedBytes===g.combinedPixels*4&&g.combinedPixels<=lim.maxResidentPixels&&g.combinedBytes<=lim.maxUploadBytesPerFrame,"aggregate projected support mismatch");
   const f=frog?frog.planFrame(frogCommands,projection):null;need(f?f.bytes<=149600&&f.pixels<=37400:frogCommands.length===0,"bounded transient frog grid bytes");
   const dirty=s.dirty||g.dirty||!!f?.dirty;let transferChecked=false;
   if(dirty){stage="GL preflight";screen.guardBatch("before shared dirty batch");}
   const beforeTransfer=()=>{if(!transferChecked){screen.guardBatch("before shared transfers",false);transferChecked=true;}};
   stage="screen write";screen.writePlan(s,beforeTransfer);
   stage="typed gesture write";gesture.writePlan(g,beforeTransfer);
   if(f){stage="frog source-grid write";frog.writePlan(f,beforeTransfer);}
   need(transferChecked===dirty,"dirty transfer authority mismatch");
   if(dirty){stage="GL upload";screen.guardBatch("after shared dirty batch");}
   stage="ready";need(!hidden()&&screen.readyPlan(s)&&gesture.readyPlan(g)&&(!f||frog.readyPlan(f)),"unready shared revision");
   // Both commit methods are pure metadata/counter publication after ready.
   screen.commitPlan(s);gesture.commitPlan(g);if(f)frog.commitPlan(f);
   frames++;if(dirty){dirtyBatches++;if(Number(s.dirty)+Number(g.dirty)+Number(!!f?.dirty)>1)combinedBatches++;else if(s.dirty)screenOnlyBatches++;else if(g.dirty)gestureOnlyBatches++;acceptedBytes+=s.bytes+g.dirtyPixels*4+(f?.bytes??0);frogBytes+=f?.bytes??0;maxFrogBytes=Math.max(maxFrogBytes,f?.bytes??0);}
   lastProjectedPixels=g.combinedPixels;maxProjectedPixels=Math.max(maxProjectedPixels,g.combinedPixels);maxProjectedBytes=Math.max(maxProjectedBytes,g.combinedBytes);
   if(elapsed.length===512)elapsed.shift();elapsed.push(now()-began);
   return true;
  }catch(error){
   failures++;const fault=Error("HOLD shared actor transaction "+stage+": "+String(error?.message??error),{cause:error});lastFailure=fault.message;
   try{screen.abortPlan(fault);}finally{try{gesture.abortPlan(fault);}finally{frog?.abortPlan(fault);}}throw fault;
  }
 }
 function stats(){const a=elapsed.slice().sort((x,y)=>x-y),at=p=>a[Math.max(0,Math.ceil(a.length*p)-1)]??0;return {samples:a.length,p50:at(.5),p95:at(.95),p99:at(.99),max:a.at(-1)??0};}
 return F({prepare,snapshot:()=>({frames,dirtyBatches,combinedBatches,screenOnlyBatches,gestureOnlyBatches,failures,lastFailure,acceptedBytes,lastProjectedPixels,maxProjectedPixels,maxProjectedBytes,...(frog?{frogBytes,maxFrogBytes}:{}),cpuTransactionMs:stats(),performanceProxy:true,qualified:false})});
}
