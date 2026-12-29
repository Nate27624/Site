// Experimental, opt-in long-park residency. A GPU snapshot retains the exact
// last presentation while the same HTMLImageElements reacquire their sources.
// Never evict without a valid snapshot. No timer paints or advances simulation.
export function createTextureResidency({images,paths,copyFrame,delay=12000,schedule=setTimeout,cancel=clearTimeout,now=()=>performance.now()}){
 const entries=Object.entries(paths).map(([name,url])=>[images[name],url]);
 let state="resident",hidden=false,snapshot=null,timer=null,generation=0,loading=null,restoreMs=null,error=null,evictions=0;
 const clearTimer=()=>{if(timer!==null){cancel(timer);timer=null;}};
 const closeSnapshot=()=>{snapshot?.close();snapshot=null;};
 function scheduleEviction(){
  clearTimer();
  if(!hidden||state!=="resident"||!snapshot)return;
  timer=schedule(()=>{
   timer=null;
   if(!hidden||state!=="resident"||!snapshot)return;
   for(const [image]of entries)image.removeAttribute("src");
   state="evicted";evictions++;
  },delay);
 }
 function hide(canCapture=true){
  if(hidden)return;
  hidden=true;const token=++generation;clearTimer();
  if(snapshot){scheduleEviction();return;}
  if(state!=="resident"||!canCapture)return;
  // The source is captured at invocation; canvas backing is then parked.
  let pending;
  try{pending=copyFrame();}catch(e){error=String(e);return;}
  Promise.resolve(pending).then(bitmap=>{
   if(!bitmap||bitmap.width<=1||bitmap.height<=1){bitmap?.close();return;}
   if(!hidden||token!==generation||state!=="resident"){bitmap.close();return;}
   snapshot=bitmap;scheduleEviction();
  },e=>{if(hidden&&token===generation)error=String(e);});
 }
 function show(){
  if(hidden){hidden=false;generation++;clearTimer();}
  if(state==="resident")return null;
  if(loading)return loading;
  state="restoring";const start=now();error=null;
  loading=(async()=>{
   try{
    for(const [image,url]of entries)image.src=url;
    await Promise.all(entries.map(([image])=>image.decode()));
    state="resident";restoreMs=now()-start;
    if(hidden)scheduleEviction();
    return true;
   }catch(e){
    error=String(e);state="evicted";
    for(const [image]of entries)image.removeAttribute("src");
    return false;
   }finally{loading=null;}
  })();
  return loading;
 }
 return {hide,show,get ready(){return state==="resident";},get snapshot(){return snapshot;},
  releaseSnapshot(){if(!hidden&&state==="resident")closeSnapshot();},
  get metrics(){return {state,hidden,snapshot:!!snapshot,snapshotPixels:snapshot?snapshot.width*snapshot.height:0,evictions,restoreMs,error};}
 };
}
