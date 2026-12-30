import assert from 'node:assert/strict';
import {runMotion} from '../tools/world_motion_schedule.mjs';
async function simulated(cost,durationMs=5000){
 let t=0;const angles=[];const times=[];
 const report=await runMotion(async k=>{angles.push(k);times.push(t);t+=cost},{now:()=>t,wait:async ms=>{t+=ms;},durationMs});
 assert.equal(report.sent+report.skipped,report.scheduled);
 assert(angles.every((k,i)=>i===0||k>angles[i-1]));
 assert(times.every((x,i)=>i===0||x-times[i-1]>=cost-1e-8));
 assert.equal(report.scheduled,durationMs*60/1000);
 return report;
}
const fast=await simulated(3),slow=await simulated(40);
assert.equal(fast.sent,300);
assert.equal(fast.skipped,0);
assert(slow.sent<.8*slow.scheduled&&slow.skipped>0);
const long=await simulated(3,60000);
assert.equal(long.sent,3600);assert.equal(long.skipped,0);
console.log('60Hz workload schedule counts sent/skipped; slow dispatch cannot create bursts or claim equal load.');
