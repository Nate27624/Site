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
