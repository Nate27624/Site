import assert from "node:assert/strict";
import {createVisibleGate,createNativeFrameScheduler} from "./native-frame-lifecycle.js";
class MockDocument extends EventTarget {
 constructor(hidden=false){super();this.hidden=hidden;}
 hide(){this.hidden=true;this.dispatchEvent(new Event("visibilitychange"))}
 show(){this.hidden=false;this.dispatchEvent(new Event("visibilitychange"))}
}
const microtask=()=>new Promise(resolve=>queueMicrotask(resolve));
{
 const doc=new MockDocument(true),gate=createVisibleGate(doc);
 let ready=0;
 const wait=async()=>{await gate.wait();ready++};
 const p=wait(),q=wait();await microtask();
 assert.equal(ready,0);assert.equal(gate.snapshot().waiting,2);
 doc.show();doc.hide();await microtask();assert.equal(ready,0);
 doc.show();await Promise.all([p,q]);assert.equal(ready,2);assert.equal(gate.snapshot().waiting,0);
}
let hidden=false,serial=0,frame=0,barrier=7,drawn=[],stops=0,error=null;
let pending=new Map(),obsolete=[];
const scheduler=createNativeFrameScheduler({
 hidden:()=>hidden,request:f=>{pending.set(++serial,f);return serial},
 cancel:i=>{if(pending.has(i))obsolete.push(pending.get(i));pending.delete(i)},
 advance:()=>frame++,draw:()=>{drawn.push(frame)},
 canAdvance:()=>frame<barrier,onStop:()=>stops++,onError:e=>error=e
});
function tick(ts){
 assert.equal(pending.size,1);
 const [id,callback]=pending.entries().next().value;pending.delete(id);callback(ts);
}
scheduler.dirty();scheduler.wake();assert.equal(pending.size,1);
assert.equal(scheduler.snapshot().submitted,0);
tick(0);assert.deepEqual(drawn,[0]);assert.equal(frame,0); // actual timestamp zero is fine
tick(50);assert.equal(frame,3);assert.deepEqual(drawn,[0,3]); // catch-up advances but only draws once
tick(100);assert.equal(frame,6);assert.deepEqual(drawn,[0,3,6]);
tick(150);assert.equal(frame,7);assert.deepEqual(drawn,[0,3,6,7]);
assert.equal(pending.size,0);assert.equal(stops,1);
assert.equal(scheduler.snapshot().simulated,7);assert.equal(scheduler.snapshot().submitted,4);
assert.equal(scheduler.snapshot().maxStepsPerCallback,3);
barrier=12;scheduler.wake();assert.equal(pending.size,1);
hidden=true;scheduler.park();assert.equal(pending.size,0);
scheduler.dirty();assert.equal(pending.size,0);assert.equal(frame,7);assert.equal(drawn.length,4);
hidden=false;scheduler.wake();assert.equal(pending.size,1);
obsolete.at(-1)(40000); // cancelled callback cannot take ownership of a newer request
assert.equal(frame,7);assert.equal(pending.size,1);
tick(50000);assert.equal(frame,7);assert.equal(drawn.at(-1),7); // no hidden time catch-up
tick(50050);assert.equal(frame,10);assert.equal(drawn.at(-1),10);
scheduler.block();scheduler.dirty();assert.equal(pending.size,0);
scheduler.unblock();assert.equal(pending.size,1);
tick(51000);assert.equal(frame,10);assert.equal(drawn.at(-1),10);
tick(51050);assert.equal(frame,12);assert.equal(pending.size,0);
assert.equal(error,null);assert.equal(scheduler.snapshot().rejectedCallbacks,1);
{
 let submitted=0,failed=false,f;
 const s=createNativeFrameScheduler({hidden:()=>false,request:fn=>(f=fn,1),cancel:()=>{},advance:()=>{},draw:()=>{throw Error("draw failed")},canAdvance:()=>false,onError:e=>{failed=e.message==="draw failed"}});
 s.dirty();f(0);assert.equal(failed,true);assert.equal(s.snapshot().submitted,submitted);assert.equal(s.snapshot().blocked,true);
}
console.log("PASS native visibility gate, scheduler catch-up, ready draw failure, barrier/park/context blocking");
{
 const {createNativeProfiler}=await import("./native-frame-lifecycle.js");
 let now=0;const profile=createNativeProfiler({now:()=>now,initiallyHidden:true,limit:3});
 now=1000;profile.visibility(false);now=1100;profile.submitted();
 assert.equal(profile.snapshot().startupFromFirstVisibleMs,100);
 for(const gap of [100,10,20,30,40])profile.record({gap,work:gap/10});
 assert.deepEqual(profile.snapshot().callbackGapMs,{count:3,p50:30,p95:40,p99:40,worst:40});
 assert.equal(profile.snapshot().callbackWorkMs.p50,3);
 profile.visibility(true);now=10000;profile.visibility(false);now=10023;profile.submitted();
 assert.equal(profile.snapshot().returnToFirstSubmissionMs.p95,23);
 assert.equal(profile.snapshot().returnsSeen,1);assert.equal(profile.snapshot().pendingReturn,false);
 console.log("PASS bounded opt-in profiler and visibility-return measurement");
}

