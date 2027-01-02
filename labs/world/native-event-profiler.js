// Optional bounded event correlation. CPU source durations/RAF/submission only.
// No draft text, link, coordinates, DOM references, timers, or presentation claims.
const kinds=new Set(["dailyDive","mailbox","journal"]),actions=new Set(["open","close","toggle"]),modes=new Set(["mouse","touch","keyboard","hover","scene","pointer-exit","game-link","backdrop","escape","api","native","unknown"]);
const labels=new Set(["guide-open","guide-prewarm","hover-priority-task","hover-timer","hover-frame-due","show-modal","position-menu","splash-launch","close-modal","close-cleanup","legacy-notice","draft-refresh","draft-sync","draft-render","mailbox-show","action","library-advance","library-snapshot","compose","gpu-submit"]);
export function createNativeEventProfiler({now=()=>performance.now(),hidden=()=>false,revision=()=>null,admitted=()=>true,limit=64}={}){
 if(!Number.isSafeInteger(limit)||limit<1||limit>512)throw Error("Invalid event profiler capacity");
 let seq=0,index=0,completed=0,dropped=0,canceled=0,failed=0,invalid=0,rafSerial=0,lastRafAt=null;
 const pending=new Map(),owners=new WeakMap(),ring=[];
 const valid=()=>!hidden();
 const rowFor=token=>token&&owners.get(token);
 function stamp(token){return valid()&&(!token||rowFor(token))?now():null;}
 function finish(row,outcome){pending.delete(row.kind);owners.delete(row.token);const {token,...safe}=row;if(ring.length===limit)dropped++;ring[index]=Object.freeze({...safe,phases:Object.freeze(Object.fromEntries(Object.entries(row.phases).map(([k,v])=>[k,Object.freeze({...v})]))),outcome});index=(index+1)%limit;completed++;}
 function begin(kind,action,eventTime,mode,receipt,receiptSource='unknown'){
  if(!valid()||!admitted()||!kinds.has(kind)||!actions.has(action))return false;
  const at=now();if(pending.has(kind)){canceled++;finish(pending.get(kind),"superseded");}
  const received=Number.isFinite(receipt)&&receipt>=0&&receipt<=at?receipt:null;
  const timestamp=Number.isFinite(eventTime)&&eventTime>=0&&eventTime<=(received??at)&&(receipt==null||received!==null)?eventTime:null;
  if(eventTime!=null&&timestamp===null||receipt!=null&&received===null)invalid++;
  const token=Object.freeze({}),row={token,id:++seq,kind,action,mode:modes.has(mode)?mode:"unknown",eventAt:timestamp,receiptAt:received,receiptSource:received===null?'unknown':receiptSource==='runtime-handler'?'runtime-handler-proxy':receiptSource==='source-handler'?'source-handler-proxy':'unknown-proxy',beginAt:at,acceptedAt:null,acceptedRevision:null,lastCallbackSerialAtAcceptance:null,latestCallbackAtBegin:lastRafAt,rafAt:null,rafSerial:null,submitAt:null,submitRevision:null,phases:{}};pending.set(kind,row);owners.set(token,row);return token;
 }
 function phase(token,label,start){
  if(!valid()||!labels.has(label)||start===null||!Number.isFinite(start))return;
  const row=rowFor(token);if(!row||start<row.beginAt||(['compose','gpu-submit','library-advance','library-snapshot'].includes(label)&&row.acceptedAt===null))return;
  const duration=now()-start;if(!Number.isFinite(duration)||duration<0){invalid++;return;}
  let p=row.phases[label];if(!p)p=row.phases[label]={count:0,totalMs:0,maxMs:0};
  p.count++;p.totalMs+=duration;p.maxMs=Math.max(p.maxMs,duration);
 }
 function accept(token,acceptedRevision=revision()){
  if(!valid())return false;const row=rowFor(token);if(!row||row.acceptedAt!==null)return false;
  row.acceptedAt=now();row.lastCallbackSerialAtAcceptance=rafSerial;row.acceptedRevision=Number.isSafeInteger(acceptedRevision)?acceptedRevision:null;return true;
 }
 function abort(token,outcome="error"){const row=rowFor(token);if(!row)return;if(outcome==="error")failed++;else canceled++;finish(row,outcome==="error"?"error":"canceled");}
 function cancelAll(outcome='canceled'){for(const row of pending.values())abort(row.token,outcome);lastRafAt=null;}
 function raf(ts){if(!valid())return;rafSerial++;lastRafAt=now();for(const row of pending.values())if(row.rafAt===null){row.rafAt=lastRafAt;row.rafSerial=rafSerial;}}
 function capture(){return valid()?[...pending.values()].filter(r=>r.acceptedAt!==null).map(r=>r.token):[];}
 function submit(tokens,revision,scope='CPU-submit-proxy'){if(!valid())return;for(const token of tokens){const row=rowFor(token);if(row&&row.acceptedAt!==null&&(row.acceptedRevision===null||revision>=row.acceptedRevision)){row.submitAt=now();row.submitRevision=revision;row.submitScope=scope==='guarded-CPU-submit-proxy'?scope:'CPU-submit-proxy';finish(row,'submitted');}}}
 function closeTracker(kind){if(!kinds.has(kind))throw Error('Unknown close profile owner');const queue=[];let overflow=0;return Object.freeze({record(token){if(queue.length===8){abort(queue.shift(),'canceled');overflow++;}queue.push(token??null);},take(stillOpen){let token=null,known=false;if(overflow){overflow--;known=true;}else if(queue.length){token=queue.shift();known=true;}if(stillOpen){abort(token,'canceled');return {token:null,known:true};}return {token,known};},clear(){for(const token of queue)abort(token,'canceled');queue.length=0;overflow=0;}});}
 function snapshot(){return {scope:"Monotonic event receipt and synchronous CPU phase wall time; successful CPU submission only, not compositor/GPU/physical presentation",rafScope:"First visible runtime callback while an action is pending after begin; may precede acceptance. lastCallbackSerialAtAcceptance is the latest callback serial observed, not a postaccept callback.",limit,completed,dropped,canceled,failed,invalid,rafSerial,pending:[...pending.values()].map(r=>({id:r.id,kind:r.kind,action:r.action,acceptedRevision:r.acceptedRevision})),samples:[...ring.slice(ring.length===limit?index:0),...(ring.length===limit?ring.slice(0,index):[])]};}
 return Object.freeze({stamp,begin,phase,accept,abort,cancelAll,raf,capture,submit,closeTracker,snapshot,current:kind=>valid()?pending.get(kind)?.token:null,active:token=>valid()&&!!rowFor(token),action:token=>valid()?rowFor(token)?.action:null});
}
