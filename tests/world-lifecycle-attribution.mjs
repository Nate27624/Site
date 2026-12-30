import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createFrameProfile} from '../labs/world/performance-profile.js';
import {attributeReturn,clockOffsetBounds} from '../tools/world_lifecycle_attribution.mjs';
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
 stdio:'inherit',env:{...process.env,WORLD_PROFILE_FIXTURE:'1'}});
assert.equal(entry.status,0,'Opt-in actual world entry mock failed');
