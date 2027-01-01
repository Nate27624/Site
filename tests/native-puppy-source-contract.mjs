// Source-only original puppy controller/raster and lease/click/depth authority.
// Mock 2D scratch and mock registry backend. No GPU upload, browser or entry.
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
import {createNativeAssetRegistry} from "../labs/world/native-asset-registry.js";
import {createPuppyLeaseAuthority,PUPPY_SOURCE_CAP,PUPPY_SOURCE_SHA,PUPPY_ALPHA_SHA} from "../labs/world/native-puppy-lease.js";
import {createNativePuppySource,createPuppyClickArm,PUPPY_BOX,PUPPY_SOURCE_LIMITS} from "../labs/world/native-puppy-source.js";
import {createPuppyMotion,rasterAlphaAt} from "../labs/world/native-small-motion.js";
import {prepareDepthOcclusion} from "../labs/world/depth-occlusion.js";
import {planDepthAtlas} from "../labs/world/gpu-depth-groups.js";
const root="labs/world/art/frozen-c75/",manifestRaw=fs.readFileSync(root+"full-world-manifest.json"),manifest=JSON.parse(manifestRaw);
const rows=new Map(manifest.files.map(r=>[r.destination,r]));
const hash=b=>crypto.createHash("sha256").update(b).digest("hex");
const read=name=>{const row=rows.get(name);assert(row,name);const raw=fs.readFileSync(row.source);assert.equal(hash(raw),row.sha256);return new Uint8Array(raw);};
const map=JSON.parse(new TextDecoder().decode(read("test/world.json"))),depth=prepareDepthOcclusion(map.depthOcclusion,read("test/world-depth-alpha.bin"));
assert.equal(hash(read("test/puppy.png")),PUPPY_SOURCE_SHA);assert.equal(hash(read("test/puppy-alpha.bin")),PUPPY_ALPHA_SHA);
const limits=PUPPY_SOURCE_LIMITS,atlas=planDepthAtlas(depth);
assert.deepEqual([atlas.width,atlas.height],limits.depthAtlasSize);assert.equal(atlas.planes.length,39);const [dx,dy,dw,dh]=limits.depthSlot;
assert([...atlas.slots.values()].every(s=>dx+dw<=s.x||dx>=s.x+s.width||dy+dh<=s.y||dy>=s.y+s.height));
assert.equal(limits.rasterBytes+limits.depthBytes,15360);assert.equal(limits.existingProjectedBytes,80000);
let hidden=false,bitmaps=[],events=[];
function factory(log){
 return (w,h)=>{
  assert.deepEqual([w,h],[64,48]);let size=[w,h];
  const canvas={get width(){return size[0];},set width(v){size[0]=v;log.push(["width",v]);},get height(){return size[1];},set height(v){size[1]=v;log.push(["height",v]);}};
  const ctx={getImageData(x,y,W,H){
   assert.deepEqual([x,y,W,H],[0,0,64,48]);log.push(["read",W,H]);
   const data=new Uint8ClampedArray(W*H*4);for(let j=14;j<=30;j++)for(let i=24;i<=40;i++)data[(j*64+i)*4+3]=50+(i*7+j*11)%206;return {data};
  }};
  for(const k of ["setTransform","clearRect","save","restore","beginPath","ellipse","fill","translate","rotate","scale","drawImage"])ctx[k]=(...a)=>log.push([k,...a.map(v=>typeof v==="object"?"bitmap":v)]);
  canvas.getContext=(kind,options)=>{assert.equal(kind,"2d");assert.deepEqual(options,{alpha:true,willReadFrequently:true});log.push(["context"]);return ctx;};
  return canvas;
 };
}
async function registry(authority,generation,owner=null,{detach=true}={}){
 const base="https://fixture.invalid/stage/",reg=createNativeAssetRegistry({stageRoot:base,manifestURL:base+"manifest.json",hidden:()=>hidden,visibilityTarget:null,
  fetchBytes:async url=>{const path=new URL(url).pathname.slice("/stage/".length);return path==="manifest.json"?new Uint8Array(manifestRaw):read(path);},
  decode:async (bytes,path)=>{assert.equal(path,"test/puppy.png");assert.equal(hash(bytes),PUPPY_SOURCE_SHA);const im={width:80,height:65,closes:0,close(){this.closes++;events.push("close-"+generation);}};bitmaps.push(im);return im;}
 });
 const capabilities=["sprite",PUPPY_SOURCE_CAP],assets=await reg.load({fixture:{id:"puppy-source-only",inputKeys:["worldMap","depthBytes","puppy","puppyAlpha"],effects:["lab-puppy"],hooks:[]},effects:{"lab-puppy":{emit:()=>[],maxCommands:1,requires:[PUPPY_SOURCE_CAP],assetKeys:["worldMap","puppy","puppyAlpha"]}},capabilities});
 assert.equal(assets.textureSizes.puppy[0],80);let lease=null;
 return {assets,reg,attach(o){assets.upload(({images,retainPuppySource})=>{
  assert.equal(images.puppy,bitmaps.at(-1));lease=retainPuppySource(authority,generation);o.bind(lease);
  assert.throws(()=>retainPuppySource(authority,generation),/ownership/);
  return {ok:true,capabilities,dispose(){events.push("backend-"+generation);if(detach)o.detach();}};
 });return lease;},get lease(){return lease;}};
}
const authority=createPuppyLeaseAuthority(),log=[],refLog=[],first=await registry(authority,1),owner=createNativePuppySource({map,depth,authority,hidden:()=>hidden,factory:factory(log)});
const l1=first.attach(owner);
assert.equal(first.assets.snapshot().retainedBitmaps,1);assert.equal(first.assets.snapshot().retainedBitmapPixels,5200);assert.equal(bitmaps[0].closes,0);
assert.throws(()=>authority.issue({generation:2,bitmap:bitmaps[0],sourceSha256:PUPPY_SOURCE_SHA,alphaSha256:PUPPY_ALPHA_SHA}),/generation/);
assert.throws(()=>authority.borrow({...l1}),/foreign/);
const reference=createPuppyMotion(PUPPY_BOX,bitmaps[0],[4,6,72,57],{factory:factory(refLog)});
let rev=0,effect=null,t=0;
function next(time,reduced=false){
 const e=owner.advance({revision:rev++,t:time,reduced}),r=reference.update(time,reduced);effect=e;t=time;
 assert.deepEqual(e.state.pose,r.pose);assert.equal(e.state.key,r.key);assert.equal(e.state.serial,r.serial);
 assert(Object.isFrozen(e)&&Object.isFrozen(e.state)&&Object.isFrozen(e.state.pose)&&e.painterBand==="table");
 assert.deepEqual(e.source,[0,0,64,48]);assert(!JSON.stringify(e).includes("getContext"));return e;
}
next(0);const noDepth=owner.plan(effect);
owner.color(noDepth);assert.equal(owner.snapshot().source.paints,1);assert.equal(owner.snapshot().source.alphaReads,0);assert.throws(()=>owner.alpha(noDepth),/overlap/);
owner.color(noDepth);assert.equal(owner.snapshot().source.paints,1);
assert.throws(()=>owner.plan(structuredClone(effect)),/identity/);
const hit=[PUPPY_BOX[0]+32,PUPPY_BOX[1]+22],miss=[PUPPY_BOX[0]+1,PUPPY_BOX[1]+1],outside=[0,0];
const arm=createPuppyClickArm(owner,{hidden:()=>hidden,blocked:()=>blocked});let blocked=false;
let seq=0;const ev=(type,over={})=>({type,isTrusted:true,isPrimary:true,pointerId:1,pointerType:"mouse",button:0,buttons:0,inputTime:++seq,receivedAt:seq,noRelatedTarget:true,...over});
const hitsAt=()=>owner.snapshot().source.alphaReads;
assert.equal(owner.hit(outside),false);assert.equal(hitsAt(),0);assert.equal(owner.hit(hit),reference.hit(hit));assert.equal(hitsAt(),1);assert.equal(owner.hit(hit),true);assert.equal(hitsAt(),1);
assert.equal(arm.down(ev("pointerdown",{isTrusted:false}),hit),false);
assert.equal(arm.down(ev("pointerdown"),hit),true);assert.equal(owner.snapshot().source.serial,0);const reads=hitsAt();
arm.move(ev("pointermove"));arm.up(ev("pointerup"));assert.equal(hitsAt(),reads);
assert.deepEqual(arm.click(ev("click"),miss,t,false),{consumed:true,accepted:false});assert.equal(owner.snapshot().source.serial,0);
assert.equal(arm.down(ev("pointerdown"),hit),true);arm.move(ev("pointermove"));arm.up(ev("pointerup"));
assert.deepEqual(arm.click(ev("click"),hit,t,false),{consumed:true,accepted:true});assert(reference.click(hit,t,false));
assert.equal(owner.snapshot().source.serial,1);assert.deepEqual(arm.click(ev("click"),hit,t,false),{consumed:false,accepted:false});
for(let i=1;i<=60;i++){next(i/60);const plan=owner.plan(effect);owner.color(plan);
 if(i===20){assert.equal(arm.down(ev("pointerdown"),hit),true);arm.cancel();assert(!arm.armed());assert.deepEqual(arm.click(ev("click"),hit,t,false),{consumed:false,accepted:false});}
 if(i===30){assert.equal(arm.down(ev("pointerdown"),hit),true);blocked=true;arm.up(ev("pointerup"));assert(!arm.armed());blocked=false;}
}
assert.equal(owner.snapshot().source.serial,1);assert.throws(()=>owner.color(noDepth),/stale/);
let overlap=null,benchOnly=null;
for(let y=600;y<710;y+=2)for(let x=820;x<995;x+=2){const p=[x,y],a=owner.labPointerAdmission(p,1,false);if(a.admitted&&a.needsAlpha&&!overlap)overlap=p;if(a.admitted&&!a.needsAlpha&&!benchOnly)benchOnly=p;}
assert(overlap&&benchOnly);assert.equal(owner.labPointerAdmission(overlap,1,true).admitted,false);assert.equal(owner.labPointerAdmission([0,0],1,false).admitted,false);
const deepFreeze=x=>{if(x&&typeof x==="object"&&!Object.isFrozen(x)){for(const v of Object.values(x))deepFreeze(v);Object.freeze(x);}return x;};
const avatarFor=(p)=>deepFreeze({kind:"avatar-depth",point:p.slice(),unit:1,multi:false,flags:{skipDesk:false,skipBag:false,puppy:owner.avatarFlag()},commands:[{key:"playerCompact"}]});
let avatar=avatarFor(overlap);assert.throws(()=>owner.plan(effect,avatar),/unsealed/);owner.sealAvatar(avatar,effect);
const d=owner.plan(effect,avatar);assert(d.requiresAlpha&&d.depthBytes===3072);const alpha=owner.alpha(d);assert.equal(alpha.length,3072);const sample=owner.alphaSampler(d),old=reference.depthSampler();
for(let y=PUPPY_BOX[1]-.25;y<PUPPY_BOX[1]+PUPPY_BOX[3]+1;y+=.73)for(let x=PUPPY_BOX[0]-.25;x<PUPPY_BOX[0]+64+1;x+=.61)assert.equal(sample(x,y),old(x,y));
assert.equal(owner.alpha(d),alpha);
const staticAvatar=avatarFor(benchOnly);owner.sealAvatar(staticAvatar,effect);const staticPlan=owner.plan(effect,staticAvatar);assert(!staticPlan.requiresAlpha);assert.throws(()=>owner.alpha(staticPlan),/overlap/);
assert.throws(()=>owner.sealAvatar(structuredClone(avatar),effect),/mutable/);
const other=createNativePuppySource({map,depth,authority:createPuppyLeaseAuthority(),hidden:()=>hidden,factory:factory([])});assert(!other.ownsEffect(effect));other.dispose();
const beforeHide=owner.snapshot().source;hidden=true;owner.park();arm.clear();assert.throws(()=>owner.hit(hit),/hidden/);assert.throws(()=>owner.color(d),/hidden/);assert.throws(()=>sample(...hit),/stale/);assert.equal(owner.snapshot().source.scratchPixels,0);assert.equal(owner.snapshot().source.paints,beforeHide.paints);assert.equal(owner.snapshot().source.alphaReads,beforeHide.alphaReads);hidden=false;
assert.throws(()=>owner.color(d),/stale/);const resumed=owner.plan(effect,avatar);owner.color(resumed);assert.equal(owner.snapshot().source.paints,beforeHide.paints+1);
first.reg.dispose();assert.equal(bitmaps[0].closes,1);assert.deepEqual(events.slice(-2),["backend-1","close-1"]);assert(!authority.live(l1));assert.throws(()=>owner.plan(effect,avatar),/detached/);
const second=await registry(authority,2,owner,{detach:false}),l2=second.attach(owner);
assert.equal(owner.snapshot().revision,effect.revision);assert.equal(owner.snapshot().source.serial,1);assert.throws(()=>owner.color(resumed),/stale/);
const recovered=owner.plan(effect,avatar);assert.equal(recovered.generation,2);owner.color(recovered);assert.equal(owner.snapshot().source.scratchPixels,3072);
next(1.1,true);assert.throws(()=>sample(...hit),/stale/);assert.equal(arm.down(ev("pointerdown"),hit),true);arm.up(ev("pointerup"));assert.deepEqual(arm.click(ev("click"),hit,t,true),{consumed:true,accepted:true});assert.equal(owner.snapshot().source.serial,1);
assert.equal(arm.down(ev("pointerdown",{pointerType:"touch"}),hit),true);arm.up(ev("pointerup",{pointerType:"touch"}));arm.leave(ev("pointerleave",{pointerType:"touch",button:-1}));
assert.deepEqual(arm.click(ev("click",{pointerType:"touch"}),hit,t,true),{consumed:true,accepted:true});
assert.equal(arm.down(ev("pointerdown"),hit),true);arm.up(ev("pointerup",{pointerId:2}));assert(!arm.armed());
assert.equal(arm.down(ev("pointerdown"),hit),true);assert.equal(arm.down(ev("pointerdown"),miss),false);assert(!arm.armed());
second.reg.dispose();assert.equal(bitmaps[1].closes,1);assert(!authority.live(l2));assert.equal(owner.snapshot().generation,null);assert.equal(owner.snapshot().source.scratchPixels,0);owner.dispose();owner.dispose();arm.dispose();
console.log(JSON.stringify({sourceOnly:true,poses:rev,originalSampler:true,clickArm:true,depthPlaneCount:atlas.planes.length,reservedDepthSlot:limits.depthSlot,registryGenerations:2,bitmapCloses:bitmaps.map(b=>b.closes),overlap,benchOnly,sourceRasterPixels:3072,maxPuppyDirtyBytes:15360,actualUpload:false,releaseGatePass:false}));
