import fs from "node:fs";import assert from "node:assert/strict";import {createHash} from "node:crypto";
import {createGpuLibrarySystem,createRestingLibraryCommandCache,lowerLibraryBatch} from "../labs/world/gpu-library-provider.js";
import {createAtlasActorSystem} from "../labs/world/gpu-atlas-actors.js";
import {createNativeVectorRecorder,NativePath,NATIVE_VECTOR_OPS} from "../labs/world/gpu-native-vector-witness.js";
import {parseNativeClipPath} from "../labs/world/native-shelf-clip.js";
import {compoundContains} from "../labs/world/gpu-native-stencil-scopes.js";
const raw=fs.readFileSync("labs/world/art/frozen-c75/world.json");assert.equal(createHash("sha256").update(raw).digest("hex"),"2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0");const map=JSON.parse(raw);
const hit=(d,x,y)=>compoundContains({paths:[{op:"intersect",rule:"nonzero",segments:parseNativeClipPath(d)}]},[x,y]);
const off=createGpuLibrarySystem(map,{pathHit:hit,onlySelectedControllers:true}),on=createGpuLibrarySystem(map,{pathHit:hit,onlySelectedControllers:true,cacheRestingLibraryCommands:true});
assert.equal(off.restingCacheSnapshot,undefined);
let prior=[new Set(),new Set()],counts=[0,0],restFrames=0,liveFrames=0,restReferences=0,oldCommands=new Map();
function nodes(cmds){const z=new Set();function walk(v){if(!v||typeof v!=="object"||z.has(v))return;z.add(v);for(const x of Object.values(v))walk(x);}walk(cmds);return z;}
for(let i=0;i<160;i++){const t=i*.075,still=i>=100&&i<110;for(const s of [off,on]){if([20,50,90,110,135].includes(i))s.action(i%2?"library-east":"observatory-library",t,still);if([22,70,115].includes(i))s.action("open-journal",t,still);s.pointer(i>=55&&i<=65?554:-1,i>=55&&i<=65?244:-1);}
 const a=off.advance(i,t,1700000000000+i*75,still),b=on.advance(i,t,1700000000000+i*75,still);assert.deepEqual(a.shelfState,b.shelfState);assert.deepEqual(a.state,b.state);assert.deepEqual(a.batches,b.batches,"exact full authored lowered commands and metadata");assert.equal(JSON.stringify(a.batches),JSON.stringify(b.batches));
 for(const [j,f] of [a,b].entries()){const next=new Set();for(const batch of f.batches)for(const o of nodes(batch.commands))next.add(o);counts[j]+=[...next].filter(x=>!prior[j].has(x)).length;prior[j]=next;}
 for(const batch of b.batches){const old=oldCommands.get(batch.id);if(batch.id!=="open-journal"&&batch.clipRect===null){restFrames++;if(old===batch.commands){restReferences++;assert(Object.isFrozen(batch.commands)&&Object.isFrozen(batch.commands[0].scope));}}else if(batch.commands.length){liveFrames++;assert.notEqual(old,batch.commands,"live/journal commands remain fresh");}oldCommands.set(batch.id,batch.commands);}
}
const stats=on.restingCacheSnapshot();assert(stats.entries>0&&stats.entries<=4&&stats.hits>0&&stats.bypasses>0&&stats.misses>0);assert(restReferences>0&&restFrames>0&&liveFrames>0&&counts[1]<counts[0]);assert.equal(stats.limit,4);
// Exact source receipt negative: raw rest batch from the original recorder.
// Changed input sprite source has a different key and may never return stale commands.
const rawSys=createAtlasActorSystem(map,{actorIds:["observatory-library","library-east","open-journal"],onlySelectedControllers:true,capabilities:["bounded-actor","shelf-foreground-mask",...NATIVE_VECTOR_OPS],makeRecorder:createNativeVectorRecorder,Path:NativePath,pathHit:hit});
const f=rawSys.advance(0,0,1700000000000,true),b=f.batches.find(z=>z.id==="observatory-library"),box=map.boxes[b.id],cache=createRestingLibraryCommandCache();
const x=cache.lower(b,box),y=cache.lower(b,box);assert.deepEqual(x,lowerLibraryBatch(b,box));assert.equal(x.commands,y.commands);const changed=box.slice();changed[0]+=.125;const z=cache.lower(b,changed);assert.deepEqual(z,lowerLibraryBatch(b,changed));assert.notEqual(z.commands,x.commands);assert.equal(cache.snapshot().hits,1);
console.log(JSON.stringify({frames:160,restFrames,liveFrames,restReferences,baselineNewCommandObjects:counts[0],cacheNewCommandObjects:counts[1],stats}));
