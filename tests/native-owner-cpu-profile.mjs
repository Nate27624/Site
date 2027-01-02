import assert from "node:assert/strict";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const {createNativeOwnerCpuProfile}=await import(pathToFileURL(resolve(process.argv[2],"labs/world/native-owner-cpu-profile.js")));
let t=0,calls=0;
const p=createNativeOwnerCpuProfile({owners:["pond","library"],now:()=>{calls++;return t;},sampleEvery:16,limit:16});
assert(p.sample(1)&&p.sample(17)&&!p.sample(0)&&!p.sample(16));
assert.equal(p.start(false),null);p.record("advance","pond",null);assert.equal(calls,0);
for(let i=1;i<=21;i++){const a=p.start(true);t+=i;p.record("advance","pond",a);}
const q=p.snapshot();assert.equal(q.phases.advance.pond.count,16);assert.equal(q.phases.advance.pond.totalObserved,21);assert.equal(q.phases.advance.pond.p50,13);assert.equal(q.phases.advance.pond.worst,21);assert.equal(q.phases.snapshot.library.count,0);assert.equal(q.phases.snapshot.library.p50,null);
p.record("not-admitted","pond",t);p.record("submit","scene",t+1);assert.equal(p.snapshot().rejected,2);assert(Object.isFrozen(q.phases.advance));
assert.throws(()=>createNativeOwnerCpuProfile({owners:["pond","pond"]}));assert.throws(()=>createNativeOwnerCpuProfile({owners:["pond"],sampleEvery:0}));
console.log("Owner CPU bounded samples, no timer on unsampled, limits, percentiles and rejected data pass");
