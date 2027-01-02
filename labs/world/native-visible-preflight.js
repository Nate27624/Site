// Diagnostic entry's one-shot startup before the runtime registry exists.
// Before first visible: no backing allocation, GPU preflight, or I/O.
// A hidden transition aborts an in-flight attempt; every next stage gates.
export async function runVisiblePreflight(doc,task,{signal}={}){
 if(!doc||typeof doc.addEventListener!=="function"||typeof task!=="function")throw Error("Invalid native visible preflight");
 const stopped=()=>{if(signal?.aborted)throw Error("Native preflight disposed");};
 async function waitVisible(){
  stopped();if(!doc.hidden)return;
  await new Promise((resolve,reject)=>{
   const clear=()=>{doc.removeEventListener("visibilitychange",visible);signal?.removeEventListener("abort",abort);};
   const visible=()=>{if(!doc.hidden){clear();resolve();}};
   const abort=()=>{clear();reject(Error("Native preflight disposed"));};
   doc.addEventListener("visibilitychange",visible);signal?.addEventListener("abort",abort,{once:true});
   if(signal?.aborted)abort();else visible();
  });
 }
 for(;;){
  await waitVisible();stopped();
  if(doc.hidden)continue;
  const attempt=new AbortController();
  const visibility=()=>{if(doc.hidden)attempt.abort();};
  const dispose=()=>attempt.abort();
  const gate=()=>{stopped();if(doc.hidden||attempt.signal.aborted)throw Error("Native preflight hidden");};
  doc.addEventListener("visibilitychange",visibility);signal?.addEventListener("abort",dispose,{once:true});
  try{
   gate();const out=await task({signal:attempt.signal,gate});gate();return out;
  }catch(error){
   stopped();if(!attempt.signal.aborted&&!doc.hidden)throw error;
  }finally{
   doc.removeEventListener("visibilitychange",visibility);signal?.removeEventListener("abort",dispose);
  }
 }
}

// Every task already carries its exact byte pin. This only overlaps
// independent preflight transfers; on any failure/hidden transition cancel
// every sibling, wait for workers to retire, then fail the original gate.
// The caller may not decode, construct rooms, or allocate new owners early.
export async function runVerifiedPreflightBatch(tasks,{signal,gate}){
 if(!Array.isArray(tasks)||!tasks.length||tasks.length>8||!tasks.every(t=>typeof t==="function")||typeof gate!=="function"||!signal||typeof signal.addEventListener!=="function")throw Error("Invalid verified preflight batch");
 gate();const child=new AbortController(),abort=()=>child.abort();signal.addEventListener("abort",abort,{once:true});
 if(signal.aborted)child.abort();
 let next=0,firstFailure=null,failed=false;const values=new Array(tasks.length);
 async function worker(){
  while(!failed&&next<tasks.length){
   const i=next++;
   try{gate();if(child.signal.aborted)throw Error("Verified preflight batch canceled");values[i]=await tasks[i](child.signal);gate();if(child.signal.aborted)throw Error("Verified preflight batch canceled");}
   catch(e){if(!failed){failed=true;firstFailure=e;child.abort();}return;}
  }
 }
 try{await Promise.all(Array.from({length:Math.min(4,tasks.length)},worker));if(failed)throw firstFailure;gate();if(next!==tasks.length||values.some(x=>x===undefined))throw Error("Incomplete verified preflight batch");return values;}
 finally{signal.removeEventListener("abort",abort);child.abort();}
}
