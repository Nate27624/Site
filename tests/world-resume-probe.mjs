import assert from 'node:assert/strict';
import {installResumeProbe,summarizeResumeProbe} from '../tools/world_resume_probe.mjs';
function fake(){
 const doc=new EventTarget();doc.hidden=true;
 const canvas={ready:false,hasAttribute:()=>canvas.ready};doc.querySelector=()=>canvas;
 let time=50,id=0;
 const queue=new Map(),world={frames:5,parked:true};
 const g={document:doc,world,performance:{now:()=>time},requestAnimationFrame:fn=>{queue.set(++id,fn);return id},cancelAnimationFrame:i=>queue.delete(i)};
 function visible(){doc.hidden=false;world.parked=false;const event=new Event('visibilitychange');Object.defineProperty(event,'timeStamp',{value:time-2});doc.dispatchEvent(event)}
 function park(){doc.hidden=true;world.parked=true;doc.dispatchEvent(new Event('visibilitychange'))}
 function animate(timestamp,delta){time=timestamp+delta;const batch=[...queue.values()];queue.clear();for(const cb of batch)cb(timestamp)}
 return {g,doc,canvas,world,queue,visible,park,animate};
}
const f=fake();assert.equal(installResumeProbe(3,f.g),true);assert.equal(f.queue.size,0);
f.visible();f.animate(60,5);assert(!f.g.__realmResumeProbe.record.firstReady);
f.canvas.ready=true;f.world.frames++;f.animate(76,8);
for(const time of [92,109,144]){f.world.frames++;f.animate(time,4)}
assert.equal(f.queue.size,0);
const data=summarizeResumeProbe(f.g.__realmResumeProbe.record,3);
assert.equal(data.visibilityToObserverHandlerMs,2);assert.equal(data.visibilityToObserverRafMs,17);assert.equal(data.visibilityToReadyObserverMs,36);
assert.deepEqual(data.gapsMs,[16,17,35]);assert.deepEqual(data.observedGapsMs,[12,17,35]);
assert.deepEqual(data.worldFrameAdvances,[1,1,1]);assert.equal(data.callbackGap.p99Ms,35);
const aborted=fake();installResumeProbe(3,aborted.g);aborted.visible();aborted.park();
assert.equal(aborted.queue.size,0);assert.throws(()=>summarizeResumeProbe(aborted.g.__realmResumeProbe.record,3));
const corrupted=structuredClone(f.g.__realmResumeProbe.record);corrupted.subsequent[1].worldFrames=corrupted.subsequent[0].worldFrames;assert.throws(()=>summarizeResumeProbe(corrupted,3));
assert.throws(()=>installResumeProbe(3,f.g),'Cannot rearm while visible');
console.log('Resume probe observes real RAF without hidden work, waits for fresh ready, validates following frames, rejects interrupted/invalid data PASS (mock)');
