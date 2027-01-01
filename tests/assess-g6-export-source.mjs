import assert from 'node:assert/strict';
import {assessProfile} from '../tools/assess-g6-export.mjs';
import {createNativeProfiler} from '../labs/world/native-frame-lifecycle.js';
import {createNativeTabCohortProfile} from '../labs/world/native-tab-cohort-profile.js';
import {createNativeEventProfiler} from '../labs/world/native-event-profiler.js';
const seal={
 rendererCommit:'4912ce6da2e8f4c931facf7c3e6b469d33fa7a5e',seatSourceCommit:'98c9ec90f6bf28e844e3f964dfa006e5f1da17c2',
 buildCommit:'7828befd3f7a7a09ef71d52bc876b0c5a534ff2b',buildTree:'418bd25e62fb04d57046991e2022e28298cb1d8b',
 entryRevision:'private-normal-full54-packed-sky-regressions-seats-cursor-ui-tab-cohort-2027-01-01',
 worldMapSHA256:'2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0',artManifestSHA256:'2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630',
 packedSkySidecarSHA256:'4aa0955c27a62cfa57c84e757817df393da9989c73270ac3c7003ac070d2dc7a',packedSkyRawSHA256:'f93164eb5ae3aafa61bd492afa0527fb92bf7f4fe57f895de54d64567a203ac2'
};
let t=1000;
const profiler=createNativeProfiler({now:()=>t});
profiler.submitted();
for(let i=0;i<240;i++){t+=16.7;profiler.record({gap:16.7,work:3,steps:1,drew:true,attempted:true});profiler.submitted();}
profiler.visibility(true);t+=1000;profiler.visibility(false);t+=19;profiler.submitted();
const events=createNativeEventProfiler({now:()=>t,revision:()=>12});
const event=events.begin('dailyDive','open',t-5,'hover',t-3,'source-handler');events.accept(event,12);t+=13;events.submit([event],13);
// Real cohort source over deliberately synthetic in-memory transport/clock.
// This exercises the export shape and receipts, not actual browser visibility.
const channels=[],pending=[],docs=[],tabs=[];
const key=seal.rendererCommit+'-'+seal.buildCommit+'-'+seal.entryRevision+'-'+seal.artManifestSHA256;
let nextId=0,deadline;
const makeId=()=> (++nextId).toString(16).padStart(32,'0');
const counterKeys=['requested','callbacks','simulated','schedulerSubmitted','hiddenCallbacks','submitted','updateCount','bootCount','recoveryCount','gpuFrames','gpuCalls','gpuUploads'];
function pump(){while(pending.length)pending.shift()();}
function makeChannel(name){
 const c={name,listener:null,addEventListener(_,f){c.listener=f;},removeEventListener(){c.listener=null;},close(){c.listener=null;},
 postMessage(v){for(const other of channels)if(other!==c&&other.name===name)pending.push(()=>other.listener?.({data:structuredClone(v)}));}};
 channels.push(c);return c;
}
for(let i=0;i<10;i++){
 const doc=new EventTarget();doc.hidden=false;docs.push(doc);
 const counters=Object.fromEntries(counterKeys.map(k=>[k,5]));
 const read=()=>({hidden:doc.hidden,pending:false,targetsParked:doc.hidden,status:'ready',counters});
 const tab=createNativeTabCohortProfile({doc,win:new EventTarget(),buildKey:key,read,makeChannel,makeId,now:()=>t,wallNow:()=>t+100000,timer:f=>(deadline=f,1),cancelTimer:()=>{}});
 tabs.push(tab);pump();tab.transition('draw',read());pump();
 if(i){doc.hidden=true;tab.transition('parked',read());pump();}
}
const census=tabs[0].census();pump();t+=750;deadline();await census;
const baseline={schema:'realm-native-profile-v3',sourceSeal:seal,device:{visibility:'visible',userAgent:'Windows NT Chrome/151.0',gpuWitness:{renderer:'Intel Example',vendor:'Intel',physicalCandidate:true,correctnessOnly:false,reason:null}},authority:{status:'ready',blocked:false,inputLocked:false},profiler:profiler.snapshot(),eventProfile:events.snapshot(),entryBoot:{visibleToFirstSubmissionWallMs:450},tabCohort:tabs[0].snapshot()};
let got=assessProfile(baseline);
assert.equal(got.status,'diagnostic');assert.equal(got.sealMatches,true);assert.equal(got.tabCohort.status,'within-target');assert.equal(got.tabCohort.parkedZeroWork,9);assert.equal(got.callbackGap.status,'within-target');assert.equal(got.returnToFirstSubmission.status,'within-target');assert.equal(got.interactions.dailyDive.status,'within-target');assert.equal(got.interactions.mailbox.status,'unknown');assert.equal(got.physicalWindows60FPS,false);assert.equal(got.releaseQualified,false);
function mutate(fn){const p=structuredClone(baseline);fn(p);return assessProfile(p);}
assert.equal(mutate(p=>p.sourceSeal.buildCommit='wrong').status,'wrong-build');
assert.equal(mutate(p=>p.device.gpuWitness.renderer='SwiftShader').status,'software-or-unknown-device');
assert.equal(mutate(p=>p.device.gpuWitness.reason='not verified').status,'software-or-unknown-device');
assert.equal(mutate(p=>p.authority.status='failed').status,'not-ready');
assert.equal(mutate(p=>p.profiler.callbackGapMs.count=1).callbackGap.status,'unknown');
assert.equal(mutate(p=>p.profiler.callbackGapMs.worst=149.6).callbackGap.status,'miss');
assert.equal(mutate(p=>p.profiler.callbackGapMs.p95=2).callbackGap.status,'invalid');
assert.equal(mutate(p=>p.profiler.returnToFirstSubmissionMs.worst=325).returnToFirstSubmission.status,'miss');
assert.equal(mutate(p=>p.tabCohort.lastCensus.rows[1].sample.counters.gpuFrames++).tabCohort.status,'invalid');
assert.equal(mutate(p=>p.tabCohort.lastCensus.rows[1].hiddenWorkDelta.gpuFrames++).tabCohort.status,'invalid');
assert.equal(mutate(p=>p.tabCohort.lastCensus.rows[1].tabId=p.tabCohort.tabId).tabCohort.status,'invalid');
assert.equal(mutate(p=>p.tabCohort.lastCensus.unknownPeerIds.push('f'.repeat(32))).tabCohort.status,'unknown');
assert.equal(mutate(p=>p.tabCohort.lastCensus.reason='send-failed').tabCohort.status,'unknown');
assert.equal(mutate(p=>p.tabCohort.lastCensus=null).tabCohort.status,'unknown');
assert.equal(mutate(p=>p.eventProfile.samples[0].submitAt+=300).interactions.dailyDive.status,'miss');
assert.equal(mutate(p=>p.eventProfile.samples[0].receiptAt=null).interactions.dailyDive.status,'invalid');
assert.equal(mutate(p=>{p.releaseQualified=true;p.fullWorld=true;}).releaseQualified,false);
const successor=structuredClone(baseline);
Object.assign(successor.sourceSeal,{buildCommit:'607ee5a03b0454346e5adce69d3cf59b968f63d5',buildTree:'4eb9d0fb0820eb7d36d478295e0e3e1c5750be8c',entryRevision:'private-normal-full54-packed-sky-regressions-seats-cursor-ui-tab-cohort-bfcache-2027-01-01'});
assert.equal(assessProfile(successor).tabCohort.status,'invalid','Old cohort cannot count as new source');
successor.tabCohort.buildKey=successor.sourceSeal.rendererCommit+'-'+successor.sourceSeal.buildCommit+'-'+successor.sourceSeal.entryRevision+'-'+successor.sourceSeal.artManifestSHA256;
assert.equal(assessProfile(successor).exactBuild,successor.sourceSeal.buildCommit);
assert.equal(assessProfile(successor).tabCohort.status,'within-target');
assert.equal(assessProfile(successor).physicalWindows60FPS,false);
successor.sourceSeal.entryRevision=seal.entryRevision;
assert.equal(assessProfile(successor).status,'wrong-build','Crossed build/revision rejected');
for(const tab of tabs)tab.dispose();
console.log('Exact-build diagnostic assessment passed native producer shape and adverse/insufficient and mixed-build evidence checks; synthetic fixtures do not prove physical performance.');
