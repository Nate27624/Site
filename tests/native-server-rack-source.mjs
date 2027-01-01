import fs from "node:fs";
import assert from "node:assert/strict";
import {createNativeScenePlan} from "../labs/world/native-scene-order.js";
import {createMultiRegionAssembly} from "../labs/world/native-multi-region.js";
import {extendNativePondAssembly} from "../labs/world/native-pond-assembly.js";
import {extendNativeOriginalAmbientAssembly} from "../labs/world/native-original-ambient.js";
import {compileShapeCommands,SHAPE_STRIDE,MAX_CLIP_EDGES} from "../labs/world/gpu-native-shapes.js";
import {FULL_NATIVE_INPUT_ORDER} from "../labs/world/native-world-contract.js";
import {verifyRackMapPair,rackLightCommands,createServerRackSourceOwner,selectRackSourceHit,rackFrontHit,RACK_SLOT,RACK_BOX,RACK_SOURCE,RACK_OFFSET,RACK_PERIOD,RACK_SOURCE_ROUTE_ORDER} from "../labs/world/native-server-rack-source.js";
const folder="labs/world/art/optional-server-rack/",read=p=>fs.readFileSync(p),json=p=>JSON.parse(read(p));
const canonical=json("labs/world/art/frozen-c75/world.json"),map=json(folder+"world.json"),mask=new Uint8Array(read(folder+"server-rack-hit.bin"));
const result=verifyRackMapPair(canonical,map);
assert.equal(result.newSlots,result.oldSlots+1);assert.equal(result.slot.key,RACK_SLOT);
const opts={includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:true};
const assembly=m=>extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(m,opts),m),m);
const prior=assembly(canonical),variant=assembly(map);
assert.equal(prior.fixture.slotKeys.length,53);assert.equal(prior.fixture.excludedSlotKeys.length,7);
assert.deepEqual(variant.fixture.slotKeys,prior.fixture.slotKeys);
assert.deepEqual(variant.fixture.excludedSlotKeys.filter(k=>k!==RACK_SLOT),prior.fixture.excludedSlotKeys);
assert.equal(variant.maxCommands,prior.maxCommands);
assert.deepEqual(RACK_SOURCE_ROUTE_ORDER.filter(k=>k!=="server-rack"),FULL_NATIVE_INPUT_ORDER);
const selected=createNativeScenePlan(map).filter(s=>prior.fixture.slotKeys.includes(s.key)||s.key===RACK_SLOT);
assert.equal(selected.length,54);assert.equal(selected.filter(s=>s.key!==RACK_SLOT).length,53);
assert.ok(prior.maxCommands>RACK_SOURCE_ROUTE_ORDER.length+12);
// Actual literal source callback extraction, pinned to exact original source
// by the asset proof. No alternate hand-authored expected sine function.
const original=read("src/rooms/workshop/workshop.js").toString("utf8");
const rack=original.split("labPart('server-rack','Workshop • twin servers'")[1].split("labPart('lab-shelf'")[0];
const body=rack.split("},effect:(t,a)=>{")[1].split("}},c=>{")[0].replace(/\n\s*$/,"");
assert.ok(body.includes("halo(x,y,3.2,'#68e7df'"));
const literal=new Function("t","a","halo","sin",body);
let checked=0;const buffer=new Float32Array(12*SHAPE_STRIDE),edges=new Float32Array(MAX_CLIP_EDGES*4);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,String(a)+" != "+String(b));
for(const time of [0,.037,.3,1,4.1,20,100.123])for(const age of [0,.1,1.2,2.59,2.6,3,100]){
 const exact=[];literal(time,age,(...args)=>exact.push(args),Math.sin);
 const commands=rackLightCommands(time,age);
 assert.equal(exact.length,12);assert.equal(commands.length,12);
 for(let i=0;i<12;i++){
  const [x,y,r,hue,a]=exact[i],c=commands[i];
  assert.equal(c.shape,"radial");assert.deepEqual(c.rect,[x-r,y-r,2*r,2*r]);
  assert.equal(c.gradient.x,x);assert.equal(c.gradient.y,y);assert.equal(c.gradient.r,r);
  assert.deepEqual(c.gradient.stops,[[0,hue],[.5,"rgba(104,231,223,0.5)"],[1,hue+"00"]]);near(c.alpha,a);
  const [px,py,pw,ph]=RACK_BOX,[sx,sy,sw,sh]=RACK_SOURCE;
  const matrix=[pw/sw,0,0,ph/sh,px-sx*pw/sw,py-sy*ph/sh];c.matrix.forEach((v,j)=>near(v,matrix[j]));
  // Original radial support fits its own canvas; shader padding has zero
  // gradient outside the actual radius.
  assert.ok(x-r>=sx&&x+r<=sx+sw&&y-r>=sy&&y+r<=sy+sh);checked++;
 }
 assert.equal(compileShapeCommands(commands,[1,1,0,0],buffer,edges),0);
 for(let i=0;i<12;i++){
  const row=buffer.subarray(i*SHAPE_STRIDE,(i+1)*SHAPE_STRIDE),alpha=commands[i].alpha;
  assert.ok(row.every(Number.isFinite));assert.ok(Math.abs(row[21]-alpha)<1e-7);
  assert.ok(Math.abs(row[25]-alpha*.5)<1e-7);assert.equal(row[29],0);
  assert.ok(Math.abs(row[18]-104*alpha/255)<1e-7);
 }
}
let allowed=0,blocked=0,point=null;
for(let y=541;y<=667;y++)for(let x=715;x<=813;x++){
 const i=(y-541)*99+x-715,hit=rackFrontHit(mask,[x,y]);
 assert.equal(hit,mask[i]===1);
 if(hit){allowed++;point??=[x,y];if(y>=632&&x<=786){assert.equal(rackFrontHit(mask,[x,y],true),false);blocked++;}else assert.equal(rackFrontHit(mask,[x,y],true),true);}
}
assert.equal(allowed,7605);assert.ok(blocked>0);assert.ok(point);
assert.equal(rackFrontHit(mask,[714.99,541]),false);assert.equal(rackFrontHit(mask,[813.001,667]),false);
for(const originalRoute of ["puppy","desk","media","printer","mailbox","mugs"]){
 assert.equal(selectRackSourceHit(id=>id===originalRoute?"other":null,mask,point).route,originalRoute);
}
assert.equal(selectRackSourceHit(id=>id==="cat"?"cat":null,mask,point).route,"server-rack");
assert.equal(selectRackSourceHit(()=>null,mask,point,{mailOpen:true}),null);
assert.equal(selectRackSourceHit(id=>id==="monitor"?"desk-monitors":null,mask,[0,0]),null);
const owner=createServerRackSourceOwner({map,mask}),clock=(revision,t,reduced=false,visible=true)=>({revision,t,reduced,visible});
assert.throws(()=>owner.initialize({clock:clock(0,0)}),/cadence/);
assert.equal(owner.initialize({clock:clock(0,0),paintMs:0}),true);
assert.equal(owner.snapshot().state.nextPaintMs,RACK_OFFSET);
assert.equal(owner.advance({clock:clock(1,1/60),paintMs:1000/60}),false);
assert.equal(owner.advance({clock:clock(2,2/60),paintMs:2000/60}),true);
assert.ok(owner.snapshot().state.nextPaintMs>RACK_PERIOD);
assert.equal(owner.activate("server-rack",point,clock(3,3/60)),true);
assert.equal(owner.advance({clock:clock(3,3/60),paintMs:3000/60}),true);
near(owner.snapshot().state.pose.age,0);
assert.equal(owner.snapshot().state.serial,1);
assert.equal(owner.activate("server-rack",point,clock(4,4/60,true)),false);
owner.advance({clock:clock(4,4/60,true),paintMs:4000/60});
const paused=owner.snapshot().state;owner.advance({clock:clock(5,5/60,true),paintMs:5000/60});
assert.equal(owner.snapshot().state.paints,paused.paints);
owner.park();const hidden=owner.snapshot().state;
assert.equal(owner.advance({clock:clock(6,6/60,true,false),paintMs:12345}),false);
assert.deepEqual(owner.snapshot().state,hidden);
assert.equal(owner.advance({clock:clock(6,6/60,true),paintMs:12345}),true);
assert.deepEqual(owner.snapshot().state.pose,paused.pose);
assert.throws(()=>owner.advance({clock:clock(6,6/60,true),paintMs:12346}),/duplicate/);
assert.throws(()=>owner.advance({clock:clock(7,7/60,true),paintMs:12344}),/reversed/);
assert.equal(owner.snapshot().slots[RACK_SLOT].commands.length,12);
assert.equal(owner.snapshot().state.strictRasterQualified,false);
console.log(JSON.stringify({sourceOnly:true,painterPlan:[result.oldSlots,result.newSlots],selected:[53,54],held:7,unchangedCommandCap:prior.maxCommands,exactLiteralHaloRows:checked,allowedHitCells:allowed,mailTransientHeldCells:blocked,nominalCadenceWitness:true,strictRasterQualified:false,nativeRegistryPhaseQualified:false,mailTransientOverlapQualified:false,physicalDeviceVerified:false,releaseGatePass:false},null,2));
