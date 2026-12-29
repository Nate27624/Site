import assert from 'node:assert/strict';
import {createFrameDispatcher} from '../src/engine/animation/frame-dispatcher.js';
let pending=new Map(),native=0,errors=[];
const dispatcher=createFrameDispatcher({request:cb=>{pending.set(++native,cb);return native;},cancel:id=>pending.delete(id),report:e=>errors.push(e.message)});
function frame(timestamp){
 const callbacks=pending;pending=new Map();
 for(const fn of callbacks.values())fn(timestamp);
}
const seen=[];
let third;
dispatcher.request(t=>{
 seen.push(['a',t]);dispatcher.cancel(third);
 dispatcher.request(u=>seen.push(['next',u]));
});
dispatcher.request(t=>{seen.push(['b',t]);throw new Error('owner error');});
third=dispatcher.request(t=>seen.push(['cancelled',t]));
dispatcher.request(t=>seen.push(['d',t]));
assert.equal(pending.size,1);
frame(10);
assert.deepEqual(seen,[['a',10],['b',10],['d',10]]);
assert.deepEqual(errors,['owner error']);
assert.equal(pending.size,1);
frame(20);
assert.deepEqual(seen.at(-1),['next',20]);
assert.equal(pending.size,0);
const abandoned=dispatcher.request(()=>{throw new Error('cancel failure')});
dispatcher.cancel(abandoned);assert.equal(pending.size,0);
assert.equal(dispatcher.stats().requested,6);
assert.equal(dispatcher.stats().delivered,4);
assert.equal(dispatcher.stats().nativeFrames,2);
assert.equal(dispatcher.stats().cancelled,2);
assert.equal(dispatcher.stats().peakCallbacks,4);
// Nested scheduling, cancellation of next frame, and same timestamps.
let nested;
dispatcher.request(t=>{
 nested=dispatcher.request(u=>seen.push(['nested',u]));
 dispatcher.cancel(nested);
});
frame(30);assert.equal(pending.size,0);
console.log('Shared RAF boundary preserves owner order, timestamps, deferred requests, cancellation, and exception isolation.');
// Scene presentation consumes the final authored state exactly once,
// after every owner scheduled for this frame.
const order=[];let finalNative;
const final=createFrameDispatcher({request:fn=>{finalNative=fn;return 1},cancel:()=>{},afterFrame:t=>order.push(['publish',t])});
final.request(t=>order.push(['room',t]));final.request(t=>order.push(['player',t]));
finalNative(50);assert.deepEqual(order,[['room',50],['player',50],['publish',50]]);

// Hidden tabs cancel native scheduling but never lose queued owner work.
let held=[];
const lifecycle=createFrameDispatcher({request:cb=>{pending.set(++native,cb);return native;},cancel:id=>pending.delete(id)});
lifecycle.request(t=>held.push(t));
assert.equal(pending.size,1);lifecycle.setPaused(true);
assert.equal(pending.size,0);assert.equal(lifecycle.stats().pending,1);assert.equal(lifecycle.stats().paused,true);
const abandonedWhileHidden=lifecycle.request(()=>{throw Error('not cancelled')});
lifecycle.cancel(abandonedWhileHidden);frame(40);assert.deepEqual(held,[]);
lifecycle.setPaused(false);assert.equal(pending.size,1);frame(50);assert.deepEqual(held,[50]);assert.equal(lifecycle.stats().paused,false);
