// Optional bounded wall-time attribution for real original room owners.
// No timers, scheduling, readbacks or source snapshots are added.
const F=Object.freeze;
const valid=["advance","snapshot","validation"];
export function createNativeOwnerCpuProfile({owners,now=()=>performance.now(),sampleEvery=16,limit=128}={}){
 if(!Array.isArray(owners)||owners.length<1||owners.length>48||new Set(owners).size!==owners.length||!owners.every(x=>typeof x==="string"&&x.length>0&&x.length<=100)||!Number.isSafeInteger(sampleEvery)||sampleEvery<4||sampleEvery>64||!Number.isSafeInteger(limit)||limit<16||limit>256||typeof now!=="function")throw Error("Invalid bounded owner CPU profile");
 const rows=new Map();
 for(const phase of valid)for(const owner of owners)rows.set(phase+"\0"+owner,{phase,owner,n:0,next:0,values:new Float64Array(limit)});
 for(const phase of ["compose","submit"])rows.set(phase+"\0scene",{phase,owner:"scene",n:0,next:0,values:new Float64Array(limit)});
 let rejected=0;
 function sample(i){return Number.isSafeInteger(i)&&i>0&&i%sampleEvery===1;}
 function start(enabled){if(!enabled)return null;const t=now();return Number.isFinite(t)?t:null;}
 function record(phase,owner,startAt){
  if(startAt==null)return;
  const row=rows.get(phase+"\0"+owner),duration=now()-startAt;
  if(!row||!Number.isFinite(duration)||duration<0){rejected++;return;}
  row.values[row.next]=duration;row.next=(row.next+1)%limit;row.n++;
 }
 function dist(row){const n=Math.min(row.n,limit),v=Array.from(row.values.subarray(0,n)).sort((a,b)=>a-b),p=q=>n?v[Math.min(n-1,Math.ceil(q*n)-1)]:null;return F({count:n,totalObserved:row.n,p50:p(.50),p95:p(.95),p99:p(.99),worst:n?v[n-1]:null});}
 function snapshot(){const phases={};for(const row of rows.values()){(phases[row.phase]??={})[row.owner]=dist(row);}for(const p of Object.values(phases))F(p);return F({schema:"realm-native-owner-cpu-v1",scope:"Sampled monotonic JavaScript wall time per actual owner call; includes synchronous browser/driver waits. Not GPU elapsed, scanout, or physical FPS. Independent phase samples, percentiles not additive.",sampleEvery,historyPerOwnerPhase:limit,ownerCount:owners.length,rejected,phases:F(phases)});}
 return F({sample,start,record,snapshot});
}
