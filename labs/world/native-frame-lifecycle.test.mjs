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
