// Opt-in entry boot clock; no extra RAF, timer, readback or diagnostic oracle.
// Monotonic performance.now values in the same realm as runtime profiler.
export function createNativeEntryBootClock(doc,{now=()=>performance.now()}={}){
 if(!doc||typeof doc.addEventListener!=="function")throw Error("Missing native profile document");
 const entryObserved=now();
 let firstVisible=doc.hidden?null:entryObserved,hiddenAt=null,hiddenMs=0,hiddenTransitions=0,firstSubmission=null,disposed=false;
 const labels=new Set(["preflight-attempt","hardware-preflight","preflight-batch-fetch","preflight-batch-decode","canonical-map","rack-map","coffee-map","gear-map","manifest","study-image","projector-image","threshold-images","sakura-images","preflight-complete","assembly-complete","runtime-constructed","runtime-start","registry-start","backend-start","backend-ready","ui-ready"]);
 const marks=[];let attempt=0,discardedMarks=0,rejectedMarks=0;
 function mark(name){
  if(disposed||firstSubmission!==null)return;
  const t=now();if(!labels.has(name)||!Number.isFinite(t)||t<entryObserved||(marks.length&&t<marks.at(-1).atMs)){rejectedMarks++;return;}
  if(name==="preflight-attempt")attempt++;
  if(marks.length===48){marks.shift();discardedMarks++;}
  marks.push(Object.freeze({name,attempt,atMs:t,visible:!doc.hidden}));
 }
 function phaseIntervals(){
  const last=marks.filter(r=>r.attempt===attempt&&(firstSubmission===null||r.atMs<=firstSubmission)),out={};
  if(last.length){
   out.entryToLastPreflightAttemptMs=Math.max(0,last[0].atMs-entryObserved);
   for(let i=1;i<last.length;i++){const a=last[i-1],b=last[i];out[b.name]=(out[b.name]??0)+Math.max(0,b.atMs-a.atMs);}
   if(firstSubmission!==null)out.lastStageToFirstSubmitMs=Math.max(0,firstSubmission-last.at(-1).atMs);
  }
  return Object.freeze(out);
 }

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
  mark,
  submitted(at){
   if(disposed||firstSubmission!==null||!Number.isFinite(at)||firstVisible===null||at<firstVisible||at<entryObserved)throw Error("Invalid native entry first submission clock");
   firstSubmission=at;if(hiddenAt!==null){hiddenMs+=Math.max(0,at-hiddenAt);hiddenAt=null;}detach();
  },
  snapshot:()=>Object.freeze({
   scope:"entry module observed visibility to first successful CPU render submission; no display presentation timing",
   entryModuleObservedAtMs:entryObserved,entryFirstVisibleObservedAtMs:firstVisible,firstSubmissionAtMs:firstSubmission,
   visibleToFirstSubmissionWallMs:firstSubmission===null||firstVisible===null?null:firstSubmission-firstVisible,
   hiddenTransitionsBeforeSubmit:hiddenTransitions,hiddenTimeBeforeSubmitMs:hiddenMs,
   activeVisibleBootMs:firstSubmission===null||firstVisible===null?null:Math.max(0,firstSubmission-firstVisible-hiddenMs),
   phaseScope:"Wall-clock intervals ending at named source boundaries in last preflight attempt, includes async and driver waits; previous attempts and hidden time not attributed to individual stages.",
   preflightAttempts:attempt,phaseMarks:Object.freeze(marks.slice()),phaseIntervalsMs:phaseIntervals(),discardedMarks,rejectedMarks
  }),
  dispose:detach
 });
}
// Caller only mounts on explicit profile route. Both trusted controls share
// one optional census, so a download or short copy never adds ongoing work.
import {createNativeCompactProfile} from "./native-compact-profile.js";
export function mountNativeProfileExport(doc,read,{onError=console.error,beforeRead=null}={}){
 if(!doc?.body||typeof read!=="function")throw Error("Invalid native profile export");
 const button=doc.createElement("button"),copyButton=doc.createElement("button");
 const style="position:fixed;top:10px;z-index:20;padding:8px 12px;border-radius:6px;background:#182338;color:#fff;border:1px solid #596a84;font:13px system-ui;cursor:pointer";
 button.type="button";button.textContent="Export profile";button.setAttribute("aria-label","Download native world performance profile JSON");button.style.cssText=style+";right:10px";
 copyButton.type="button";copyButton.textContent="Copy short report";copyButton.setAttribute("aria-label","Copy compact native world performance profile JSON");copyButton.style.cssText=style+";right:144px";
 let collecting=false,disposed=false,fallback=null;
 function closeFallback(){fallback?.remove();fallback=null;}
 function download(){
  const bytes=JSON.stringify(read(),null,2)+"\n",url=URL.createObjectURL(new Blob([bytes],{type:"application/json"})),a=doc.createElement("a");
  a.href=url;a.download="realm-native-profile.json";doc.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 function showFallback(bytes){
  closeFallback();
  const wrap=doc.createElement("section"),label=doc.createElement("label"),input=doc.createElement("textarea"),close=doc.createElement("button");
  wrap.setAttribute("role","dialog");wrap.setAttribute("aria-label","Compact performance report ready to copy");
  wrap.style.cssText="position:fixed;right:10px;top:52px;z-index:21;width:min(460px,90vw);padding:12px;border-radius:6px;background:#182338;color:#fff;border:1px solid #596a84;font:13px system-ui";
  label.textContent="Copy the selected short report (Ctrl+C or Cmd+C).";label.htmlFor="native-short-profile-text";
  input.id="native-short-profile-text";input.readOnly=true;input.value=bytes;input.style.cssText="display:block;width:100%;height:140px;margin:8px 0;box-sizing:border-box;cursor:text;user-select:text";
  close.type="button";close.textContent="Close";close.addEventListener("click",closeFallback,{once:true});
  wrap.append(label,input,close);doc.body.append(wrap);fallback=wrap;input.focus();input.select();
 }
 async function copyReport(){
  const bytes=createNativeCompactProfile(read());
  try{const clipboard=doc.defaultView?.navigator?.clipboard;if(!clipboard||typeof clipboard.writeText!=="function")throw Error("Clipboard unavailable");await clipboard.writeText(bytes);if(!disposed)copyButton.textContent="Copied short report";}
  catch{if(!disposed&&!doc.hidden){showFallback(bytes);copyButton.textContent="Select short report";}}
 }
 function collect(e,kind){
  if(!e.isTrusted||disposed||collecting||doc.hidden)return;
  closeFallback();collecting=true;button.disabled=true;copyButton.disabled=true;
  if(kind==="full")button.textContent="Collecting tabs…";else copyButton.textContent="Collecting tabs…";
  const runner=()=>{if(disposed||doc.hidden)return;if(kind==="full")download();else return copyReport();};
  const task=beforeRead?Promise.resolve().then(beforeRead).then(runner):Promise.resolve().then(runner);
  task.catch(error=>{if(kind==="short"&&!disposed)copyButton.textContent="Short report unavailable";onError(error);}).finally(()=>{collecting=false;if(!disposed){button.disabled=false;copyButton.disabled=false;button.textContent="Export profile";if(copyButton.textContent==="Collecting tabs…")copyButton.textContent="Copy short report";}});
 }
 const click=e=>collect(e,"full"),copyClick=e=>collect(e,"short");
 button.addEventListener("click",click);copyButton.addEventListener("click",copyClick);doc.body.append(button,copyButton);
 return ()=>{disposed=true;closeFallback();button.removeEventListener("click",click);copyButton.removeEventListener("click",copyClick);button.remove();copyButton.remove();};
}
