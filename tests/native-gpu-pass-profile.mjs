import assert from "node:assert/strict";
import {createNativeGpuElapsedProfiler} from "../labs/world/native-gpu-elapsed-profile.js";
function fake(){
 let current=null,disjoint=false,lost=false,hidden=false,begins=0,ends=0,deletes=0,reads=0,availableReads=0,foreign=null;
 const ext={TIME_ELAPSED_EXT:1,QUERY_COUNTER_BITS_EXT:2,GPU_DISJOINT_EXT:3};
 const gl={CURRENT_QUERY:4,QUERY_RESULT_AVAILABLE:5,QUERY_RESULT:6,getExtension:n=>n==="EXT_disjoint_timer_query_webgl2"?ext:null,getQuery:(a,b)=>b===2?64:current,getParameter:()=>disjoint,createQuery:()=>({ended:false,poll:false}),beginQuery:(k,q)=>{assert.equal(current,null);current=q;begins++;},endQuery:()=>{assert.ok(current);current.ended=true;current=null;ends++;},getQueryParameter:(q,k)=>{assert.equal(q.ended,true);if(k===5){availableReads++;q.poll=true;return true;}assert.ok(q.poll,"availability must precede result");reads++;return 1750000;},deleteQuery:q=>{assert.notEqual(q,current);deletes++;},isContextLost:()=>lost};
 return {gl,hidden:()=>hidden,foreign(){foreign={};current=foreign;},clearForeign(){assert.equal(current,foreign);current=null;},disjoint:v=>disjoint=v,lost:v=>lost=v,hide:v=>hidden=v,stats:()=>({begins,ends,deletes,reads,availableReads,current})};
}
const a=fake(),p=createNativeGpuElapsedProfiler(a.gl,{hidden:a.hidden,sampleEvery:1,pollEvery:1,passTiming:true,maxPending:3,historyPerLane:3});
function draw(p,ok=true,lanes=["actor","printer","world"]){const row=p.beginFrame(true,lanes);for(const k of ["actor","portal","printer","world"]){const q=p.beginPass(k);p.endPass(q);p.endPass(q);}p.finishFrame(row,ok);}
for(let i=0;i<25;i++)draw(p);
let q=p.snapshot();assert.equal(q.schema,"realm-native-gpu-elapsed-v2");assert.equal(a.stats().begins,25);assert.equal(a.stats().ends,25);assert.equal(q.wholeFrameGpuElapsedMs.count,3);assert.equal(q.passGpuElapsedMs.actor.count,3);assert.equal(q.passGpuElapsedMs.printer.p50,1.75);assert.equal(q.started.frame,5);assert.equal(q.started.portal,5);assert.equal(q.started.world,5);assert.equal(q.active,false);assert.ok(q.peakPending<=3);
a.foreign();let prior=a.stats();draw(p);assert.equal(a.stats().begins,prior.begins);assert.equal(a.stats().ends,prior.ends);assert.equal(p.snapshot().skipped.foreignQuery,1);a.clearForeign();
a.disjoint(true);draw(p);assert.ok(p.snapshot().disjointEvents>0);a.disjoint(false);
draw(p,false);assert.ok(p.snapshot().discarded.failed>0);
const before=a.stats().begins;const row=p.beginFrame(false,["actor"]);const x=p.beginPass("actor");if(x)p.finishFrame(row,true);else p.finishFrame(row,false);assert.ok(a.stats().begins>=before);assert.equal(p.snapshot().active,false);
a.hide(true);p.beginFrame(true,["actor"]);assert.equal(p.snapshot().parked,true);assert.equal(p.snapshot().pending,0);
a.hide(false);draw(p);a.lost(true);p.beginFrame(true,["actor"]);assert.equal(p.snapshot().status,"context-lost");assert.equal(p.snapshot().active,false);p.dispose();
const b=fake(),legacy=createNativeGpuElapsedProfiler(b.gl,{hidden:b.hidden,sampleEvery:1,pollEvery:1});for(let i=0;i<6;i++){const q=legacy.beginFrame(true);const pp=legacy.beginPortal();legacy.endPortal(pp);legacy.finishFrame(q,true);}let l=legacy.snapshot();assert.equal(l.schema,"realm-native-gpu-elapsed-v1");assert.equal(l.passGpuElapsedMs,undefined);assert.ok(l.wholeFrameGpuElapsedMs.count>0&&l.portalPreparationGpuElapsedMs.count>0);legacy.dispose();
const unsupported=fake();unsupported.gl.getExtension=()=>null;const u=createNativeGpuElapsedProfiler(unsupported.gl,{passTiming:true});assert.equal(u.snapshot().supported,false);assert.equal(u.beginFrame(true,["actor"]),null);assert.equal(unsupported.stats().begins,0);
console.log("bounded rotating GPU query lanes, no nested/foreign/false acceptance, legacy and unsupported passed");
