import {runtimeOptions} from '../../app/runtime-options.js';

// Shared scene frame service. Owners keep their existing clocks, deadlines,
// state, and paint cadence; the dispatcher preserves request order and
// provides one explicit frame boundary. New requests during a flush belong
// to the next frame, and cancelling a callback already queued for this
// frame prevents it from running, matching browser RAF semantics.
export function createFrameDispatcher({request,cancel,report=()=>{}}){
 let next=1,handle=null,active=null,pending=new Map();
 const stats={requested:0,delivered:0,nativeFrames:0,cancelled:0,peakCallbacks:0};
 function wake(){
  if(handle===null&&active===null&&pending.size)handle=request(dispatch);
 }
 function dispatch(time){
  handle=null;active=pending;pending=new Map();stats.nativeFrames++;
  stats.peakCallbacks=Math.max(stats.peakCallbacks,active.size);
  try{
   for(const [id,fn] of active){
    active.delete(id);stats.delivered++;
    try{fn(time)}catch(error){try{report(error)}catch{/* an error report must not skip another owner */}}
   }
  }finally{active=null;wake();}
 }
 return {
  request(fn){
   if(typeof fn!=='function')throw new TypeError('Invalid animation frame callback');
   const id=next++;pending.set(id,fn);stats.requested++;wake();return id;
  },
  cancel(id){
   if(pending.delete(id)||active?.delete(id))stats.cancelled++;
   if(!pending.size&&handle!==null){cancel(handle);handle=null;}
  },
  stats:()=>({...stats,pending:pending.size,active:active?.size??0})
 };
}
// Retain the current path as the comparison/reference while proving the
// shared boundary. The same scene runtime and artwork are used on all OSes.
const shared=['shared-frame','shared-bands','shared-bands-progressive','shared-world','shared-world-progressive','shared-world-cache','shared-world-phase','shared-world-cache-phase','shared-world-cache-phase-progressive'].includes(runtimeOptions.batch);
const dispatcher=createFrameDispatcher({
 request:fn=>globalThis.requestAnimationFrame(fn),
 cancel:id=>globalThis.cancelAnimationFrame(id),
 report:error=>{if(globalThis.reportError)globalThis.reportError(error);else setTimeout(()=>{throw error},0);}
});
export function requestSceneFrame(fn){return shared?dispatcher.request(fn):globalThis.requestAnimationFrame(fn);}
export function cancelSceneFrame(id){if(shared)dispatcher.cancel(id);else globalThis.cancelAnimationFrame(id);}
export function sceneFrameStats(){return {mode:shared?'shared-frame':'native',...dispatcher.stats()};}
