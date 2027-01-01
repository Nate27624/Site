// Source-only original puppy controller/raster and lease/click/depth authority.
// Mock 2D scratch and mock registry backend. No GPU upload, browser or entry.
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
import {createNativeAssetRegistry,isVerifiedPuppyConsumer} from "../labs/world/native-asset-registry.js";
import {PUPPY_SOURCE_CAP,PUPPY_SOURCE_SHA,PUPPY_ALPHA_SHA} from "../labs/world/native-puppy-lease.js";
import {createNativePuppySource,createPuppyClickArm,PUPPY_BOX,PUPPY_SOURCE_LIMITS} from "../labs/world/native-puppy-source.js";
import {createPuppyMotion,rasterAlphaAt} from "../labs/world/native-small-motion.js";
import {prepareDepthOcclusion} from "../labs/world/depth-occlusion.js";
import {createSharedPlayerRoom,createSharedBandResolver} from "../labs/world/native-shared-player-room.js";
import {compileScopedNativeScene,createNativeScenePlan} from "../labs/world/native-scene-order.js";
import {verifyHeldPuppyFrame} from "../labs/world/native-held-puppy-frame-witness.js";
import {activeDepth,railInFront} from "../labs/world/depth-occlusion.js";
import {playerBounds} from "../labs/world/player-atlas.js";
import {frontGap} from "../src/engine/core/scene-space.js";
import {heldOriginalPuppyCpuDepth} from "../labs/world/native-held-puppy-depth-witness.js";
import {createMultiRegionAssembly} from "../labs/world/native-multi-region.js";
import {extendNativePondAssembly} from "../labs/world/native-pond-assembly.js";
import {extendNativeOriginalAmbientAssembly} from "../labs/world/native-original-ambient.js";
import {NATIVE_ASSET_ALIASES} from "../labs/world/native-asset-contract.js";
import {createSharedActorTransaction} from "../labs/world/native-shared-actor-transaction.js";
import {createHeldPuppyGpuParticipant} from "../labs/world/native-held-puppy-gpu-participant.js";
import {planHeldPuppyReservation} from "../labs/world/native-puppy-atlas-reservation.js";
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
  assert.deepEqual([w,h],[64,48]);let size=[w,h],phase=0;
  const canvas={get width(){return size[0];},set width(v){size[0]=v;log.push(["width",v]);},get height(){return size[1];},set height(v){size[1]=v;log.push(["height",v]);}};
  const ctx={getImageData(x,y,W,H){
   assert.deepEqual([x,y,W,H],[0,0,64,48]);log.push(["read",W,H]);
   const data=new Uint8ClampedArray(W*H*4);for(let j=14- phase;j<=30-phase;j++)for(let i=24;i<=40;i++)if(j>=0)data[(j*64+i)*4+3]=50+(i*7+j*11+phase)%206;return {data};
  }};
  for(const k of ["setTransform","clearRect","save","restore","beginPath","ellipse","fill","translate","rotate","scale","drawImage"])ctx[k]=(...a)=>{if(k==="translate"&&a[0]===32)phase=Math.round(45-a[1]);log.push([k,...a.map(v=>typeof v==="object"?"bitmap":v)]);};
  for(const k of ["globalAlpha","fillStyle"])Object.defineProperty(ctx,k,{set(v){log.push([k,v]);}});
  canvas.getContext=(kind,options)=>{assert.equal(kind,"2d");assert.deepEqual(options,{alpha:true,willReadFrequently:true});log.push(["context"]);return ctx;};
  return canvas;
 };
}
async function registry(generation,owner=null,{detach=true}={}){
 const base="https://fixture.invalid/stage/",reg=createNativeAssetRegistry({stageRoot:base,manifestURL:base+"manifest.json",hidden:()=>hidden,visibilityTarget:null,
  fetchBytes:async url=>{const path=new URL(url).pathname.slice("/stage/".length);return path==="manifest.json"?new Uint8Array(manifestRaw):read(path);},
  decode:async (bytes,path)=>{assert.equal(path,"test/puppy.png");assert.equal(hash(bytes),PUPPY_SOURCE_SHA);const im={width:80,height:65,closes:0,close(){this.closes++;events.push("close-"+generation);}};bitmaps.push(im);return im;}
 });
 const capabilities=["sprite",PUPPY_SOURCE_CAP],assets=await reg.load({fixture:{id:"puppy-source-only",inputKeys:["worldMap","depthBytes","puppy","puppyAlpha"],effects:["lab-puppy"],hooks:[]},effects:{"lab-puppy":{emit:()=>[],maxCommands:1,requires:[PUPPY_SOURCE_CAP],assetKeys:["worldMap","puppy","puppyAlpha"]}},capabilities});
 assert.equal(assets.textureSizes.puppy[0],80);let lease=null;
 return {assets,reg,attach(o){assets.upload(({images,retainPuppySource})=>{
  assert.equal(images.puppy,bitmaps.at(-1));lease=retainPuppySource(generation);o.bind(lease);
  assert.throws(()=>retainPuppySource(generation),/ownership/);
  return {ok:true,capabilities,dispose(){events.push("backend-"+generation);if(detach)o.detach();}};
 });return lease;},get lease(){return lease;}};
}
const log=[],refLog=[],first=await registry(1),owner=createNativePuppySource({map,depth,hidden:()=>hidden,factory:factory(log)});
const l1=first.attach(owner);
assert.equal(first.assets.snapshot().retainedBitmaps,1);assert.equal(bitmaps[0].closes,0);
assert(isVerifiedPuppyConsumer(l1));assert(!isVerifiedPuppyConsumer({...l1}));assert.equal(l1.issue,undefined);assert.equal(l1.borrow,undefined);
const reference=createPuppyMotion(PUPPY_BOX,bitmaps[0],[4,6,72,57],{factory:factory(refLog)});
const visibleOps=a=>a.filter(x=>!["context","read","width","height"].includes(x[0]));
let rev=0,t=0,effect;
const consume=p=>owner.consume(p,rgba=>{assert.equal(rgba.length,12288);rgba.fill(255);});
function next(time,reduced=false){
 const e=owner.advance({revision:rev++,t:time,reduced}),r=reference.update(time,reduced);effect=e;t=time;
 assert.deepEqual(e.state.pose,r.pose);assert.equal(e.state.key,r.key);assert.equal(e.state.serial,r.serial);
 const p=owner.plan(e);consume(p);reference.paint({drawImage(){}});
 assert.deepEqual(visibleOps(log),visibleOps(refLog));return p;
}
const original=next(0),hit=[PUPPY_BOX[0]+32,PUPPY_BOX[1]+22],miss=[PUPPY_BOX[0]+1,PUPPY_BOX[1]+1];
assert.throws(()=>owner.plan(structuredClone(effect)),/identity/);
assert.throws(()=>owner.plan(effect,Object.freeze({kind:"avatar-depth"})),/unsealed/);
const arm=createPuppyClickArm(owner,{hidden:()=>hidden,blocked:()=>blocked});let blocked=false,seq=0;
const ev=(type,over={})=>({type,accepted:true,primaryAccepted:true,pointerId:1,pointerType:"mouse",button:0,buttons:0,inputTime:++seq,receivedAt:seq,noRelatedTarget:true,...over});
assert.equal(owner.hit(hit),true);assert.equal(owner.hit(miss),false);
assert.equal(arm.down(ev("pointerdown",{accepted:false}),hit),false);
assert(arm.down(ev("pointerdown"),hit));const n=owner.snapshot().source.alphaReads;
arm.move(ev("pointermove"));arm.up(ev("pointerup",{pointerId:2}));assert(arm.armed());arm.up(ev("pointerup"));assert.equal(owner.snapshot().source.alphaReads,n);
assert.deepEqual(arm.click(ev("click"),miss,t,false),{consumed:true,accepted:false});
assert(arm.down(ev("pointerdown"),hit));arm.up(ev("pointerup"));
assert.deepEqual(arm.click(ev("click",{primaryAccepted:false}),hit,t,false),{consumed:true,accepted:true});assert(reference.click(hit,t,false));
assert(!arm.armed());const startAlpha=owner.alphaAt(original,PUPPY_BOX[0]+32,PUPPY_BOX[1]+28);
let latest=original,changed=false;
for(let i=1;i<=60;i++){latest=next(i/60);const x=PUPPY_BOX[0]+32,y=PUPPY_BOX[1]+28;
  assert.equal(owner.alphaAt(latest,x,y),reference.depthSampler()(x,y));changed ||= owner.alphaAt(latest,x,y)!==startAlpha;
}
assert(changed,"pose-varying fake alpha");assert.throws(()=>owner.alphaAt(original,...hit),/stale/);
assert.throws(()=>owner.consume(original,()=>{}),/stale/);
let overlap=null,benchOnly=null;
for(let y=600;y<710;y+=2)for(let x=820;x<995;x+=2){const p=[x,y],a=owner.labPointerAdmission(p,1,false);assert(!a.admitted);if(a.labActive&&a.needsAlpha&&!overlap)overlap=p;if(a.labActive&&!a.needsAlpha&&!benchOnly)benchOnly=p;}
assert(overlap&&benchOnly);assert.equal(owner.labPointerAdmission(overlap,1,true).admitted,false);
assert(arm.down(ev("pointerdown",{pointerType:"touch"}),hit));arm.up(ev("pointerup",{pointerType:"touch"}));arm.leave(ev("pointerleave",{pointerType:"touch",button:-1}));arm.move(ev("pointermove",{pointerId:2,pointerType:"touch"}));assert(arm.armed());
assert.deepEqual(arm.click(ev("click",{pointerType:"touch",primaryAccepted:false}),hit,t,false),{consumed:true,accepted:true});
for(const reason of ["queue-overflow","coalesce","ui","hidden","context","dispose"]){assert(arm.down(ev("pointerdown"),hit),reason);arm.clear();assert(!arm.armed());assert.deepEqual(arm.click(ev("click"),hit,t,false),{consumed:false,accepted:false});}
// Actual shared-player ordinary depth output (non-lab), postclone exact
// witness, actual scoped compositor consumes exact same descriptor object.
// This does NOT admit lab dynamic depth or emit puppy to renderer.
const tex=Object.fromEntries(Object.entries(NATIVE_ASSET_ALIASES).filter(([,a])=>rows.get(a.path)?.dimensions).map(([k,a])=>[k,rows.get(a.path).dimensions]));
const assets={textureSizes:tex,bytes:k=>read(NATIVE_ASSET_ALIASES[k].path)},bandForPoint=createSharedBandResolver(map);
const shared=createSharedPlayerRoom({map,assets,capabilities:["sprite","shape","avatar-depth"],heldPuppyFrameWitness:true});
let ordinaryPoint=null;
for(let y=90;y<600&&!ordinaryPoint;y+=4)for(let x=120;x<1050;x+=4){const p=[x,y],d=activeDepth(depth,p,1,false,false);if(d.length&&!d.some(a=>a.id==="lab-bench")&&bandForPoint(p)){ordinaryPoint=p;break;}}
assert(ordinaryPoint,"actual non-lab static-depth point");
const c={clock:{revision:effect.revision,t:effect.state.t,reduced:effect.state.reduced,visible:true,wallMs:0},view:{unit:1}};
shared.pointer({type:"pointermove"},{point:ordinaryPoint,unit:1},c);const sf=shared.advance(c);
assert(sf.ordinary&&sf.depthActive);
const k="hook:avatar/"+sf.band,playerSnapshot=shared.runtimeSnapshot([k]),group=playerSnapshot.slots[k].commands.find(a=>a.kind==="avatar-depth");
assert(group);
const puppyEffect=owner.frameEffect(),puppySlot="effect:lab-puppy";
const sourceFrame=(snap,e)=>Object.freeze({revision:e.revision,t:e.state.t,reduced:e.state.reduced,rooms:Object.freeze({"player-room":snap,"lab-puppy-room":Object.freeze({slots:Object.freeze({[puppySlot]:Object.freeze({commands:Object.freeze([e])})})})})});
const sourceCompiler=key=>compileScopedNativeScene(map,{scopePlan:createNativeScenePlan(map).filter(s=>s.key===key||s.key===puppySlot),textureSizes:tex,capabilities:["sprite","shape","avatar-depth",PUPPY_SOURCE_CAP],hooks:{avatar:{maxCommands:32,requires:["sprite","shape","avatar-depth"],emit:(f,s)=>f.rooms["player-room"].slots[s.key]}},effects:{"lab-puppy":{maxCommands:1,requires:[PUPPY_SOURCE_CAP],emit:f=>f.rooms["lab-puppy-room"].slots[puppySlot]}},heldPuppyFrameWitness:true,heldPuppyEffectSource:true});
const frame=sourceFrame(playerSnapshot,puppyEffect),compiler=sourceCompiler(k);
const compiled=compiler.compose(frame,{});
assert.equal(puppyEffect,effect);assert(compiled.commands.includes(group)&&compiled.commands.includes(puppyEffect));assert(Object.isFrozen(compiled)&&Object.isFrozen(compiled.commands));assert.throws(()=>compiled.commands.reverse(),TypeError);assert.throws(()=>compiled.commands[0]={},TypeError);assert.throws(()=>group.point[0]++,TypeError);
const pair={frame,playerSnapshot,group,puppyEffect,compiled};assert.equal(verifyHeldPuppyFrame(pair).dynamicDepthAdmitted,false);
for(const fake of [{group:structuredClone(group)},{puppyEffect:structuredClone(puppyEffect)},{compiled:{...compiled}},{playerSnapshot:structuredClone(playerSnapshot)},{frame:{...frame,revision:frame.revision+1}}])assert.throws(()=>verifyHeldPuppyFrame({...pair,...fake}),/exact current/);
const otherBand=["tree","sofa","table","rails","front"].find(v=>v!==playerSnapshot.band);const wrongCompiler=compileScopedNativeScene(map,{scopePlan:createNativeScenePlan(map).filter(s=>s.key==="hook:avatar/"+otherBand||s.key===puppySlot),textureSizes:tex,capabilities:["sprite","shape","avatar-depth",PUPPY_SOURCE_CAP],hooks:{avatar:{maxCommands:32,requires:["sprite","shape","avatar-depth"],emit:()=>({commands:[group]})}},effects:{"lab-puppy":{maxCommands:1,requires:[PUPPY_SOURCE_CAP],emit:f=>f.rooms["lab-puppy-room"].slots[puppySlot]}},heldPuppyFrameWitness:true,heldPuppyEffectSource:true});assert.throws(()=>verifyHeldPuppyFrame({...pair,compiled:wrongCompiler.compose(frame,{})}),/exact current/);
compiler.compose(frame,{});assert.throws(()=>verifyHeldPuppyFrame(pair),/exact current/);
hidden=true;owner.park();assert.throws(()=>owner.consume(latest,()=>{}),/hidden/);hidden=false;
assert.throws(()=>owner.consume(latest,()=>{}),/stale/);first.reg.dispose();
assert.equal(bitmaps[0].closes,1);assert(!l1.live());assert.throws(()=>owner.plan(effect),/detached/);
const second=await registry(2,owner,{detach:false}),l2=second.attach(owner);
assert.equal(owner.snapshot().revision,effect.revision);assert(l2.live());const resumed=owner.plan(effect);consume(resumed);
second.reg.dispose();assert(!l2.live());assert.equal(bitmaps[1].closes,1);assert.equal(owner.snapshot().generation,null);owner.dispose();arm.dispose();
// Separate exact same-clock lab source fixture; ordinary runtime snapshot
// remains held. The literal scalar mask oracle independently accumulates each
// authored group/pixel in JS double, including pose-varying fake puppy alpha.
const glyphManifest=JSON.parse(fs.readFileSync("labs/world/art/native-mailbox-glyphs/manifest.json"));
const aa=extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:true}),map),map);
const sizes=Object.fromEntries(aa.fixture.inputKeys.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture").map(k=>[k,NATIVE_ASSET_ALIASES[k].supplemental?glyphManifest.glyphs[k].size:rows.get(NATIVE_ASSET_ALIASES[k].path).dimensions]));sizes.puppy=[80,65];
const labOwner=createNativePuppySource({map,depth,hidden:()=>hidden,factory:factory([])}),labReg=await registry(3);labReg.attach(labOwner);
const labShared=createSharedPlayerRoom({map,assets,capabilities:["sprite","shape","avatar-depth"],heldPuppyFrameWitness:true});
const intersect=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
const lab=depth.groups.find(g=>g.id==="lab-bench"),found={};
for(let y=580;y<720;y+=1)for(let x=810;x<1010;x+=1){const point=[x+.25,y+.125],band=bandForPoint(point),gap=frontGap(lab.base,lab.front,...point),act=activeDepth(depth,point,1,false,false);
 if(!["front","rails"].includes(band)||gap<=0||!act.some(a=>a.id==="lab-bench"))continue;
 const dynamic=intersect(playerBounds(point),PUPPY_BOX);
 if(!dynamic&&!found.bench)found.bench=point;
 if(dynamic&&!found.overlap)found.overlap=point;
 if(dynamic&&gap<4&&!found.near)found.near=point;
}
assert(found.bench&&found.overlap&&found.near,"lab bench-only/overlap/near-contact source points");
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
function lerpAlpha(a,w,h,u,v){
 const x=clamp(u,0,w-1),y=clamp(v,0,h-1),i=Math.floor(x),j=Math.floor(y),r=Math.min(i+1,w-1),b=Math.min(j+1,h-1),f=x-i,d=y-j;
 return (a[j*w+i]*(1-f)+a[j*w+r]*f)*(1-d)+(a[b*w+i]*(1-f)+a[b*w+r]*f)*d;
}
function literal(group,pose,projection,rect){
 const [ox,oy,w,h]=rect,{scaleX:sx,scaleY:sy,offsetX:tx,offsetY:ty,unit:u}=projection,point=group.point,bounds=playerBounds(point),active=[];
 for(const g of depth.groups){
  if(group.flags.skipDesk&&g.id==="desk-chair"||group.flags.skipBag&&g.id==="lounge-beanbag")continue;
  const a=g.kind==="object"?Math.min(1,frontGap(g.base,g.front,...point)*u/8):railInFront(g,point,u,depth.rear)?1:0;
  if(a<=0)continue;
  for(const p of g.planes)if(intersect(bounds,p.box))active.push({p,a,rail:g.kind==="rail",id:p.id});
  if(g.id==="lab-bench"&&intersect(bounds,PUPPY_BOX))active.push({p:{box:PUPPY_BOX},a,rail:false,id:"lab-puppy-dynamic",dynamic:true});
 }
 const phase=Math.round(45-pose.dy),fake=new Uint8Array(64*48);
 for(let y=14-phase;y<=30-phase;y++)for(let x=24;x<=40;x++)if(y>=0)fake[y*64+x]=50+(x*7+y*11+phase)%206;
 const alpha=new Uint8Array(w*h);let maskedPixels=0,covered=0;
 for(let py=0;py<h;py++)for(let px=0;px<w;px++){
  const wx=(ox+px+.5-tx)/sx,wy=(oy+py+.5-ty)/sy;let object=0,rail=0;
  for(const a of active){const p=a.p,[l,t,bw,bh]=p.box,ax=sx*l+tx-ox-.5,ay=sy*t+ty-oy-.5;
   if(px<Math.ceil(ax)||px>=Math.ceil(ax+sx*bw)||py<Math.ceil(ay)||py>=Math.ceil(ay+sy*bh))continue;
   let n=0;
   if(a.dynamic){const x=(wx-l)*64/bw,y=(wy-t)*48/bh;if(x>=0&&x<64&&y>=0&&y<48)n=lerpAlpha(fake,64,48,x-.5,y-.5);}
   else n=lerpAlpha(p.alpha,p.w,p.h,(px-ax)*p.w/(sx*bw)-.5,(py-ay)*p.h/(sy*bh)-.5);
   n*=a.a;if(a.rail)rail+=n*(1-rail/255);else object+=n*(1-object/255);
  }
  const level=object<78?0:object<139?1:object<206?2:3;
  if(level&&(wx-(point[0]+1/u))**2+(wy-(point[1]-18/u))**2<(11.5/u)**2)covered+=level;
  const a=Math.round(255*(1-[0,.20,.43,.62][level])*(1-rail/255));alpha[py*w+px]=a;if(a<255)maskedPixels++;
 }
 return {alpha,report:{maskedPixels,overlap:covered*4*u*u/(sx*sy)>600},order:active.map(a=>a.id)};
}
let cpuCases=0,maskPixels=0,changedPose=false,dynamicHopWitness=false,firstPose;
for(const [cohort,point] of Object.entries(found))for(const [stride,reduced] of [[0,false],[.35,false],[.60,false],[1,true]]){
 const timestamp=Math.floor(cpuCases/4)*2+stride,revision=cpuCases+1,clock={revision,t:timestamp,reduced,visible:true,wallMs:0},ctx={clock,view:{unit:1}};
 const e=labOwner.advance({revision,t:timestamp,reduced});
 if(stride===0)assert(labOwner.click(hit,timestamp,false));
 if(cohort!=="bench"&&Math.round(45-e.state.pose.dy)>0)dynamicHopWitness=true;
 firstPose??=e.state.key;changedPose||=firstPose!==e.state.key;
 labShared.pointer({type:"pointermove"},{point,unit:1},ctx);const f=labShared.advance(ctx),band=f.band,key="hook:avatar/"+band;
 assert.throws(()=>labShared.runtimeSnapshot([key]),/dynamic puppy depth/);
 const playerSnapshot=labShared.heldLabSourceSnapshot(),group=playerSnapshot.slots[key].commands.find(c=>c.kind==="avatar-depth");
 const puppyEffect=labOwner.frameEffect(),frame=sourceFrame(playerSnapshot,puppyEffect),compiler=sourceCompiler(key);
 for(const [scaleX,scaleY,offsetX,offsetY] of [[1,1,0,0],[1.37,1.21,2.625,-3.5],[.73,.82,-.37,.61]]){
  const projection={scaleX,scaleY,offsetX,offsetY,unit:1},compiled=compiler.compose(frame,{unit:1,projection:[scaleX,scaleY,offsetX,offsetY]}),pair={frame,playerSnapshot,group,puppyEffect,compiled},input={owner:labOwner,depth,sizes,projection},actual=heldOriginalPuppyCpuDepth(pair,input),expected=literal(group,e.state.pose,projection,actual.rect);
  assert(compiled.commands.indexOf(puppyEffect)<compiled.commands.indexOf(group));assert(Object.isFrozen(compiled.commands));
  assert.throws(()=>heldOriginalPuppyCpuDepth(pair,{...input,projection:{...projection,offsetX:offsetX+.125}}),/exact compiled CSS/);
  assert.deepEqual(actual.alpha,expected.alpha);assert.deepEqual(actual.report,expected.report);assert.deepEqual(actual.order,expected.order);
  assert.equal(actual.needsAlpha,cohort!=="bench");assert.equal(actual.prepares,Number(actual.needsAlpha));assert(!actual.locatorEligible&&!actual.locatorAdmitted&&!actual.dynamicDepthAdmitted&&!actual.actualUpload);
  assert.throws(()=>heldOriginalPuppyCpuDepth(pair,{...input,owner:{...labOwner}}),/foreign owner/);
  assert.throws(()=>heldOriginalPuppyCpuDepth(pair,{...input,depth:{...depth}}),/foreign owner/);
  maskPixels+=actual.alpha.length;
 }
 cpuCases++;
}
assert(changedPose&&dynamicHopWitness);labReg.reg.dispose();labOwner.dispose();
console.log(JSON.stringify({sourceOnly:true,cpuCases,projections:cpuCases*3,dynamicHopWitness,maskPixels,originalOrderScalarDoubleParity:true,labRuntimeHeld:true,locatorHeld:true,actualUpload:false,releaseGatePass:false}));

// Last joint readiness fault: real privately branded puppy participant with
// verified source lease, staged screen/gesture fixtures. If commit consulted
// hidden/source/now again, pure-commit success case would throw after two
// accepted metadata commits. Failure cases reject before all commit counters.
let preparedFaults=0;
for(const [i,mode] of ["hidden","revoked","throw","pure"].entries()){
 const source=createNativePuppySource({map,depth,hidden:()=>hidden,factory:factory([])}),reg=await registry(10+i);reg.attach(source);
 const effect=source.advance({revision:0,t:0,reduced:false}),crt={};
 let phase="plan",inject=0,screenCommits=0,gestureCommits=0,parks=0,transfers=0;
 const screenToken={crt,plan:{pixels:1},dirty:true,bytes:4},gestureToken={combinedPixels:2,pixels:1,combinedBytes:8,dirty:true,dirtyPixels:1};
 const screen={planFrame:()=>screenToken,writePlan:(p,guard)=>guard(),readyPlan:()=>true,commitPlan(){screenCommits++;phase="commit";},abortPlan(){parks++;},park(){},guardBatch(){}};
 const gesture={planFrame:()=>gestureToken,writePlan:(p,guard)=>guard(),readyPlan(){phase="last-ready";return true;},commitPlan(){gestureCommits++;},abortPlan(){parks++;},park(){}};
 const gl={TEXTURE0:0,TEXTURE_2D:1,UNPACK_PREMULTIPLY_ALPHA_WEBGL:2,UNPACK_FLIP_Y_WEBGL:3,RGBA:4,UNSIGNED_BYTE:5,activeTexture(){},bindTexture(){},pixelStorei(){},texSubImage2D(){transfers++;}};
 const participant=createHeldPuppyGpuParticipant(gl,source.rasterPort,{}, {reservation:planHeldPuppyReservation(sizes,depth),hidden(){
  if(phase==="commit")throw Error("fallible hidden callback after commit began");
  if(phase==="last-ready"&&mode!=="pure"){inject++;if(mode==="hidden")return true;if(mode==="throw")throw Error("last ready injected error");reg.reg.dispose();}
  return false;
 }});
 const tx=createSharedActorTransaction(screen,gesture,{puppy:participant,hidden:()=>false,now:()=>{if(phase==="commit")throw Error("fallible timing callback after commit began");return 0;}});
 if(mode==="pure"){
  assert(tx.prepare([],crt,[],[1,1,0,0],[effect]));assert.equal(screenCommits,1);assert.equal(gestureCommits,1);assert.equal(participant.snapshot().uploads,1);assert.equal(tx.snapshot().acceptedBytes,12296);assert.equal(transfers,1);assert.equal(parks,0);phase="done";assert.equal(participant.sprite(effect).key,"puppy-raster");
 }else{
  assert.throws(()=>tx.prepare([],crt,[],[1,1,0,0],[effect]),/HOLD shared actor transaction ready/);assert.equal(inject,1);assert.equal(screenCommits,0);assert.equal(gestureCommits,0);assert.equal(participant.snapshot().uploads,0);assert.equal(tx.snapshot().acceptedBytes,0);assert.equal(tx.snapshot().frames,0);assert.equal(parks,2);assert(!participant.snapshot().current);assert.equal(participant.snapshot().failures,1);preparedFaults++;
 }
 reg.reg.dispose();source.dispose();
}
console.log(JSON.stringify({sourceOnly:true,preparedFaults,pureCommitNoFallibleCallbacks:true,actualUpload:false,releaseGatePass:false}));

console.log(JSON.stringify({sourceOnly:true,poses:rev,actualSharedPostCloneAndCompilerWitness:true,originalOperationLogs:true,poseVaryingFakeAlpha:true,clickArm:true,depthPlaneCount:atlas.planes.length,depthAdmission:false,actualUpload:false,releaseGatePass:false}));
