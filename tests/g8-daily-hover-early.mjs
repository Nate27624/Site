import assert from "node:assert/strict";
import {createWorldFrameQueue} from "../labs/world/frame-queue.js";
import {createNativeFrameScheduler} from "../labs/world/native-frame-lifecycle.js";

const q=createWorldFrameQueue(e=>{throw e;});
let time=0,callback=null,hidden=false,events=[],needAdvance=true,draws=0;
const pending=q.requestDeadline(()=>events.push("canceled"),10);
q.cancel(pending);
q.requestDeadline(()=>{events.push("accepted");q.request(()=>events.push("new-guide"));},20);
q.request(()=>events.push("old-guide"));
assert.equal(q.size,2);assert.equal(q.deadlineDue(19),false);assert.equal(q.deadlineDue(20),true);
const s=createNativeFrameScheduler({
 hidden:()=>hidden,request:fn=>{callback=fn;return 1;},cancel:()=>{callback=null;},
 canAdvance:()=>needAdvance,now:()=>time,stepMs:10,maxDelta:50,
 advance:()=>events.push("advance"),finishAdvance:()=>events.push("capture"),
 preService:ms=>q.flushDeadlines(ms),service:ms=>q.flush(ms),hasWork:()=>q.size>0,
 draw:()=>{events.push("draw");draws++;return true;},
 onError:e=>{throw e;}
});
function tick(t){time=t;const c=callback;assert(c);callback=null;c(t);}
s.wake();tick(0);
assert.deepEqual(events,["old-guide"]);assert.equal(q.size,1);events=[];
tick(10);
assert.deepEqual(events,["advance","capture","draw"]);assert.equal(q.size,1);events=[];
tick(20);
assert.deepEqual(events,["accepted","advance","capture","new-guide","draw"]);
assert.equal(q.size,0);assert.equal(q.deadlineDue(Infinity),false);assert.equal(draws,2);events=[];
const hide=q.requestDeadline(()=>events.push("stale"),30);
q.cancel(hide);hidden=true;tick(30);
assert.deepEqual(events,[]);assert.equal(q.size,0);
assert.equal(s.snapshot().hiddenCallbacks,1);
const thrown=[];const z=createWorldFrameQueue(e=>thrown.push(e.message));
let repeat=0;z.requestDeadline(()=>{repeat++;z.requestDeadline(()=>repeat++,1)},1);z.flushDeadlines(1);assert.equal(repeat,1);assert.equal(z.size,1);z.flushDeadlines(1);assert.equal(repeat,2);assert.equal(z.size,0);
assert.throws(()=>z.requestDeadline(()=>{},Infinity),/Invalid/);
console.log("deadline exact due/cancel/hidden; ordinary guide remains post-capture");
