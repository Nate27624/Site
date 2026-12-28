import assert from 'node:assert/strict';
import {canPresentKitchenImage,canInstallDecodedKitchenImage,shouldRetainGpuKitchen,shouldSettleGpuKitchenFallback} from '../src/rooms/kitchen/kitchen-presentation-policy.js';
const check=(idleMs,timedOut,silenceMs)=>canPresentKitchenImage({idleMs,timedOut,silenceMs});
assert(!check(15,false,100));assert(!check(0,true,500));assert(!check(3,false,5000));
assert(check(4,false,350));assert(check(0,true,1200));assert(check(10,false,5000));
console.log('Kitchen presentation respects recent pointer input and uses an idle-timeout backstop only after silence.');

const install=(silenceMs,hidden=false,connected=true)=>canInstallDecodedKitchenImage({silenceMs,hidden,connected});
assert(!install(349));assert(install(350));assert(install(1000));
assert(!install(2000,true));assert(!install(2000,false,false));
console.log('A decoded swap needs no second idle wait unless fresh input, tab hiding or disconnect intervenes.');

const policy={rasterScale:1,profile:{preferCanvasKitchen:true},requestedPresentation:null};
assert(shouldRetainGpuKitchen(policy));assert(!shouldRetainGpuKitchen({...policy,rasterScale:2}));assert(!shouldRetainGpuKitchen({...policy,profile:null}));for(const request of ['idle','direct','canvas'])assert(!shouldRetainGpuKitchen({...policy,requestedPresentation:request}));
assert(shouldSettleGpuKitchenFallback('native-fallback','Accelerated WebGL2 context unavailable'));assert(!shouldSettleGpuKitchenFallback('native-fallback',null));assert(!shouldSettleGpuKitchenFallback('active','failure'));
console.log('Only the opt-in retained GPU presentation skips unnecessary native image conversions; permanent failure restores idle settling.');

assert(shouldSettleGpuKitchenFallback('native-static',null));

// A one-shot connection failure or interrupted body read is recoverable,
// while a missing immutable version is not retried indefinitely.
const {readPreparedKitchenAsset}=await import('../src/rooms/kitchen/kitchen-prepared-presentation.js');
const originalFetch=globalThis.fetch;const urls=[];
try{
 let n=0;
 globalThis.fetch=async(url,opts)=>{urls.push([url,opts.priority]);if(++n===1)throw Error('Transient network');return {ok:true,json:async()=>({version:1})}};
 assert.deepEqual(await readPreparedKitchenAsset('layered/test.json',r=>r.json()),{version:1});
 assert.equal(n,2);assert.deepEqual(urls[0],urls[1]);
 n=0;globalThis.fetch=async()=>{n++;return {ok:false,status:404}};
 assert.equal(await readPreparedKitchenAsset('layered/test.json',r=>r.json()),null);assert.equal(n,1);
 n=0;globalThis.fetch=async()=>{n++;return {ok:true,json:async()=>{if(n===1)throw Error('Interrupted read');return {ok:true}}}};
 assert.deepEqual(await readPreparedKitchenAsset('layered/test.json',r=>r.json()),{ok:true});assert.equal(n,2);
 n=0;globalThis.fetch=async()=>{n++;throw Error('Permanent failure')};
 await assert.rejects(readPreparedKitchenAsset('layered/test.json',r=>r.json()),/Permanent failure/);assert.equal(n,2);
}finally{globalThis.fetch=originalFetch;}
console.log('Prepared kitchen data retries one transient transfer; terminal errors remain bounded.');
