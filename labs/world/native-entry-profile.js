// Opt-in entry boot clock; no extra RAF, timer, readback or diagnostic oracle.
// Monotonic performance.now values in the same realm as runtime profiler.
export function createNativeEntryBootClock(doc,{now=()=>performance.now()}={}){
 if(!doc||typeof doc.addEventListener!=="function")throw Error("Missing native profile document");
 const entryObserved=now();
 let firstVisible=doc.hidden?null:entryObserved,hiddenAt=null,hiddenMs=0,hiddenTransitions=0,firstSubmission=null,disposed=false;
 function visibility(){
  if(disposed||firstSubmission!==null)return;
  const t=now();
  if(doc.hidden){
   if(firstVisible!==null&&hiddenAt===null){hiddenAt=t;hiddenTransitions++;}
  }else{
   if(firstVisible===null)firstVisible=t;
   if(hiddenAt!==null){hiddenMs+=Math.max(0,t-hiddenAt);hiddenAt=null;}
  }
 }
 function detach(){if(!disposed){disposed=true;doc.removeEventListener("visibilitychange",visibility);}}
 doc.addEventListener("visibilitychange",visibility);
 return Object.freeze({
  submitted(at){
   if(disposed||firstSubmission!==null||!Number.isFinite(at)||firstVisible===null||at<firstVisible||at<entryObserved)throw Error("Invalid native entry first submission clock");
   firstSubmission=at;if(hiddenAt!==null){hiddenMs+=Math.max(0,at-hiddenAt);hiddenAt=null;}detach();
  },
  snapshot:()=>Object.freeze({
   scope:"entry module observed visibility to first successful CPU render submission; no display presentation timing",
   entryModuleObservedAtMs:entryObserved,entryFirstVisibleObservedAtMs:firstVisible,firstSubmissionAtMs:firstSubmission,
   visibleToFirstSubmissionWallMs:firstSubmission===null||firstVisible===null?null:firstSubmission-firstVisible,
   hiddenTransitionsBeforeSubmit:hiddenTransitions,hiddenTimeBeforeSubmitMs:hiddenMs,
   activeVisibleBootMs:firstSubmission===null||firstVisible===null?null:Math.max(0,firstSubmission-firstVisible-hiddenMs)
  }),
  dispose:detach
 });
}
// Caller only mounts this on explicit normal hardware profile route. A
// trusted click creates one bounded JSON download; no rendering/RAF/readback.
export function mountNativeProfileExport(doc,read,{onError=console.error,beforeRead=null}={}){
 if(!doc?.body||typeof read!=="function")throw Error("Invalid native profile export");
 const button=doc.createElement("button");
 button.type="button";button.textContent="Export profile";button.setAttribute("aria-label","Download native world performance profile JSON");
 button.style.cssText="position:fixed;right:10px;top:10px;z-index:20;padding:8px 12px;border-radius:6px;background:#182338;color:#fff;border:1px solid #596a84;font:13px system-ui;cursor:pointer";
 function download(){
  try{
   const bytes=JSON.stringify(read(),null,2)+"\n",url=URL.createObjectURL(new Blob([bytes],{type:"application/json"})),a=doc.createElement("a");
   a.href=url;a.download="realm-native-profile.json";doc.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch(error){onError(error);}
 }
 let collecting=false,disposed=false;
 function click(e){
  if(!e.isTrusted||disposed||collecting)return;
  if(!beforeRead){download();return;}
  collecting=true;button.disabled=true;button.textContent="Collecting tabs…";
  Promise.resolve().then(beforeRead).then(()=>{if(!disposed&&!doc.hidden)download();},onError).finally(()=>{collecting=false;if(!disposed){button.disabled=false;button.textContent="Export profile";}});
 }
 button.addEventListener("click",click);doc.body.append(button);
 return ()=>{disposed=true;button.removeEventListener("click",click);button.remove();};
}
