// Explicit two-owner atomic screen + typed gesture upload coordinator.
// A single shared error/loss guard covers every dirty upload this frame.
// No catalog or arbitrary actor callback is accepted by this port.
import {isHeldPuppyGpuParticipant} from "./native-held-puppy-gpu-participant.js";
import {isStagedPortalOpeningGpu,PORTAL_UPLOAD_BYTES,PORTAL_UPLOAD_PIXELS} from "./native-portal-opening-owner.js";
import {PROJECTED_TARGET_LIMITS} from "./native-projected-actor-owner.js";
const F=Object.freeze,lim=PROJECTED_TARGET_LIMITS;
const need=(v,m)=>{if(!v)throw Error("HOLD shared actor transaction: "+m);};
export function createSharedActorTransaction(screen,gesture,{hidden=()=>false,now=()=>performance.now(),puppy=null,portal=null}={}){
 need(!puppy||isHeldPuppyGpuParticipant(puppy),"unbranded puppy participant");
 need(!portal||isStagedPortalOpeningGpu(portal),"unbranded portal participant");
 for(const owner of [screen,gesture,...(puppy?[puppy]:[]),...(portal?[portal]:[])])for(const k of ["planFrame","writePlan","readyPlan","commitPlan","abortPlan"])need(typeof owner?.[k]==="function","missing staged owner "+k);
 need(typeof screen.guardBatch==="function","missing shared GL guard");
 let puppyOnlyBatches=0,puppyBytes=0,maxPuppyBytes=0,portalOnlyBatches=0,portalBytes=0;
 let frames=0,dirtyBatches=0,combinedBatches=0,screenOnlyBatches=0,gestureOnlyBatches=0,failures=0,lastFailure=null,acceptedBytes=0,maxProjectedPixels=0,maxProjectedBytes=0,lastProjectedPixels=0,elapsed=[];
 function prepare(monitor,crt,commands,projection,puppyCommands=[],avatarGroup=null,portalFrame=null){
  if(hidden()){screen.park();gesture.park();puppy?.park();portal?.park();return false;}
  let stage="plan";const began=now();
  try{
   // Both owners validate source, immutable identity, lanes, and support
   // before any allocation/write/guard. Screen CRT is persistent, never a
   // third projected gesture resource.
   const s=screen.planFrame(monitor,crt,projection),g=gesture.planFrame(commands,projection);
   need(s.crt===crt&&s.plan&&g.combinedPixels===g.pixels+s.plan.pixels&&g.combinedBytes===g.combinedPixels*4&&g.combinedPixels<=lim.maxResidentPixels&&g.combinedBytes<=lim.maxUploadBytesPerFrame,"aggregate projected support mismatch");
   const p=puppy?puppy.planFrame(puppyCommands,avatarGroup):null;need(p? p.bytes<=15360&&p.pixels<=6144:puppyCommands.length===0,"puppy separate budget");
   need(portal?!!portalFrame:portalFrame===null,"portal receipt scope");const v=portal?portal.planFrame(portalFrame):null;need(!v||v.bytes===(v.dirty?PORTAL_UPLOAD_BYTES:0)&&v.pixels===(v.dirty?PORTAL_UPLOAD_PIXELS:0),"portal fixed crop budget");
   const dirty=s.dirty||g.dirty||!!p?.dirty||!!v?.dirty;let transferChecked=false;
   if(dirty){stage="GL preflight";screen.guardBatch("before shared dirty batch");}
   const beforeTransfer=()=>{if(!transferChecked){screen.guardBatch("before shared transfers",false);transferChecked=true;}};
   stage="screen write";screen.writePlan(s,beforeTransfer);
   stage="typed gesture write";gesture.writePlan(g,beforeTransfer);
   if(p){stage="puppy write";puppy.writePlan(p,beforeTransfer);}
   if(v){stage="portal write";portal.writePlan(v,beforeTransfer);}
   need(transferChecked===dirty,"dirty transfer authority mismatch");
   if(dirty){stage="GL upload";screen.guardBatch("after shared dirty batch");}
   stage="ready";const duration=now()-began;need(!hidden()&&screen.readyPlan(s)&&gesture.readyPlan(g)&&(!p||puppy.readyPlan(p))&&(!v||portal.readyPlan(v)),"unready shared revision");
   // Both commit methods are pure metadata/counter publication after ready.
   screen.commitPlan(s);gesture.commitPlan(g);if(p)puppy.commitPlan(p);if(v)portal.commitPlan(v);
   frames++;if(dirty){dirtyBatches++;if(Number(s.dirty)+Number(g.dirty)+Number(!!p?.dirty)+Number(!!v?.dirty)>1)combinedBatches++;else if(s.dirty)screenOnlyBatches++;else if(g.dirty)gestureOnlyBatches++;else if(p?.dirty)puppyOnlyBatches++;else portalOnlyBatches++;portalBytes+=v?.bytes??0;acceptedBytes+=s.bytes+g.dirtyPixels*4+(p?.bytes??0)+(v?.bytes??0);puppyBytes+=p?.bytes??0;maxPuppyBytes=Math.max(maxPuppyBytes,p?.bytes??0);}
   lastProjectedPixels=g.combinedPixels;maxProjectedPixels=Math.max(maxProjectedPixels,g.combinedPixels);maxProjectedBytes=Math.max(maxProjectedBytes,g.combinedBytes);
   if(elapsed.length===512)elapsed.shift();elapsed.push(duration);
   return true;
  }catch(error){
   failures++;const fault=Error("HOLD shared actor transaction "+stage+": "+String(error?.message??error),{cause:error});lastFailure=fault.message;
   try{screen.abortPlan(fault);}finally{try{gesture.abortPlan(fault);}finally{try{puppy?.abortPlan(fault);}finally{portal?.abortPlan(fault);}}}throw fault;
  }
 }
 function stats(){const a=elapsed.slice().sort((x,y)=>x-y),at=p=>a[Math.max(0,Math.ceil(a.length*p)-1)]??0;return {samples:a.length,p50:at(.5),p95:at(.95),p99:at(.99),max:a.at(-1)??0};}
 return F({prepare,snapshot:()=>({frames,dirtyBatches,combinedBatches,screenOnlyBatches,gestureOnlyBatches,failures,lastFailure,acceptedBytes,lastProjectedPixels,maxProjectedPixels,maxProjectedBytes,...(puppy?{puppyOnlyBatches,puppyBytes,maxPuppyBytes}:{}),...(portal?{portalOnlyBatches,portalBytes}:{}),cpuTransactionMs:stats(),performanceProxy:true,qualified:false})});
}
