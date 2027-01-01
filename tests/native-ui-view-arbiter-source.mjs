import assert from "node:assert/strict";
import {createNativeUiArbiter} from "../labs/world/native-ui-bridge.js";
function fixture(optional){
 let d=false,m=false,time=1,geometry="old",visual=0;const micros=[],trace=[];
 const arb=createNativeUiArbiter({clock:()=>++visual,reduce:{matches:false},releaseWorldInput:k=>trace.push(["release",k,geometry]),resumeWorldPointer:(x,y)=>trace.push(["resume",x,y,geometry]),report:e=>trace.push([e.type,e.kind,geometry]),queueMicro:fn=>micros.push(fn),eventClock:()=>time,viewSuspension:optional});
 arb.attach(()=>d,()=>m);
 const token=()=>arb.viewSuspension?.inputAuthority();
 function open(k){const t=token();assert(arb.request(k,t));if(k==="dailyDive")d=true;else m=true;arb.opened(k,t);return t;}
 return {arb,p:arb.viewSuspension,open,token,trace,micros,setDaily:v=>d=v,setMail:v=>m=v,geometry:v=>geometry=v,time:v=>time=v,flush:()=>{for(const f of micros.splice(0))f();}};
}
// Default original path unchanged: unversioned original callback and resume
// are allowed when no optional source authority selected.
{
 const f=fixture(false);assert.equal(f.p,undefined);f.open("dailyDive");f.arb.resume(10,12);f.setDaily(false);f.arb.scheduleReconcile();f.flush();
 assert.deepEqual(f.trace,[["release","dailyDive","old"],["opened","dailyDive","old"],["resume",10,12,"old"],["closed","dailyDive","old"]]);assert(!f.arb.blocked());
}
// Settle only accepted close and projected old resume under old view,
// revoke already queued microtask, lock both owner/access until guard.
{
 const f=fixture(true),p=f.p,old=f.open("dailyDive");f.arb.resume(21,321,old);assert.equal(p.readyForQuiesce(1),"defer");assert(!p.quiesceCommitted(1));f.setDaily(false);f.arb.scheduleReconcile(old);const nBefore=f.trace.length;assert.equal(p.readyForQuiesce(1),"ready");assert.equal(f.trace.length,nBefore);assert(p.snapshot().hasResume);
 assert(p.quiesceCommitted(1));assert.deepEqual(f.trace.at(-2),["resume",21,321,"old"]);assert.equal(p.snapshot().hasResume,false);assert.equal(p.snapshot().queued,false);
 assert(p.suspendView(1));assert(f.arb.blocked());assert(!f.arb.canOpen("mailbox"));assert.equal(p.inputAuthority(),null);assert(!f.arb.request("mailbox",old));assert(!f.arb.resume(99,99,old));
 const n=f.trace.length;f.geometry("new");f.flush();assert.equal(f.trace.length,n);assert(!p.resumeAfterGuard(2));f.time(10);assert(p.resumeAfterGuard(1));assert(!f.arb.blocked());
 const fresh=f.token();assert(fresh!==old);f.time(11);
 const event={type:"pointermove",isTrusted:true,timeStamp:11,movementX:2,movementY:0};
 assert(!p.admitInput(old,event));assert(!p.admitInput(fresh,{...event,timeStamp:9}));assert(!p.admitInput(fresh,{...event,timeStamp:10}));assert(!p.admitInput(fresh,{...event,movementX:0}));assert(!p.admitInput(fresh,{...event,isTrusted:false}));assert(p.admitInput(fresh,event));
 assert(!p.admitInput(fresh,{type:"click",isTrusted:true,timeStamp:9}));assert(p.admitInput(fresh,{type:"click",isTrusted:true,timeStamp:11}));
 f.open("dailyDive");assert(!f.arb.resume(77,77,old));f.arb.scheduleReconcile(old);f.flush();assert.equal(f.trace.filter(x=>x[0]==="resume").length,1);
 assert(!p.admitInput(fresh,event)); // no world motion while real modal owns input
 assert(p.quiesceCommitted(2));assert(p.suspendView(2));assert(f.arb.snapshot().guideOwnsAvatar);
 f.setDaily(false);f.arb.scheduleReconcile(fresh);assert(p.snapshot().failed);assert(!p.resumeAfterGuard(2));assert(f.arb.blocked());
}
// Unaccepted pending requests or a different actual modal cannot be drained.
{
 const f=fixture(true),p=f.p,t=f.token();assert(f.arb.request("mailbox",t));assert.equal(p.readyForQuiesce(1),"defer");assert(!p.quiesceCommitted(1));f.arb.failed("mailbox",t);assert(p.quiesceCommitted(1));f.setDaily(true);assert(!p.suspendView(1));assert(!p.quiesceCommitted(1));
}
console.log("PASS optional arbiter: old-geometry resume drain once, stale microtask/owner token rejected, fresh movement+timestamp capability, pending/unsolicited ownership held; default unchanged");
