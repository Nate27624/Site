import {runtimeOptions} from '../../app/runtime-options.js';
import {isSceneV2,sceneV2Profile} from '../render/scene-v2/profile.js';

// Shared scene frame service. Owners keep their existing clocks, deadlines,
// state, and paint cadence; the dispatcher preserves request order and
// provides one explicit frame boundary. New requests during a flush belong
// to the next frame, and cancelling a callback already queued for this
// frame prevents it from running, matching browser RAF semantics.
export function createFrameDispatcher({request,cancel,report=()=>{},afterFrame=()=>{}}){
 let next=1,handle=null,active=null,pending=new Map(),paused=false;
 const stats={requested:0,delivered:0,nativeFrames:0,cancelled:0,peakCallbacks:0};
 function wake(){
  if(!paused&&handle===null&&active===null&&pending.size)handle=request(dispatch);
 }
 function dispatch(time){
  handle=null;if(paused)return;active=pending;pending=new Map();stats.nativeFrames++;
  stats.peakCallbacks=Math.max(stats.peakCallbacks,active.size);
  try{
   for(const [id,fn] of active){
    active.delete(id);stats.delivered++;
    try{fn(time)}catch(error){try{report(error)}catch{/* an error report must not skip another owner */}}
   }
   try{afterFrame(time)}catch(error){try{report(error)}catch{}}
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
  setPaused(value){
   paused=!!value;
   if(paused&&handle!==null){cancel(handle);handle=null;}
   if(!paused)wake();
  },
  stats:()=>({...stats,pending:pending.size,active:active?.size??0,paused})
 };
}
// Retain the current path as the comparison/reference while proving the
// shared boundary. The same scene runtime and artwork are used on all OSes.
const shared=runtimeOptions.batch==='shared-frame'||isSceneV2(runtimeOptions.batch);
const finalizers=new Set();
export function onSceneFrameComplete(fn){finalizers.add(fn);return ()=>finalizers.delete(fn);}
const dispatcher=createFrameDispatcher({
 request:fn=>globalThis.requestAnimationFrame(fn),
 cancel:id=>globalThis.cancelAnimationFrame(id),
 afterFrame:time=>{for(const fn of finalizers)fn(time);},
 report:error=>{if(globalThis.reportError)globalThis.reportError(error);else setTimeout(()=>{throw error},0);}
});
if(sceneV2Profile(runtimeOptions.batch)?.tabLifecycle&&typeof document!=='undefined'){
 const sync=()=>dispatcher.setPaused(document.hidden);document.addEventListener('visibilitychange',sync);sync();
}
export function requestSceneFrame(fn){return shared?dispatcher.request(fn):globalThis.requestAnimationFrame(fn);}
export function cancelSceneFrame(id){if(shared)dispatcher.cancel(id);else globalThis.cancelAnimationFrame(id);}
export function sceneFrameStats(){return {mode:shared?'shared-frame':'native',...dispatcher.stats()};}