{
 const {createNativeProfiler}=await import("./native-frame-lifecycle.js");
 let now=0,active=true,uiCalls=0,serial=0,frames=new Map();
 const profile=createNativeProfiler({now:()=>now,limit:32});
 const q=createNativeFrameScheduler({
  hidden:()=>false,request:fn=>{frames.set(++serial,fn);return serial;},cancel:id=>frames.delete(id),
  advance(){throw Error("Static guide must not advance world");},draw(){throw Error("Static guide must not draw GPU");},
  canAdvance:()=>false,hasWork:()=>active,service(){uiCalls++;now+=2;if(uiCalls===4)active=false;},
  now:()=>now,profile:sample=>profile.record(sample)
 });
 const tick=ts=>{now=ts;assert.equal(frames.size,1);const [id,fn]=frames.entries().next().value;frames.delete(id);fn(ts);};
 q.wake();for(const ts of [0,16,36,53])tick(ts);
 assert.equal(frames.size,0);assert.equal(q.snapshot().simulated,0);assert.equal(q.snapshot().submitted,0);
 let s=profile.snapshot();assert.deepEqual(s.callbackGapMs,{count:3,p50:17,p95:20,p99:20,worst:20});
 assert.deepEqual(s.uiOnlyCallbackGapMs,s.callbackGapMs);assert.equal(s.phaseCounts.uiOnlyCallbacks,4);
 assert.equal(s.phaseCounts.simulatedSteps,0);assert.equal(s.phaseCounts.successfulDrawCallbacks,0);assert.equal(s.uiServiceCpuMs.p95,2);assert.equal(s.renderAttemptCpuMs.count,0);
 active=true;q.wake();tick(10000);assert.equal(profile.snapshot().callbackGapMs.count,3); // true-idle gap excluded
 q.park();console.log("PASS shared UI-only callback cadence without world or GPU, true-idle reset");
}
{
 const {createNativeProfiler}=await import("./native-frame-lifecycle.js");
 let now=0,steps=0,serviceCalls=0,serial=0,frames=new Map();
 const profile=createNativeProfiler({now:()=>now,limit:32});
 const q=createNativeFrameScheduler({
  hidden:()=>false,request:fn=>{frames.set(++serial,fn);return serial;},cancel:id=>frames.delete(id),
  stepMs:10,maxDelta:50,advance(){steps++;now+=4;},draw(){now+=3;profile.submitted();return true;},
  canAdvance:()=>steps<2,hasWork:()=>false,service(){serviceCalls++;now+=2;},now:()=>now,profile:sample=>profile.record(sample)
 });
 const tick=ts=>{now=ts;assert.equal(frames.size,1);const [id,fn]=frames.entries().next().value;frames.delete(id);fn(ts);};
 q.dirty();tick(0);tick(25);assert.equal(frames.size,0);const s=profile.snapshot();
 assert.equal(steps,2);assert.equal(serviceCalls,2);assert.equal(q.snapshot().submitted,2);
 assert.deepEqual(s.phaseCounts,{simulatedSteps:2,simulationCallbacks:1,uiDemandCallbacks:0,uiOnlyCallbacks:0,renderAttempts:2,successfulDrawCallbacks:2,callbacksWithoutDraw:0});
 assert.deepEqual(s.callbackGapMs,{count:1,p50:25,p95:25,p99:25,worst:25});
 assert.deepEqual(s.successfulSubmissionGapMs,{count:1,p50:33,p95:33,p99:33,worst:33});
 assert.equal(s.simulationPhaseCpuMs.p95,8);assert.equal(s.uiServiceCpuMs.p95,2);assert.equal(s.renderAttemptCpuMs.p95,3);assert.equal(s.callbackWorkMs.p95,13);
 q.dirty();tick(10000);assert.equal(profile.snapshot().successfulSubmissionGapMs.count,1); // idle gap excluded
 console.log("PASS separate CPU simulation/UI-service/render and successful submission gap counts");
}
{
 const {createNativeProfiler}=await import("./native-frame-lifecycle.js");
 let now=5;const p=createNativeProfiler({now:()=>now});
 now=25;p.submitted();p.visibility(true);now=100;p.visibility(false);now=105;p.visibility(true);p.visibility(true);
 now=200;p.visibility(false);now=215;p.submitted();const s=p.snapshot();
 assert.equal(s.runtimeCreatedAtMs,5);assert.equal(s.runtimeFirstVisibleAtMs,5);assert.equal(s.firstSubmissionAtMs,25);
 assert.equal(s.returnAttempts,2);assert.equal(s.returnsSeen,2);assert.equal(s.returnCompleted,1);assert.equal(s.returnCanceled,1);assert.equal(s.pendingReturn,false);assert.equal(s.returnToFirstSubmissionMs.p95,15);
 assert.equal(s.successfulSubmissionGapMs.count,0);console.log("PASS return attempts/completed/canceled and hidden intervals excluded");
}
