import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createFrameProfile} from '../labs/world/performance-profile.js';
import {attributeReturn,clockOffsetBounds} from '../tools/world_lifecycle_attribution.mjs';
// An actually visible navigation has no visibilitychange event. The startup
// trigger is profiler creation, not a fabricated visibility event.
{
 let time=0;const visible=createFrameProfile({now:()=>time});
 const pending=visible.lifecycleReport().pending;
 assert.equal(pending.generation,1);assert.equal(pending.kind,'startup');
 assert.equal(pending.cause,'initial-visible');assert.equal(pending.triggerMs,0);
 assert.equal(pending.visibilityHandlerMs,null);assert.equal(pending.imageDecodeInFlightAtTrigger,0);
 assert.equal(pending.imageDecodeInFlightAtVisibility,null);
 visible.visibility(false,1);assert.equal(visible.lifecycleReport().generation,1);
 time=5;visible.resumeMark('runtimeStartMs');time=10;visible.resumeMark('rafStartMs');
 time=11;const generation=visible.resumePaintStart();time=13;visible.resumePaintEnd(generation);
 time=14;visible.resumeReady(generation,1);visible.frame(10,10,14);
 time=15;visible.visibility(false);assert.equal(visible.lifecycleReport().generation,1);
 const startup=visible.lifecycleReport().records.at(-1);
 assert.equal(startup.status,'ready');assert.equal(startup.triggerMs,0);assert.equal(startup.visibilityHandlerMs,null);
 assert.equal(startup.drawCompletedMs,13);assert.equal(startup.readyMs,14);
 time=20;visible.visibility(true);time=40;visible.visibility(false);
 const returned=visible.lifecycleReport().pending;
 assert.equal(returned.generation,2);assert.equal(returned.kind,'return');assert.equal(returned.cause,'visibilitychange');
 assert.equal(returned.triggerMs,40);assert.equal(returned.visibilityHandlerMs,40);
}
{
 let time=0;const cancelled=createFrameProfile({now:()=>time});
 time=5;cancelled.visibility(true);
 const first=cancelled.lifecycleReport().records.at(-1);
 assert.equal(first.generation,1);assert.equal(first.status,'hidden');assert.equal(first.drawCompletedMs,null);
 time=10;cancelled.visibility(false);assert.equal(cancelled.lifecycleReport().pending.generation,2);
 assert.equal(cancelled.lifecycleReport().pending.kind,'startup');
 assert.equal(cancelled.lifecycleReport().pending.cause,'visibilitychange');
 cancelled.resumeReady(1,99);assert.equal(cancelled.lifecycleReport().pending.generation,2);
 cancelled.cancelLifecycle('draw-error');assert.equal(cancelled.lifecycleReport().records.at(-1).readyMs,null);
}
let t=0;
const p=createFrameProfile({now:()=>t,hidden:true});
const at=(value,fn)=>{t=value;return fn();};
at(100,()=>p.visibility(false));
const dec=at(101,()=>p.imageDecodeStart());
const startupGen=p.lifecycleReport().pending.generation;
at(102,()=>p.visibility(true));
assert.equal(p.lifecycleReport().records.at(-1).status,'hidden');
assert.equal(p.lifecycleReport().records.at(-1).generation,startupGen);
at(200,()=>p.visibility(false));
assert.equal(p.lifecycleReport().pending.imageDecodeInFlightAtVisibility,1);
assert.equal(p.lifecycleReport().pending.imageDecodeInFlightAtTrigger,1);
assert.equal(p.lifecycleReport().pending.cause,'visibilitychange');
at(201,()=>p.imageDecodeEnd(dec));
at(202,()=>p.resumeMark('runtimeStartMs'));
const resize=at(203,()=>p.resumeResizeStart());
at(208,()=>p.resumeResizeEnd(resize,true));
at(220,()=>p.resumeMark('rafStartMs'));
at(221,()=>p.beginFrame());
const gen=at(223,()=>p.resumePaintStart());
at(229,()=>p.cacheBuild(4));
at(230,()=>p.resumePaintEnd(gen));
at(231,()=>p.resumeReady(startupGen,999)); // stale, ignored
assert.equal(p.lifecycleReport().pending.generation,gen);
at(232,()=>p.resumeReady(gen,1));
at(233,()=>p.frame(220,220,233,{queue:3,render:10}));
const row=p.lifecycleReport().records.at(-1);
assert.equal(row.kind,'startup');
assert.equal(row.resizeTotalMs,5);assert.equal(row.cacheBuildAttempts,1);assert.equal(row.cacheBuildInclusiveMs,4);
assert.equal(row.imageDecodeStarts,0);assert.equal(row.imageDecodeCompletions,1);assert.equal(row.imageDecodeCompletedInclusiveMs,100);
assert.equal(row.drawCompletedMs,230);assert.equal(row.readyMs,232);assert.equal(row.frame,1);
assert.equal(p.lifecycleReport().pending,null);

