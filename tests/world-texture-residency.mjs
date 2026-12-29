import assert from 'node:assert/strict';
import {createTextureResidency} from '../labs/world/texture-residency.js';
let pending=[],timers=new Map(),next=0,t=0;const schedule=fn=>{timers.set(++next,fn);return next;},cancel=id=>timers.delete(id),fire=()=>{const f=[...timers.values()];timers.clear();for(const a of f)a();};
function image(url){return {src:url,removeAttribute(k){assert.equal(k,"src");this.src="";},decode(){return Promise.resolve();}};}
const a=image('a'),b=image('b'),sprites={a,b},paths={a:'a',b:'b'};
const store=createTextureResidency({images:sprites,paths,copyFrame:()=>new Promise(r=>pending.push(r)),schedule,cancel,now:()=>t});
const bmp=()=>({width:1000,height:500,closed:false,close(){this.closed=true;}});
store.hide();let shot=bmp();pending.shift()(shot);await Promise.resolve();assert(store.metrics.snapshot);
assert.equal(a.src,'a');assert.equal(timers.size,1);fire();assert.equal(store.metrics.state,'evicted');assert.equal(a.src,'');assert.equal(b.src,'');
t=12;const restore=store.show();assert.equal(store.metrics.state,'restoring');assert.strictEqual(store.show(),restore);
t=45;assert(await restore);assert.equal(a.src,'a');assert.equal(b.src,'b');assert.equal(store.metrics.restoreMs,33);assert.strictEqual(sprites.a,a);
assert(!shot.closed);store.releaseSnapshot();assert(shot.closed);
store.hide();const stale=bmp();store.show();pending.shift()(stale);await Promise.resolve();assert(stale.closed);assert.equal(timers.size,0);
store.hide();const tiny={width:1,height:1,closed:false,close(){this.closed=true;}};pending.shift()(tiny);await Promise.resolve();assert(tiny.closed);assert.equal(timers.size,0);store.show();
store.hide();shot=bmp();pending.shift()(shot);await Promise.resolve();fire();a.decode=()=>Promise.reject(new Error('decode'));
assert.equal(await store.show(),false);assert.equal(store.metrics.state,'evicted');assert(!shot.closed);a.decode=()=>Promise.resolve();assert(await store.show());store.releaseSnapshot();assert(shot.closed);
console.log('Opt-in texture residency: snapshot required, eviction only while hidden, stable identity, retry, rapid tab race and successful release PASS');
