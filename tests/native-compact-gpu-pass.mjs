import assert from "node:assert/strict";
import {createNativeCompactProfile} from "../labs/world/native-compact-profile.js";
const d=(count,p50,p95)=>({count,p50,p95,p99:p95,worst:p95});
const make=(passTiming)=>({schema:"realm-native-profile-v3",gpuElapsed:{supported:true,status:"ready",passTiming,passGpuElapsedMs:{world:d(3,150,160),sky:d(4,20,30),actor:d(10,10,12),workshop:d(8,3,5),dial:d(4,.4,.9),printer:d(8,1,2),absent:d(0,100,101),bad:d(2,-5,2)},wholeFrameGpuElapsedMs:d(3,200,210)}});
let a=JSON.parse(createNativeCompactProfile(make(true)));assert.deepEqual(a.gpuElapsed.topPassesByP50.map(r=>r.name),["world","sky","actor","workshop","printer"]);assert.equal(a.gpuElapsed.topPassesByP50[0].count,3);assert.equal(a.gpuElapsed.topPassesByP50[0].p95,160);assert.match(a.gpuElapsed.passScope,/overlap.*non-additive/);
a=JSON.parse(createNativeCompactProfile(make(false)));assert.ok(!("topPassesByP50" in a.gpuElapsed)&&!("passTiming" in a.gpuElapsed));assert.ok(new TextEncoder().encode(createNativeCompactProfile(make(true))).length<=12000);console.log("Optional bounded compact top-five GPU pass summary and legacy absence passed");