at(300,()=>p.visibility(true));
at(400,()=>p.visibility(false));
at(402,()=>p.resumeMark('runtimeStartMs'));
at(420,()=>p.resumeMark('rafStartMs'));
const ret=at(424,()=>p.resumePaintStart());
at(430,()=>p.resumePaintEnd(ret));
at(431,()=>p.resumeReady(ret,2));
const completed=p.lifecycleReport().records.at(-1);
assert.equal(completed.kind,'return');
assert.equal(completed.hiddenAtMs,300);assert.equal(completed.parkedVisibilityDurationMs,100);
assert.equal(completed.previousSuccessfulReadyMs,232);assert.equal(completed.previousReadyFrame,1);
const result=attributeReturn(completed,{hostActivationStartMs:1396,hostActivationAckMs:1406,hostObservedReadyMs:1435,clockProbes:[
 {hostStartMs:1000,pageMs:1,hostEndMs:1002},
 {hostStartMs:1500,pageMs:500,hostEndMs:1501},
]});
assert.deepEqual(result.clockOffsetBoundsMs,[999,1002]);
assert.deepEqual(result.activationToVisibilityBoundsMs,[3,6]);
assert.deepEqual(result.readyToObservedReadyBoundsMs,[2,5]);
assert.equal(result.pageVisibilityToCompletedDrawMs,30);
assert.equal(result.pageRuntimeStartToRafMs,18);
assert.equal(result.pageRenderCpuMs,6);
assert.equal(result.activationAckMs,10);
assert.equal(clockOffsetBounds([{hostStartMs:0,pageMs:3,hostEndMs:0},{hostStartMs:30,pageMs:3,hostEndMs:30}]),null);
assert.equal(attributeReturn(completed,{hostActivationStartMs:1396,hostActivationAckMs:1406,hostObservedReadyMs:1435,clockProbes:[]}).activationToVisibilityBoundsMs,null);
assert.throws(()=>attributeReturn({...completed,rafStartMs:null},{hostActivationStartMs:0,hostActivationAckMs:0,hostObservedReadyMs:0,clockProbes:[]}));
for(let i=0;i<70;i++){p.visibility(true,500+i*2);p.visibility(false,501+i*2);}
p.visibility(true,700);
const bounded=p.lifecycleReport();
assert.equal(bounded.records.length,64);assert(bounded.droppedOldest>0);
const previous=bounded.generation;
at(701,()=>p.visibility(false));
at(702,()=>p.pause());
assert.equal(p.lifecycleReport().records.at(-1).status,'paused');
at(703,()=>p.reset());
assert.equal(p.lifecycleReport().records.length,0);assert.equal(p.lifecycleReport().generation,previous+1);
p.resume();p.visibility(true,704);p.visibility(false,705);
assert.equal(p.lifecycleReport().pending.generation,previous+2);
p.cancelLifecycle('draw-error');
assert.equal(p.lifecycleReport().records.at(-1).status,'draw-error');assert.equal(p.lifecycleReport().records.at(-1).readyMs,null);
console.log('Deterministic lifecycle telemetry generation, cancellation, bounds, clock brackets, CPU-not-presentation distinctions: PASS');
const entry=spawnSync(process.execPath,['tests/world-entry-lifecycle.mjs'],{
 stdio:'inherit',env:{...process.env,WORLD_PROFILE_FIXTURE:'1',WORLD_PROFILE_INITIAL_VISIBLE:'0'}});
assert.equal(entry.status,0,'Opt-in hidden-start actual world entry mock failed');
const visibleEntry=spawnSync(process.execPath,['tests/world-entry-lifecycle.mjs'],{
 stdio:'inherit',env:{...process.env,WORLD_PROFILE_FIXTURE:'1',WORLD_PROFILE_INITIAL_VISIBLE:'1'}});
assert.equal(visibleEntry.status,0,'Opt-in initially-visible actual world entry mock failed');
