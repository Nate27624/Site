import assert from "node:assert/strict";
import {createNativeTabCohortProfile} from "../labs/world/native-tab-cohort-profile.js";
let now=1000,nextId=0,timers=new Map(),timerId=0,posts=0,dropSender=null;const bus=new Set();
const identity=()=>String(++nextId).padStart(32,"0");
class Channel extends EventTarget{
 constructor(name){super();this.name=name;this.closed=false;bus.add(this);}
 postMessage(value){assert(!this.closed);posts++;if(dropSender===value.sender&&value.kind==="census-response")return;for(const b of bus)if(b!==this&&b.name===this.name&&!b.closed)queueMicrotask(()=>{if(!b.closed)b.dispatchEvent(new MessageEvent("message",{data:structuredClone(value)}));});}
 close(){this.closed=true;bus.delete(this);}
}
const counters=()=>Object.fromEntries(["requested","callbacks","simulated","schedulerSubmitted","hiddenCallbacks","submitted","updateCount","bootCount","recoveryCount","gpuFrames","gpuCalls","gpuUploads"].map(k=>[k,k==="bootCount"?1:0]));
const flush=async()=>{for(let i=0;i<5;i++)await Promise.resolve();};
function peer(build="test-build"){const doc=new EventTarget(),win=new EventTarget();doc.hidden=false;
 let sample={hidden:false,pending:true,targetsParked:false,status:"ready",counters:counters()};
 const profile=createNativeTabCohortProfile({doc,win,buildKey:build,read:()=>sample,makeChannel:n=>new Channel(n),makeId:identity,now:()=>now,wallNow:()=>1700000000000+now,timer:(fn,ms)=>{timers.set(++timerId,fn);return timerId;},cancelTimer:k=>timers.delete(k),deadlineMs:100});
 const setHidden=hidden=>{doc.hidden=hidden;sample={...sample,hidden,pending:!hidden,targetsParked:hidden};doc.dispatchEvent(new Event("visibilitychange"));profile.transition(hidden?"parked":"visible",sample);};
 const draw=()=>{sample={...sample,counters:{...sample.counters,submitted:sample.counters.submitted+1,gpuFrames:sample.counters.gpuFrames+1}};profile.transition("draw",sample);};
 return {profile,doc,win,setHidden,draw,read:()=>sample,mutate(k){sample.counters[k]++;}};}
async function census(p){now+=1000;const before=timers.size,promise=p.profile.census();assert.equal(timers.size,before+1);await flush();for(const fn of [...timers.values()])fn();await flush();return await promise;}
const peers=Array.from({length:10},()=>peer());await flush();
for(const x of peers)x.draw();for(const x of peers.slice(1))x.setHidden(true);await flush();
assert.equal(timers.size,0);const traffic=posts;await flush();assert.equal(posts,traffic,"no background polling");
let result=await census(peers[0]);assert.equal(result.responsiveTabs,10);assert.equal(result.observedVisibleTabs,1);assert.equal(result.observedParkedReadyZeroWorkTabs,9);assert.equal(result.tenTabParkEvidence,true);assert.equal(result.unknownPeerIds.length,0);
assert.equal(peers[3].profile.census() instanceof Promise,true);assert.equal(await peers[3].profile.census(),null);assert.equal(timers.size,0,"hidden census does not schedule");
peers[0].setHidden(true);peers[1].setHidden(false);now+=120;peers[1].draw();await flush();
result=await census(peers[1]);assert.equal(result.tenTabParkEvidence,true);assert.equal(result.observedWarmReturns,1);assert.equal(result.rows[0].lastReturn.delayMs,120);assert.equal(result.rows[0].lastReturn.warm,true);
peers[4].mutate("gpuCalls");result=await census(peers[1]);assert.equal(result.observedParkedReadyZeroWorkTabs,8);assert.equal(result.tenTabParkEvidence,false);assert.equal(result.rows.find(x=>x.tabId===peers[4].profile.snapshot().tabId).hiddenWorkDelta.gpuCalls,1);
dropSender=peers[6].profile.snapshot().tabId;result=await census(peers[1]);assert.equal(result.responsiveTabs,9);assert(result.unknownPeerIds.includes(dropSender));assert.equal(result.tenTabParkEvidence,false);dropSender=null;
const foreign=peer("other-build");await flush();assert.equal(peers[1].profile.snapshot().knownPeers.length,9);foreign.profile.dispose();
peers[9].win.dispatchEvent(new Event("pagehide"));await flush();result=await census(peers[1]);assert.equal(result.responsiveTabs,9);assert.equal(result.tenTabParkEvidence,false);
assert.equal(peers[9].profile.snapshot().channelAvailable,false);
const malformed=new Channel("realm-native-tab-cohort-v1-test-build");malformed.postMessage({kind:"join",version:1,buildKey:"test-build",sender:"not-an-id",state:{secret:"not retained"}});await flush();assert(peers[1].profile.snapshot().rejectedMessages>=1);malformed.close();
const before=posts;for(const x of peers)x.profile.dispose();await flush();assert.equal(bus.size,0);assert.equal(timers.size,0);assert(posts>=before);
const unavailable=createNativeTabCohortProfile({doc:new EventTarget(),win:new EventTarget(),buildKey:"offline",makeId:identity,makeChannel:()=>{throw Error("unsupported")}});assert.equal(unavailable.snapshot().channelAvailable,false);assert.equal(await unavailable.census(),null);unavailable.dispose();
console.log("tab cohort: actual park evidence logic, hidden work delta, warm return, missing peer, build isolation, invalid message, no timer/heartbeat, disposal and unsupported transport passed");
