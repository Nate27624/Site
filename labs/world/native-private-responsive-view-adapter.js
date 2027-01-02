// Private measured-view adapter. No DOM bridge or renderer entry uses this
// module. Backend port owns static GL mutations; runtime owns source clock,
// committed mapping and the explicit suspended owner UI contract.
import {measurePrivateBootView} from "./native-static-projected-boot.js";
const F=Object.freeze,need=(x,m)=>{if(!x)throw Error("Private responsive runtime HOLD: "+m);};
function wrapped(m){return F({...m.view,authority:m});}
function authority(v){const m=v?.authority;need(m&&typeof m.key==="string","missing pure measured authority");const expected=measurePrivateBootView({w:v.w,h:v.h,dpr:m.dpr,visual:m.visual});const {authority:ignored,...body}=v;need(expected.key===m.key&&JSON.stringify(expected.view)===JSON.stringify(m.view)&&JSON.stringify(expected.view)===JSON.stringify(body),"foreign measured view");return expected;}
export function createPrivateResponsiveViewAuthority({measure,applyBacking}){
 need(typeof measure==="function"&&typeof applyBacking==="function","missing measured view adapter");
 return F({explicitOwnerBarrier:true,
  measureDesiredView:()=>wrapped(measurePrivateBootView(measure())),
  viewKey:v=>authority(v).key,
  applyBacking:v=>applyBacking(authority(v).view)===true,
  guardFullDraw(backend,v){const s=backend?.privateResponsiveAtlas?.snapshot();return !!s&&!s.invalid&&!s.closed&&s.activeKey===authority(v).key&&s.pendingKey===null;},
  createGeneration:ports=>createPrivateResponsiveViewGeneration(ports)
 });
}
function createPrivateResponsiveViewGeneration(ports){
 const {backend,initialView,hidden,isCurrent,onStale,suspend,resume,commitLayoutAndPresent,failClosed,warmReturnTrace=null}=ports,port=backend?.privateResponsiveAtlas;
 need(port&&["planFor","needsWrites","prepare","discard","begin","retire","drain","snapshot"].every(k=>typeof port[k]==="function"),"missing private backend generation port");
 const initialKey=authority(initialView).key;const initial=port.snapshot();
 need(!initial.invalid&&!initial.closed&&(initial.activeKey===initialKey||initial.pendingKey===initialKey),"foreign private initial seed");
 let committed={view:initialView,viewKey:initialKey},pending=null,paused=false,deferred=false,closed=false,invalid=false,tail=Promise.resolve(),sequence=0,commits=0,cancels=0,deferrals=0;
 const available=()=>!closed&&!invalid&&!hidden();
 const planFor=view=>{const p=port.planFor(authority(view));return F({view,viewKey:p.viewKey,backendPlan:p});};
 const cancel=()=>{if(pending){pending.controller.abort();pending=null;cancels++;}};
 const fatal=e=>{if(invalid||closed)return;invalid=true;cancel();port.retire();failClosed(e);};
 const discard=token=>{if(token&&port.snapshot().prepared)port.discard(token);};
 function request(view){
  if(!available())return Promise.resolve(false);
  let plan;try{warmReturnTrace?.mark("view-plan-start");plan=planFor(view);warmReturnTrace?.mark("view-plan-end");}catch(e){fatal(e);return Promise.resolve(false);}
  if(pending?.plan.viewKey===plan.viewKey)return pending.promise;
  cancel();
  if(!paused&&!deferred&&committed.viewKey===plan.viewKey&&port.snapshot().activeKey===plan.viewKey)return Promise.resolve(true);
  if(!paused){try{if(suspend(view)!==true){deferred=true;deferrals++;return Promise.resolve(false);}deferred=false;paused=true;}catch(e){fatal(e);return Promise.resolve(false);}}
  const token={plan,controller:new AbortController(),seq:++sequence,promise:null};pending=token;
  const gate=()=>need(available()&&pending===token&&!token.controller.signal.aborted&&isCurrent(plan),"stale view generation");
  warmReturnTrace?.mark("tail-queued");token.promise=tail.then(async()=>{
   let prepared=null,begun=false;
   try{
    warmReturnTrace?.mark("tail-enter");gate();warmReturnTrace?.mark("drain-start");await port.drain();warmReturnTrace?.mark("drain-end");gate();
    const before=port.snapshot(),sameView=committed.viewKey===plan.viewKey;
    // Hidden before the first frame retains the exact borrowed seed. All
    // later same-key resumes still require begin(null) + a pending guard.
    const bootSeed=before.activeKey===null&&before.pendingKey===plan.viewKey;
    const writes=!bootSeed&&port.needsWrites(plan.backendPlan);warmReturnTrace?.plan(writes,bootSeed);if(writes){warmReturnTrace?.mark("source-prepare-start");prepared=await port.prepare(plan.backendPlan,{signal:token.controller.signal});warmReturnTrace?.mark("source-prepare-end");gate();}
    gate();
    if(!bootSeed){warmReturnTrace?.mark("port-begin-start");need(port.begin(plan.backendPlan,prepared)===true,"private backend begin rejected");prepared=null;warmReturnTrace?.mark("port-begin-end");}
    begun=true;warmReturnTrace?.mark("present-start");need(commitLayoutAndPresent(plan,{sameView})===true,"runtime guarded presentation rejected");
    const accepted=port.snapshot();need(accepted.activeKey===plan.viewKey&&accepted.pendingKey===null&&!accepted.invalid,"backend/view generation disagreed");
    committed=plan;commits++;pending=null;paused=false;resume();return true;
   }catch(e){
    try{discard(prepared);}catch(discardError){fatal(discardError);return false;}
    if(begun){fatal(e);return false;}
    if(pending===token&&!token.controller.signal.aborted&&!hidden()){
     let stale=false;try{stale=!isCurrent(plan);}catch(error){fatal(error);return false;}
     if(stale){cancel();queueMicrotask(onStale);}else fatal(e);
    }
    return false;
   }
  });
  tail=token.promise.catch(()=>false);return token.promise;
 }
 function park(){if(closed)return;cancel();if(!paused){try{need(suspend(committed.view)===true,"hidden owner suspension rejected");paused=true;}catch(e){fatal(e);}}}
 function dispose(){if(closed)return;closed=true;cancel();port.retire();}
 return F({request,park,dispose,drain:()=>Promise.all([tail,port.drain()]).then(()=>{}),initialSeeded:()=>port.snapshot().pendingKey===initialKey||port.snapshot().activeKey===initialKey,
  allowsInput:()=>available()&&!paused&&!pending&&port.snapshot().activeKey===committed.viewKey,
  snapshot:()=>F({committedKey:committed.viewKey,pendingKey:pending?.plan.viewKey??null,paused,deferred,closed,invalid,commits,cancels,deferrals,backend:port.snapshot()})});
}
