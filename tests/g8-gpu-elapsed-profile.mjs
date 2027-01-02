import assert from "node:assert/strict";
import {createNativeGpuElapsedProfiler as make} from "../labs/world/native-gpu-elapsed-profile.js";
class GL{
 constructor({extension=true,bits=64}={}){
  this.ext=extension?{TIME_ELAPSED_EXT:0x88bf,QUERY_COUNTER_BITS_EXT:0x8864,GPU_DISJOINT_EXT:0x8fbb}:null;
  this.CURRENT_QUERY=0x8865;this.QUERY_RESULT_AVAILABLE=0x8867;this.QUERY_RESULT=0x8866;this.bits=bits;this.current=null;this.lost=false;this.disjoint=false;this.extensionCalls=0;this.created=[];this.deleted=[];this.results=0;this.availableCalls=0;this.beginCalls=0;this.endCalls=0;this.throwBegin=false;this.throwPoll=false;
 }
 getExtension(name){assert.equal(name,"EXT_disjoint_timer_query_webgl2");this.extensionCalls++;return this.ext}
 isContextLost(){return this.lost}
 getQuery(t,p){assert.equal(t,this.ext.TIME_ELAPSED_EXT);if(p===this.CURRENT_QUERY)return this.current;assert.equal(p,this.ext.QUERY_COUNTER_BITS_EXT);return this.bits}
 getParameter(p){assert.equal(p,this.ext.GPU_DISJOINT_EXT);const d=this.disjoint;this.disjoint=false;return d}
 createQuery(){const q={ended:false,available:false,checked:false,ns:12345678};this.created.push(q);return q}
 beginQuery(t,q){assert.equal(t,this.ext.TIME_ELAPSED_EXT);assert(!this.current&&!this.lost);this.beginCalls++;this.current=q;if(this.throwBegin)throw Error("injected begin failure")}
 endQuery(t){assert.equal(t,this.ext.TIME_ELAPSED_EXT);assert(this.current&&!this.lost);this.endCalls++;this.current.ended=true;this.current=null}
 getQueryParameter(q,p){assert(q.ended&&!this.deleted.includes(q));if(this.throwPoll)throw Error("injected poll failure");if(p===this.QUERY_RESULT_AVAILABLE){this.availableCalls++;q.checked=q.available;return q.available}assert.equal(p,this.QUERY_RESULT);assert(q.checked&&q.available);this.results++;return q.ns}
 deleteQuery(q){assert(!this.lost&&q!==this.current&&!this.deleted.includes(q));this.deleted.push(q)}
 finish(){throw Error("blocking finish forbidden")} flush(){throw Error("forced flush forbidden")} readPixels(){throw Error("readback forbidden")} getError(){throw Error("must not consume render guard")}
}
const opts={sampleEvery:1,pollEvery:1,maxPending:2,maxAgeDraws:3,historyPerLane:2};
const made=(g,hidden=()=>false)=>make(g,{...opts,hidden});
for(const g of [new GL({extension:false}),new GL({bits:0})]){
 const p=made(g);assert.equal(p.snapshot().supported,false);for(let i=0;i<30;i++)assert.equal(p.beginFrame(true),null);assert.equal(g.created.length,0);p.dispose();
}
{
 const g=new GL(),p=made(g);
 let r=p.beginFrame(true);assert(r&&r.mode==="frame");assert.equal(p.beginPortal(),null);p.finishFrame(r,true);assert.equal(p.snapshot().pending,1);
 g.created[0].available=true;g.created[0].ns=5000000000;
 r=p.beginFrame(true);assert(r&&r.mode==="portal");let q=p.beginPortal();assert(q===r);assert.equal(p.beginPortal(),null);p.endPortal(q);p.finishFrame(r,true);
 assert.equal(p.snapshot().wholeFrameGpuElapsedMs.p50,5000);assert.equal(p.snapshot().accepted.frame,1);
 g.created[1].available=true;g.created[1].ns=2100000;
 r=p.beginFrame(true);assert(r.mode==="frame");p.finishFrame(r,false);
 assert.equal(p.snapshot().portalPreparationGpuElapsedMs.p50,2.1);assert.equal(p.snapshot().discarded.failed,1);assert.equal(p.snapshot().pending,0);
 r=p.beginFrame(true);assert(r.mode==="portal");p.finishFrame(r,true);assert.equal(p.snapshot().discarded.missingPortal,1);
 assert.equal(g.beginCalls,g.endCalls);assert.equal(g.results,2);p.dispose();
}
{
 const g=new GL(),p=made(g);
 for(let i=0;i<2;i++)p.finishFrame(p.beginFrame(),true);
 assert.equal(p.snapshot().pending,2);
 let r=p.beginFrame();assert.equal(r,null);assert.equal(p.snapshot().skipped.capacity,1);assert.equal(g.results,0);
 r=p.beginFrame();assert(r);p.finishFrame(r,true);assert.equal(p.snapshot().discarded.expired,1);assert(p.snapshot().pending<=2);
 const old=p.snapshot().pending;g.disjoint=true;
 assert.equal(p.beginFrame(),null);assert.equal(p.snapshot().pending,0);assert.equal(p.snapshot().discarded.disjoint,old);assert.equal(g.results,0);
 assert.equal(p.snapshot().skipped.disjoint,1);p.dispose();
}
{
 const g=new GL();let h=false;const p=made(g,()=>h);
 let r=p.beginFrame();p.finishFrame(r,true);const calls=g.availableCalls;
 h=true;p.park();assert.equal(p.snapshot().pending,0);assert.equal(p.snapshot().discarded.hidden,1);assert.equal(p.snapshot().parked,true);
 for(let i=0;i<20;i++)assert.equal(p.beginFrame(),null);assert.equal(g.availableCalls,calls);assert.equal(p.snapshot().parks,1);
 h=false;r=p.beginFrame();assert(r);p.finishFrame(r,true);assert.equal(p.snapshot().parked,false);
 const pending=p.snapshot().pending;r=p.beginFrame();assert(r);g.lost=true;p.finishFrame(r,true);
 assert.equal(p.snapshot().status,"context-lost");assert.equal(p.snapshot().discarded.contextLost,pending+1);assert.equal(p.snapshot().pending,0);assert.equal(p.snapshot().active,false);p.dispose();
}
{
 const g=new GL(),p=made(g);const foreign={};g.current=foreign;assert.equal(p.beginFrame(),null);assert.equal(g.current,foreign);assert.equal(g.beginCalls,0);assert.equal(p.snapshot().skipped.foreignQuery,1);g.current=null;
 let r=p.beginFrame();p.finishFrame(r,true);g.created.at(-1).available=true;g.created.at(-1).ns=NaN;r=p.beginFrame();p.finishFrame(r,true);assert.equal(p.snapshot().discarded.invalid,1);assert.equal(p.snapshot().accepted.frame,0);p.dispose();
}
{
 const g=new GL(),p=made(g);for(const ms of [1,2,3,4]){const r=p.beginFrame();p.finishFrame(r,true);g.created.at(-1).available=true;g.created.at(-1).ns=ms*1e6}
 const r=p.beginFrame();p.finishFrame(r,false);assert.equal(p.snapshot().accepted.frame,4);assert.equal(p.snapshot().wholeFrameGpuElapsedMs.count,2);assert.equal(p.snapshot().wholeFrameGpuElapsedMs.p50,3);assert.equal(p.snapshot().wholeFrameGpuElapsedMs.worst,4);p.dispose();
}
{
 const g=new GL(),p=made(g);g.throwBegin=true;assert.equal(p.beginFrame(),null);assert.equal(g.current,null);assert.equal(p.snapshot().status,"disabled-after-error");assert.equal(g.results,0);assert.equal(p.beginFrame(),null);p.dispose();
}
{
 const g=new GL(),p=made(g);p.finishFrame(p.beginFrame(),true);g.throwPoll=true;assert.equal(p.beginFrame(),null);assert.equal(p.snapshot().status,"disabled-after-error");assert.equal(p.snapshot().pending,0);assert.equal(p.snapshot().discarded.error,1);p.dispose();
}
console.log("EXT disjoint timing bounded FIFO, exclusive intervals, >32-bit ns, real-result availability, failed/hidden/lost/fault/foreign cleanup and bounded quantiles GREEN");
