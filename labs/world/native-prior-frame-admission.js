// Experimental explicit opt-in. Context-local one-in-flight fence, never claims presentation.
export function createNativePriorFrameAdmission(gl,{hidden,now=()=>performance.now(),maxPolls=120}={}){
 if(!gl||typeof hidden!=="function"||!Number.isSafeInteger(maxPolls)||maxPolls<1||maxPolls>120)throw Error("Invalid prior-frame admission");
 let sync=null,closed=false,currentPolls=0,created=0,deleted=0,lostDrops=0,checks=0,accepted=0,deferred=0,schedulerDeferrals=0,returnDeferrals=0,failures=0,maxPollsOnFence=0,maxPollMs=0;
 const demand=(ok,msg)=>{if(!ok){failures++;throw Error("HOLD prior-frame admission: "+msg);}};
 function poll(lane){
  demand(!closed&&!hidden()&&(lane==="scheduler"||lane==="view-return"),"ineligible poll");
  if(!sync)return true;
  const start=now();const result=gl.clientWaitSync(sync,0,0);const elapsed=now()-start;if(Number.isFinite(elapsed))maxPollMs=Math.max(maxPollMs,elapsed);
  checks++;currentPolls++;maxPollsOnFence=Math.max(maxPollsOnFence,currentPolls);
  if(result===gl.ALREADY_SIGNALED||result===gl.CONDITION_SATISFIED){gl.deleteSync(sync);deleted++;sync=null;currentPolls=0;accepted++;return true;}
  demand(result===gl.TIMEOUT_EXPIRED,"unexpected wait result "+result);
  deferred++;if(lane==="scheduler")schedulerDeferrals++;else returnDeferrals++;
  demand(currentPolls<maxPolls,"visible completion did not arrive within bounded polls");
  return false;
 }
 function admitted(){
  demand(!closed&&!hidden()&&!sync,"duplicate or ineligible frame fence");
  const next=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);demand(!!next,"failed frame fence");sync=next;currentPolls=0;created++;
 }
 function dispose(){
  if(closed)return;closed=true;
  if(sync){if(gl.isContextLost())lostDrops++;else{gl.deleteSync(sync);deleted++;}sync=null;}
 }
 return Object.freeze({poll,admitted,dispose,snapshot:()=>Object.freeze({experimental:true,scope:"CPU admission only; no scanout",pending:!!sync,created,deleted,lostDrops,checks,accepted,deferred,schedulerDeferrals,returnDeferrals,failures,maxPollsOnFence,maxPollMs,currentPolls,closed})});
}
