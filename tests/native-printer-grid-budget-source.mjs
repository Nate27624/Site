import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {printerGridBudget,verifyPrinterGridAtlas,PRINTER_GRID_CAP,PRINTER_GRID_SLOTS,CHAMBER,TRACK,LAMP,printerTrackCell} from "../labs/world/native-printer-grid-budget.js";
import {planDenseImmutableTexturePages} from "../labs/world/gpu-dense-immutable-atlas.js";
import {measurePrivateBootView} from "../labs/world/native-static-projected-boot.js";
import {CRT_MAX_PROJECTION} from "../labs/world/native-persistent-screen-batch.js";
import {PORTAL_SUPPORT,PORTAL_SOURCE} from "../labs/world/native-portal-opening-owner.js";
import {EXHAUST_PARTICLE_LIMIT} from "../labs/world/native-player-exhaust.js";
import {PUPPY_SOURCE_LIMITS} from "../labs/world/native-puppy-source.js";
import {createPrinterJob} from "../src/rooms/workshop/printer.js";
const map=JSON.parse(readFileSync("labs/world/art/frozen-c75/world.json")),source=readFileSync("labs/world/gpu-dense-immutable-atlas.js","utf8"),layout=JSON.parse(source.slice(source.indexOf("const layout=")+13,source.indexOf(";\nexport function planDenseImmutableTexturePages")));
const sizes=Object.fromEntries(layout.flatMap(p=>p[2].map(([id,x,y,w,h])=>[id,[w-4,h-4]])));sizes.branches=[499,339];sizes.deskMonitors=[771,287];
const atlas=planDenseImmutableTexturePages(sizes,{includeBlossom:true,includeMonitor:true});assert.equal(verifyPrinterGridAtlas(atlas,map),PRINTER_GRID_SLOTS);
const max=printerGridBudget([CRT_MAX_PROJECTION,CRT_MAX_PROJECTION,0,0]);assert.deepEqual([max.crt,max.cat,max.mug,max.wii,max.worst,max.margin,max.bytes],[5840,12689,3914,3481,19999,1,79996]);
let cases=0,peak=0;for(let w=240;w<=4320;w+=83)for(let h=180;h<=2500;h+=103)for(const dpr of [.5,1,1.25,1.5,2,3,4]){
 const p=measurePrivateBootView({w,h,dpr}).view.projection,r=printerGridBudget(p);peak=Math.max(peak,r.worst);cases++;assert(r.worst<=19999&&r.bytes<=79996);
}
let fault={...atlas,pages:atlas.pages.map((p,i)=>i===1?{...p,slots:new Map([...p.slots,["fake",{x:1430,y:2503,width:1,height:1}]])}:p)};
assert.throws(()=>verifyPrinterGridAtlas(fault,map),/overlaps/);
assert.deepEqual(printerTrackCell(36),[150,50,30,10]);assert.throws(()=>printerTrackCell(37),/layer/);
const originalWorld=readFileSync("labs/world/world.js","utf8"),down=originalWorld.slice(originalWorld.indexOf("canvas.onpointerdown"),originalWorld.indexOf("canvas.onpointerup"));assert(down.indexOf("puppyMotion.hit")<down.indexOf("desk&&spriteHit")&&down.indexOf("desk&&spriteHit")<down.indexOf("media?.action")&&down.indexOf("media?.action")<down.indexOf("printer?.action")&&down.indexOf("printer?.action")<down.indexOf("mailbox?.action"),"Original pointerdown priority");
for(const [index,min] of [34,42,28,37,39,41].entries()){const start=1700000000000,storage={v:JSON.stringify({index,start}),reads:0,writes:0,getItem(){this.reads++;return this.v;},setItem(k,v){this.writes++;this.v=v;}},job=createPrinterJob(storage,6);
 const a=job(start+1000),b=job(start+min*60000+1),c=job(start+min*60000+60000);assert.equal(a.index,index);assert.equal(b.progress,1);assert.deepEqual(b,c);assert.equal(storage.reads,1);assert.equal(storage.writes,1);const next=createPrinterJob(storage,6)(start+min*60000+60001);assert.equal(next.index,(index+1)%6);assert.equal(next.progress,0);
}
assert.equal(PORTAL_SUPPORT[2]*PORTAL_SUPPORT[3],26529);assert.equal(PORTAL_SOURCE[2]*PORTAL_SOURCE[3],55500);assert.equal(EXHAUST_PARTICLE_LIMIT,120);assert.equal(PUPPY_SOURCE_LIMITS.maxDirtyPuppyBytes,15360);
console.log(JSON.stringify({separateExistingOwners:{portalGpuPixels:26529,portalScratchPixels:55500,portalBytesPerWrite:106116,puppyBytes:15360,puppyDirtyTexels:6144,exhaustParticleCap:120,combinedProjectedPuppyPortalBytes:79996+15360+106116},cases,peak,maximum:max,printer:PRINTER_GRID_CAP,reservations:PRINTER_GRID_SLOTS,sourceJobClock:"all six duration, same-document complete retained, next navigation rotates",sourceRoute:"original trusted runtime pointerdown adapter remains held; order verified",gpuOwner:false}));
