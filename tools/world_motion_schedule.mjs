// Fixed trusted input workload; no unbounded CDP queue or catch-up burst.
import {setTimeout as sleep} from 'node:timers/promises';
export async function runMotion(dispatch, {now=()=>performance.now(), wait=sleep, durationMs=5000, hz=60}={}){
  const scheduled=Math.round(durationMs*hz/1000),start=now(),period=1000/hz;
  let sent=0,skipped=0,maxDispatchDelayMs=0;
  for(let i=0;i<scheduled;){
    const due=start+i*period;
    if(now()<due)await wait(due-now());
    const actual=now();
    if(actual>=start+durationMs){skipped+=scheduled-i;break;}
    const slot=Math.floor((actual-start)/period+1e-9);
    if(slot>i){skipped+=slot-i;i=slot;continue;}
    // Timers may round fractional milliseconds down. Never send early.
    if(actual<due){await wait(Math.max(1,due-actual));continue;}
    maxDispatchDelayMs=Math.max(maxDispatchDelayMs,actual-due);
    await dispatch(i/scheduled*2*Math.PI);
    sent++;i++;
  }
  await wait(Math.max(0,start+durationMs-now()));
  return {scheduled,sent,skipped,maxDispatchDelayMs};
}
