import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {partitionPlan,partitionBudget,partitionSlot,verifyPartitionAtlas,PRINT_PARTS,PARTITION_MAX,PARTITION_RESERVATIONS} from "../labs/world/native-printer-partition-contract.js";
import {planDenseImmutableTexturePages} from "../labs/world/gpu-dense-immutable-atlas.js";
import {measurePrivateBootView} from "../labs/world/native-static-projected-boot.js";
import {CRT_MAX_PROJECTION} from "../labs/world/native-persistent-screen-batch.js";
const map=JSON.parse(readFileSync("labs/world/art/frozen-c75/world.json")),s=readFileSync("labs/world/gpu-dense-immutable-atlas.js","utf8"),layout=JSON.parse(s.slice(s.indexOf("const layout=")+13,s.indexOf(";\nexport function planDenseImmutableTexturePages"))),sizes=Object.fromEntries(layout.flatMap(p=>p[2].map(([id,x,y,w,h])=>[id,[w-4,h-4]])));sizes.branches=[499,339];sizes.deskMonitors=[771,287];assert(verifyPartitionAtlas(planDenseImmutableTexturePages(sizes,{includeBlossom:true,includeMonitor:true})));
const a=partitionBudget(map);assert.deepEqual([a.motion,a.pixels,a.bytes,a.remaining],[1232,19761,79044,239]);
let cases=0;
for(const height of [23,26,18,24,25,25])for(let layer=1,steps=height*1.4|0;layer<=steps;layer++)for(const part of PRINT_PARTS){
 const d={height,steps,layer,done:layer===steps},p=partitionPlan(part,map,d,[CRT_MAX_PROJECTION,CRT_MAX_PROJECTION,0,0]),q=partitionSlot(part,d);assert(p.rect[2]<=PARTITION_MAX[part][0]&&p.rect[3]<=PARTITION_MAX[part][1]);assert(q[0]+p.rect[2]<=1910&&q[1]+p.rect[3]<=2846);cases++;
}
for(let w=240;w<4320;w+=183)for(let h=180;h<2500;h+=203)for(const dpr of [.5,1,1.25,2,3,4]){
 const p=measurePrivateBootView({w,h,dpr}).view.projection,r=partitionPlan("motion",map,{height:26,steps:36,layer:20,done:false},p);assert(r.pixels<=1232);
}
console.log(JSON.stringify({cases,budget:a,partMax:PARTITION_MAX,reservations:PARTITION_RESERVATIONS,sourceOnly:true,separatePortalDogExhaustUnchanged:true}));
