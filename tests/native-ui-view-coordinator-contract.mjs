// Executable reference protocol with real optional arbiter and mock
// transactional owners. NOT the current renderer or actual owner wiring.
// Real owners still need prepare/commit/hold ports before adoption.
import assert from "node:assert/strict";
import {createNativeUiArbiter} from "../labs/world/native-ui-bridge.js";
function owner(kind,trace){
 const draft=Object.freeze({id:"memory-only",title:"draft stays mounted"});
 const x={kind,draft,locked:false,failed:false,prepared:false,committed:false,refuse:null,guideRequests:0,guideStaged:false,writes:0,closes:0};
 x.quiesceCommitted=()=>{trace.push(kind+":quiesce");return x.refuse!=="quiesce";};
 x.canSuspend=()=>{trace.push(kind+":preflight");return x.refuse!=="preflight";};
 x.suspendView=()=>{trace.push(kind+":suspend");if(x.refuse==="suspend")return false;x.locked=true;return true;};
 x.layoutLocked=()=>{trace.push(kind+":layout");if(x.refuse==="layout")throw Error("layout failure");return x.locked;};
 x.prepareResumeAfterGuard=()=>{trace.push(kind+":prepare");if(x.refuse==="prepare")return false;assert(x.locked);x.prepared=true;if(kind==="daily")x.guideStaged=true;return true;};
 x.readyToCommit=()=>x.locked&&x.prepared&&!x.failed;
 // Pure synchronous state publication. No DOM focus, callback, guide
 // frame scheduling, storage, or input dispatch may run in this method.
 x.commitPrepared=()=>{trace.push(kind+":commit");if(x.refuse==="commit")throw Error("commit failure");assert(x.readyToCommit());x.locked=false;x.committed=true;return true;};
 x.holdFailed=()=>{trace.push(kind+":hold");x.locked=true;x.failed=true;x.guideStaged=false;};
 x.flushGuideAfterRelease=()=>{if(x.guideStaged){assert(!x.locked&&!x.failed);x.guideStaged=false;x.guideRequests++;}};
 return x;
}
function fixture(order=["daily","mail"]){
 let e=1,geo="old",d=false,m=false;const trace=[],micros=[];
 const arb=createNativeUiArbiter({clock:()=>e,reduce:{matches:false},releaseWorldInput:k=>trace.push("release:"+k),resumeWorldPointer:()=>trace.push("resume:"+geo),report:()=>{},queueMicro:fn=>micros.push(fn),viewSuspension:true,eventClock:()=>e});
 arb.attach(()=>d,()=>m);const daily=owner("daily",trace),mail=owner("mail",trace),owners=order.map(k=>k==="daily"?daily:mail),p=arb.viewSuspension;
 const host={neutral:false,failed:false,complete:false,epoch:null};
 function fail(epoch){host.neutral=true;host.failed=true;p.failLocked(epoch);for(const o of owners)try{o.holdFailed(epoch);}catch{}return false;}
 function begin(epoch){
  // Quiesce real owners first, then drain arbiter under OLD geometry.
  // No lock, layout or state publication on a preflight refusal.
  try{
   for(const o of owners)if(!o.quiesceCommitted(epoch))return false;
   if(!p.quiesceCommitted(epoch))return false;
   for(const o of owners)if(!o.canSuspend(epoch))return false;
   if(!p.suspendView(epoch))return false;
  }catch{return false;}
  host.epoch=epoch;host.neutral=true;
  // First lock the upstream arbiter. After this point, any false/throw is
  // terminal HOLD, including a later owner which never actually suspended.
  try{for(const o of owners)if(!o.suspendView(epoch))return fail(epoch);for(const o of owners)if(!o.layoutLocked(epoch))return fail(epoch);}
  catch{return fail(epoch);}
  geo="new";return true;
 }
 function finish(epoch,guard){
  if(host.failed||host.epoch!==epoch||!host.neutral||guard!==true)return host.epoch===epoch?fail(epoch):false;
  try{
   for(const o of owners){assert(arb.blocked());if(!o.prepareResumeAfterGuard(epoch))return fail(epoch);assert.equal(daily.guideRequests,0);}
   if(!owners.every(o=>o.readyToCommit(epoch)))return fail(epoch);
   // Commit methods must be non-reentrant and have no callbacks. Arbiter
   // remains locked until ALL owners commit. Failure re-holds both.
   for(const o of owners){assert(arb.blocked());if(!o.commitPrepared(epoch))return fail(epoch);assert.equal(daily.guideRequests,0);}
   if(!p.resumeAfterGuard(epoch))return fail(epoch);
  }catch{return fail(epoch);}
  // No callbacks after arbiter release in the failure-sensitive transaction;
  // the caller may schedule the staged guide on a subsequent shared frame
  // only after observing this successful return.
  host.neutral=false;host.complete=true;return true;
 }
 function priorAcceptedClose(){const token=p.inputAuthority();assert(arb.request("dailyDive",token));d=true;arb.opened("dailyDive",token);arb.resume(21,321,token);d=false;arb.scheduleReconcile(token);}
 return {arb,p,host,daily,mail,trace,begin,finish,priorAcceptedClose,flushOld:()=>{for(const f of micros.splice(0))f();},setTime:n=>e=n};
}
function held(f,draft){
 assert(f.arb.blocked()&&f.p.snapshot().locked&&f.p.snapshot().failed);
 assert(f.host.neutral&&f.host.failed&&!f.host.complete);
 assert(f.daily.locked&&f.daily.failed&&f.mail.locked&&f.mail.failed);
 assert.equal(f.mail.draft,draft);assert.equal(f.mail.writes,0);assert.equal(f.mail.closes,0);assert.equal(f.daily.guideRequests,0);
 assert.equal(f.p.inputAuthority(),null);
}
// Both original owner quiesce calls precede arbiter old-geometry drain,
// preflight refuses without actual owner/arbiter lock or layout.
{
 const f=fixture();f.priorAcceptedClose();f.mail.refuse="preflight";assert(!f.begin(1));
 assert.deepEqual(f.trace.slice(-5),["daily:quiesce","mail:quiesce","resume:old","daily:preflight","mail:preflight"]);
 assert(!f.daily.locked&&!f.mail.locked&&!f.p.snapshot().locked&&!f.host.neutral);f.flushOld();assert.equal(f.trace.filter(x=>x==="resume:old").length,1);
}
// First owner suspended; second refuses. Hold all direct events and
// arbiter/native input even though second never reached suspend success.
{
 const f=fixture(),draft=f.mail.draft;f.mail.refuse="suspend";assert(!f.begin(1));held(f,draft);assert(!f.finish(1,true));
}
{
 const f=fixture(),draft=f.mail.draft;f.mail.refuse="layout";assert(!f.begin(1));held(f,draft);
}
// First owner succeeds in PREPARE (Daily guide staged, not scheduled);
// second fails. No partial focus/control/guide/world state publication.
{
 const f=fixture(),draft=f.mail.draft;assert(f.begin(1));f.mail.refuse="prepare";assert(!f.finish(1,true));assert(f.daily.prepared);held(f,draft);assert(!f.daily.guideStaged);
}
{
 const f=fixture(["mail","daily"]),draft=f.mail.draft;assert(f.begin(1));f.daily.refuse="prepare";assert(!f.finish(1,true));assert(f.mail.prepared);held(f,draft);
}
// A later pure commit error, even after first commit, retains terminal
// suspension. No side-effecting callback may run in commitPrepared.
{
 const f=fixture(),draft=f.mail.draft;assert(f.begin(1));f.mail.refuse="commit";assert(!f.finish(1,true));assert(f.daily.committed);held(f,draft);
}
{
 const f=fixture(),draft=f.mail.draft;assert(f.begin(1));assert(!f.finish(1,false));held(f,draft);
}
// Successful publication: arbiter remains locked until BOTH owners commit;
// guide only becomes eligible afterward, no interleaved world action.
{
 const f=fixture();assert(f.begin(1));f.setTime(5);assert(f.finish(1,true));assert(f.host.complete&&!f.host.neutral);assert(!f.arb.blocked());assert(!f.daily.locked&&!f.mail.locked);assert.equal(f.daily.guideRequests,0);assert(f.daily.guideStaged);f.daily.flushGuideAfterRelease();assert.equal(f.daily.guideRequests,1);
}
console.log("PASS optional mock host transaction contract: old drain, all preflight, terminal hold after first suspend/prepare/commit when later owner fails, no guide/world release until both succeed; actual owner adapter still HOLD");
