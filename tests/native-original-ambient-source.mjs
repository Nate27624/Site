// Exact combined optional source assembly: shared original cat/mug/player/UI,
// one scheduler and owner, mock GPU and UI only. No browser/performance claim.
import assert from "node:assert/strict";import fs from "node:fs";import crypto from "node:crypto";
import {createMultiRegionAssembly,MULTI_CAPS,MULTI_PROJECTED_CAT_CAPS,projectedMugTargets} from "../labs/world/native-multi-region.js";
import {planTexturePages} from "../labs/world/gpu-packed-backend.js";
import {createAtlasActorSystem} from "../labs/world/gpu-atlas-actors.js";
import {SIMPLE_ATLAS_IDS,SIMPLE_ATLAS_CAPS,lowerAtlasBatch} from "../labs/world/gpu-simple-atlas.js";
import {createNativeVectorRecorder,NativePath} from "../labs/world/gpu-native-vector-witness.js";
import {extendNativePondAssembly,POND_HELD_ANIMALS} from "../labs/world/native-pond-assembly.js";
import {createWorldPond} from "../labs/world/pond-simulation.js";
import {validateScopedCommands} from "../labs/world/gpu-scoped-command-pass.js";
import {createNativeWorldRuntime,validateNativeWorldAssembly} from "../labs/world/native-world-runtime.js";
import {createNativeScenePlan} from "../labs/world/native-scene-order.js";
import {NATIVE_ASSET_ALIASES} from "../labs/world/native-asset-contract.js";
import {createNativeMailboxHit,MAIL_MASKS} from "../labs/world/native-mailbox-provider.js";
import {spriteHit} from "../labs/world/sprite-hit.js";
import {createProjectedActorOwner,PROJECTED_TARGET_LIMITS} from "../labs/world/native-projected-actor-owner.js";
import {createCombinedProjectedLoungeSpecs,COMBINED_PROJECTED_LOUNGE_LIMITS} from "../labs/world/native-projected-lounge-catalog.js";
import {extendNativeOriginalAmbientAssembly,lampHit,lanternCommands,lowerBlossomTree} from "../labs/world/native-original-ambient.js";
import {createBlossomGpuController} from "../labs/world/gpu-blossom.js";
import {spriteTokens} from "../labs/world/gpu-command-stream.js";
import {compileShapeCommands,SHAPE_STRIDE} from "../labs/world/gpu-native-shapes.js";
import {planDenseImmutableTexturePages} from "../labs/world/gpu-dense-immutable-atlas.js";
const manifest=JSON.parse(fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json")),rows=new Map(manifest.files.map(r=>[r.destination,r])),gr="labs/world/art/native-mailbox-glyphs/";
const hash=b=>crypto.createHash("sha256").update(b).digest("hex");
const glyphRaw=fs.readFileSync(gr+"manifest.json");assert.equal(hash(glyphRaw),"6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d");const glyphs=JSON.parse(glyphRaw).glyphs;assert.equal(Object.keys(glyphs).length,12);
for(const [k,r] of Object.entries(glyphs)){const b=fs.readFileSync(gr+k+".png");assert.equal(b.length,r.bytes);assert.equal(hash(b),r.sha256);}
function bytes(k){const r=rows.get(NATIVE_ASSET_ALIASES[k].path);assert.ok(r,k);const b=fs.readFileSync(r.source);assert.equal(b.length,r.bytes);assert.equal(hash(b),r.sha256);return new Uint8Array(b);}
const map=JSON.parse(new TextDecoder().decode(bytes("worldMap"))),normal=createMultiRegionAssembly(map),cat=createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true}),mug=createMultiRegionAssembly(map,{includeProjectedMug:true}),combined=()=>createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true});
assert.equal(normal.capabilities,MULTI_CAPS);assert.equal(normal.fixture.slotKeys.length,30);
assert.equal(cat.fixture.slotKeys.length,37);assert(!cat.fixture.routes.includes("mugs"));
assert.equal(mug.fixture.slotKeys.length,33);assert(!mug.fixture.routes.includes("cat"));
assert.throws(()=>createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true}),/isolated/);
assert.throws(()=>createMultiRegionAssembly(map,{includeCombinedProjectedLounge:true}),/requires explicit/);
const expanded=(observe=null)=>extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,observe}),map,{observe}),map,{observe});
const testAssembly=expanded(),validation=validateNativeWorldAssembly(testAssembly);
assert.equal(testAssembly.pointerOwner,"player-room");assert.deepEqual(Object.keys(testAssembly.owners).sort(),["decorative-ambient","exterior-orrery","kitchen","library","mailbox-ui","original-ambient","player-room","pond"]);assert.equal(testAssembly.fixture.slotKeys.length,51);assert.equal(testAssembly.fixture.excludedSlotKeys.length,9);assert.equal(testAssembly.maxCommands,1500);assert.ok(POND_HELD_ANIMALS.every(k=>testAssembly.fixture.excludedSlotKeys.includes(k)));
assert.deepEqual(validation.routes,["desk","mailbox","mugs","cat","lounge-seats","kitchen","pond","scope","city","orrery","journal","shelves","lamp","blossom"]);
assert.equal(testAssembly.effects.cat.maxCommands,8);assert.equal(testAssembly.effects["coffee-table"].maxCommands,5);
assert(testAssembly.effects.cat.requires.includes("projected-authored-target")&&testAssembly.effects["coffee-table"].requires.includes("projected-authored-target"));
assert.deepEqual(createNativeScenePlan(map).filter(s=>testAssembly.fixture.slotKeys.includes(s.key)).map(s=>s.key),testAssembly.fixture.slotKeys);
const textureSizes=Object.fromEntries(testAssembly.fixture.inputKeys.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture").map(k=>[k,NATIVE_ASSET_ALIASES[k].supplemental?glyphs[k].size:rows.get(NATIVE_ASSET_ALIASES[k].path).dimensions]));

const oldSizes=Object.fromEntries(Object.entries(textureSizes).filter(([k])=>k!=="branches")),oldDense=planDenseImmutableTexturePages(oldSizes,{maxDim:4096,maxPixels:20_000_000,maxPages:2});
assert.equal(oldDense.pixels,17122030);assert.equal(Object.keys(textureSizes).length,54);
assert.throws(()=>planDenseImmutableTexturePages(textureSizes),/catalog/);
const atlasPlan=planDenseImmutableTexturePages(textureSizes,{maxDim:4096,maxPixels:20_000_000,maxPages:2,includeBlossom:true});
assert.equal(atlasPlan.pixels,17777160);assert.equal(atlasPlan.sourcePixels,16476022);assert.equal(atlasPlan.pages.length,2);assert.deepEqual(atlasPlan.pages.map(p=>[p.width,p.height]),[[3695,3340],[1910,2846]]);
assert.deepEqual(atlasPlan.locations.get("branches"),{page:1,x:2,y:2505,width:499,height:339});
for(const [k,v] of oldDense.locations)assert.deepEqual(atlasPlan.locations.get(k),v);
assert.throws(()=>planDenseImmutableTexturePages({...textureSizes,branches:[498,339]},{includeBlossom:true}),/dimensions/);
assert.throws(()=>planDenseImmutableTexturePages(textureSizes,{includeBlossom:true,maxPixels:17_700_000}),/budget/);
assert(lampHit([528+(72-32)*66/85,163+(164-112)*70/94]));assert(!lampHit([528,163]));
const motion=JSON.parse(new TextDecoder().decode(bytes("blossomMotion")));
const treeCheck=createBlossomGpuController(map,motion,{tokens:spriteTokens({branches:textureSizes.branches}),reducedPolicy:"c75"});
let treeFrames=0;
for(const reduced of [false,true]){
 assert(treeCheck.scatter(0,reduced));
 for(let i=0;i<240;i++){
  const t=i/60,f=treeCheck.advance(treeFrames++,t,reduced),tree=lowerBlossomTree(f);
  assert.equal(tree[0].kind,"clip-push");assert.equal(tree.at(-1).kind,"clip-pop");
  assert.deepEqual(tree.filter(c=>c.kind!=="shape"&&c.kind!=="clip-push"&&c.kind!=="clip-pop"),f.tree.commands.filter(c=>c.kind!=="shape"));
  assert.equal(f.tree.commands.filter(c=>c.kind==="shape").length,tree.filter(c=>c.kind==="shape").length);
  for(const cs of [tree,f.pond.commands,lanternCommands(t,0)]){
   const shapes=cs.filter(c=>c.kind==="shape");compileShapeCommands(shapes,[1,1,0,0],new Float32Array(shapes.length*SHAPE_STRIDE),new Float32Array(1024));
  }
 }
}
assert.equal(treeFrames,480);
const hitMailbox=createNativeMailboxHit(map,Object.fromEntries(Object.keys(MAIL_MASKS).map(k=>[k,bytes(k+"Hit")])));
const mugHits=projectedMugTargets(map,{textureSizes,bytes});assert.deepEqual(mugHits,{"mug-left":[463.5,449.5],"mug-right":[550.5,449.5]});
const originalSpecs=createCombinedProjectedLoungeSpecs();assert.equal(Object.keys(originalSpecs).length,4);
const specs=Object.fromEntries(Object.entries(originalSpecs).map(([k,s])=>[k,{...s,paint(){}}]));
function fakeOwner(limits=COMBINED_PROJECTED_LOUNGE_LIMITS,sourceSpecs=specs){
 let maxLive=0,serial=0;const live=new Set(),ops=[];
 const gl=new Proxy({getParameter:()=>1024,createVertexArray:()=>({}),createTexture(){const q={id:++serial};live.add(q);maxLive=Math.max(maxLive,live.size);ops.push(["alloc",q.id]);return q;},deleteTexture(q){assert(live.delete(q));ops.push(["release",q.id]);},getUniformLocation:()=>({}),texSubImage2D(){ops.push(["upload"]);}},{get:(o,k)=>k in o?o[k]:typeof k==="string"&&k===k.toUpperCase()?0:()=>{}});
 const owner=createProjectedActorOwner(gl,sourceSpecs,{limits,makeCanvas:()=>({width:1,height:1,getContext:()=>({reset(){},setTransform(){}})}),makeProgram:()=>({}),now:()=>0});
 return {owner,ops,live,max:()=>maxLive};
}
assert.throws(()=>fakeOwner(PROJECTED_TARGET_LIMITS),/invalid owner budget/); // four catalog not default
assert.throws(()=>fakeOwner({...COMBINED_PROJECTED_LOUNGE_LIMITS,maxTargets:3}),/exclusive source catalog/);
assert.throws(()=>fakeOwner({...COMBINED_PROJECTED_LOUNGE_LIMITS,maxResidentPixels:20001}),/exclusive source catalog/);
const badSpecs={...specs,"cat-pet-arm":{...specs["cat-pet-arm"],exclusiveGroup:""}};
assert.throws(()=>fakeOwner(COMBINED_PROJECTED_LOUNGE_LIMITS,badSpecs),/exclusive source group/);
function find(box,pred){const [x,y,w,h]=box;let best=null,e=Infinity;for(let v=y+.5;v<y+h;v++)for(let u=x+.5;u<x+w;u++){const a=(u-x-w/2)**2+(v-y-h/2)**2;if(a<e&&pred([u,v])){e=a;best=[u,v];}}assert.ok(best);return best;}
const B=map.boxes.cat,catMask=bytes("catHit"),units=[.27,1,1.3],left=find([B[0],B[1],B[2]/2,B[3]],p=>units.every(u=>spriteHit(catMask,map.catSprite.size,B,p,u))),right=find([B[0]+B[2]/2,B[1],B[2]/2,B[3]],p=>units.every(u=>spriteHit(catMask,map.catSprite.size,B,p,u))),mail=find(map.boxes.mailbox,p=>units.every(u=>hitMailbox(p,u)));
const meta=JSON.parse(new TextDecoder().decode(bytes("pondMap"))),original=createWorldPond(bytes("pondWaterHit"),meta.mask.bankBox),flight=map.boxes["pond-flight"],toSource=p=>[15+(p[0]-flight[0])*560/flight[2],605+(p[1]-flight[1])*340/flight[3]];
const food=find(map.boxes["pond-surface"],p=>original.canFeed(...toSource(p))&&!([map.boxes["frog-hit"],map.boxes["turtle-hit"]].some(([x,y,w,h])=>p[0]>=x&&p[0]<=x+w&&p[1]>=y&&p[1]<=y+h)));
const scopeBytes=bytes("scopeHit"),cityBytes=bytes("cityHit");
const scopeHit=find(map.boxes["brass-scope"],p=>units.every(u=>spriteHit(scopeBytes,[158,203],map.boxes["brass-scope"],p,u)));
const cityHit=find(map.boxes["sky-city"],p=>units.every(u=>spriteHit(cityBytes,[333,165],map.boxes["sky-city"],p,u)&&!spriteHit(scopeBytes,[158,203],map.boxes["brass-scope"],p,u)));
let totals={actions:0,modalActions:0,draws:0,transitions:0,queueWitness:0,maxActive:0,maxResident:0,maxUpload:0,mounts:0,uploads:0};let savedCat=null,savedMug=null;
for(const unit of [1.252900232,.27827380952380953])for(const reduced of [false,true]){
 const obs=new Map(),reference=createAtlasActorSystem(map,{actorIds:SIMPLE_ATLAS_IDS,capabilities:SIMPLE_ATLAS_CAPS,makeRecorder:createNativeVectorRecorder,Path:NativePath,hitMasks:{scope:scopeBytes,city:cityBytes,orrery:bytes("orreryHit")}});let refEvents=0;
 const assembly=expanded((id,s,c)=>{obs.set(id,{...s,clock:c});if(id!=="exterior-orrery")return;
  assert.deepEqual(s.state.selectedControllers,{orrery:true,library:false});
  if(s.state.events!==refEvents){assert.equal(s.state.events,refEvents+1);assert(reference.action(s.state.lastTarget,s.state.lastActionAt,c.reduced));refEvents=s.state.events;}
  const f=reference.advance(c.revision,c.t,c.wallMs,c.reduced);assert.deepEqual(s.state.clockHands,f.state.clockHands);assert.equal(s.state.cityAge,f.state.cityAge);assert.equal(s.state.scopeAge,f.state.scopeAge);
  for(const b of f.batches)assert.deepEqual(s.slots["effect:"+b.id].commands,lowerAtlasBatch(b).commands);
 });
 class Doc extends EventTarget{hidden=false;}const doc=new Doc(),pending=new Map(),draws=[],errors=[];let serial=0,time=0,mounts=0,uploads=0,owner=null,motionAt=null,openedAt=null,uiArgs=null,submits=0,modalActions=0,lastGroup=null;
 const projection=unit<1?[unit*2,unit*2,16,633.625]:[unit,unit,118.051044,66.403712],width=unit<1?780:1920,height=unit<1?1688:1080,catOwner=fakeOwner();
 const assets={plan:{fullWorld:false},textureSizes,json:k=>k==="pondMap"?meta:k==="blossomMotion"?motion:map,bytes,glyphManifest:k=>{assert.equal(k,"mailGlyphManifest");return glyphs;},upload:make=>{uploads++;return make({images:{},sizes:textureSizes,hidden:()=>doc.hidden});}};
 const rt=createNativeWorldRuntime({...assembly,doc,registryFactory:()=>({async load(){return assets;},dispose(){}}),backendFactory:()=>({capabilities:assembly.capabilities,draw(cmds){
  validateScopedCommands(cmds.filter(c=>c.kind!=="avatar-depth"),{allowProjectedTargets:true,allowShadowGroups:true});assert.equal(cmds.filter(c=>c.kind==="native-sprite-shadow-group").length,2);assert(cmds.length<=1500);
  const groups=cmds.filter(c=>c.kind==="projected-authored-target"),groupNames=new Set(groups.map(c=>originalSpecs[c.key].exclusiveGroup));
  assert(groups.length<=2&&groupNames.size<=1);const group=groups.length?[...groupNames][0]:null;
  if(group&&lastGroup&&group!==lastGroup)totals.transitions++;
  if(group)lastGroup=group;
  assert(catOwner.owner.prepare(groups,projection,{restoreParent(){}}));for(const c of groups){assert(Object.isFrozen(c.state));catOwner.owner.sample(c,width,height);if(c.key==="cat-pet-arm")savedCat=c;if(c.key==="mug-sip-arm")savedMug=c;}
  const snap=catOwner.owner.snapshot();assert.equal(snap.catalogTargets,4);assert.deepEqual(snap.activeKeys,groups.map(c=>c.key));assert(snap.targetCount<=2&&snap.residentPixels<=20000&&snap.lastUploadBytes<=80000&&catOwner.max()<=2);
  assert.equal(catOwner.live.size,snap.targetCount);totals.maxActive=Math.max(totals.maxActive,snap.targetCount);totals.maxResident=Math.max(totals.maxResident,snap.residentPixels);totals.maxUpload=Math.max(totals.maxUpload,snap.lastUploadBytes);
  draws.push(structuredClone(cmds));return true;
 },dispose(){catOwner.owner.dispose();}}),
 uiFactory(a){mounts++;uiArgs=a;const port=a.pointer.uiPort;assert(port);return {blocked:()=>!!owner,state:()=>({owner,mailbox:{open:owner==="mailbox",motionAt,openedAt}}),hitMailbox:(p,u)=>!owner&&hitMailbox(p,u),activateMailbox(p,u,timestamp){if(owner||!hitMailbox(p,u))return false;assert(Number.isFinite(timestamp));const c=a.context();assert(port.release("mailbox",c));owner="mailbox";openedAt=c.clock.t;if(!reduced)motionAt=c.clock.t;modalActions++;a.stateChanged();return true;},needsFrame:()=>false,flush(){},notePointer(){},resize(){},afterSubmit(frame){submits++;assert(frame.rooms["player-room"]&&frame.rooms["mailbox-ui"]);},park(){},dispose(){}};},
 readView:()=>({unit,skyScale:1,projection,rects:[[0,0,width,height]]}),projectPointer:e=>({point:[e.clientX,e.clientY],unit}),request(fn){const id=++serial;pending.set(id,fn);return id;},cancel:id=>pending.delete(id),now:()=>time,wallNow:()=>1700000000000+time,reduced:()=>reduced,debugTrace:true,debugInputQueue:true,onError:e=>errors.push(String(e))});
 function tick(n=1){for(let i=0;i<n&&pending.size;i++){assert.equal(pending.size,1);time+=1000/60+.001;const [id,fn]=pending.entries().next().value;pending.delete(id);fn(time);assert.deepEqual(errors,[]);}}
 const evt=(type,p)=>({type,clientX:p[0],clientY:p[1],isTrusted:true,isPrimary:type!=="click",button:0,pointerId:1,pointerType:"mouse",timeStamp:time,relatedTarget:null});
 function click(p){const prior=rt.snapshot().hitActions;for(const type of ["pointermove","pointerdown","pointerup","click"])assert(rt.handlePointer(evt(type,p)));const queued=rt.snapshot().inputQueueWitness.pending;assert(queued.length>=3&&queued.at(-1).type==="click");for(let i=0;i<4&&rt.snapshot().queuedInput;i++)tick();assert.equal(rt.snapshot().queuedInput,0,"Click queue drained");assert.equal(rt.snapshot().hitActions,prior+1,"One shared route action");const drained=rt.snapshot().inputQueueWitness.lastDrained;assert(drained.some(x=>x.type==="click"&&x.hitActionsAfter===prior+1&&queued.some(q=>q.serial===x.serial)));totals.queueWitness++;}
 const player=()=>obs.get("player-room").state,keys=()=>catOwner.owner.snapshot().activeKeys;
 function until(pred,max=150){for(let i=0;i<=max;i++){if(pred())return;tick();}assert.fail("Source phase not reached");}
 function pet(side){until(()=>player().petPose?.kind==="petting"&&player().hand?.reach>.99);assert.equal(player().petPose.side,side);assert.equal(player().riders,1);assert.equal(player().sipPose,null);assert.deepEqual(keys(),["cat-pet-arm","cat-pet-glove-heart"]);}
 function drink(side){until(()=>player().sipPose?.contact>.99&&player().sipPose.holding);assert.equal(player().sipPose.name,side);assert.equal(player().riders,1);assert.equal(player().petPose,null);assert.deepEqual(keys(),["mug-sip-arm","mug-sip-glove"]);assert(player().sipPose.clearance>=2.25);}
 const ready=rt.start();for(let i=0;i<100&&rt.snapshot().status!=="first-frame"&&rt.snapshot().status!=="failed";i++)await new Promise(r=>setImmediate(r));assert.equal(rt.snapshot().status,"first-frame",rt.snapshot().failure);tick();await ready;
 assert.equal(mounts,1);assert.equal(uploads,1);assert.equal(rt.snapshot().trace.length,51);
 click([528+(72-32)*66/85,163+(164-112)*70/94]);assert.equal(obs.get("original-ambient").state.lights,1);click([21,321]);assert.equal(obs.get("original-ambient").state.scatters,1);assert.equal(obs.get("original-ambient").state.tree.reduced,reduced);assert.equal(obs.get("original-ambient").state.tree.policy,"c75");
 if(!reduced){click(scopeHit);assert.equal(obs.get("exterior-orrery").state.lastTarget,"brass-scope");click(cityHit);assert.equal(obs.get("exterior-orrery").state.lastTarget,"sky-city");}
 click(food);tick(40);assert.equal(obs.get("pond").state.pond.feeds,1);
 if(!reduced){click([590.5,292.5]);assert.equal(obs.get("library").state.target,"open-journal");}
 click(left);pet("left");
 click(mugHits["mug-left"]);drink("left");
 click(right);pet("right");
 click(mugHits["mug-right"]);drink("right");
 click(mail);until(()=>owner==="mailbox"&&player().overlay==="mailbox");assert.equal(player().sipPose,null);assert.equal(player().petPose,null);assert.deepEqual(keys(),[]);assert.equal(catOwner.live.size,0,"Mailbox releases all projected targets");assert.equal(obs.get("mailbox-ui").state.mailbox.motionAt,motionAt);if(!reduced){tick(45);assert(obs.get("mailbox-ui").slots["effect:mail-flag"].commands.length>0);assert(obs.get("mailbox-ui").slots["effect:mail-letter"].commands.length>0);}else assert.equal(motionAt,null);
 assert(uiArgs.pointer.uiPort.close("mailbox",uiArgs.context()));owner=null;uiArgs.stateChanged();tick(3);assert.equal(player().overlay,null);
 click(mugHits["mug-left"]);drink("left");
 assert(uiArgs.pointer.uiPort.release("dailyDive",uiArgs.context()));owner="dailyDive";modalActions++;uiArgs.stateChanged();until(()=>player().overlay==="dailyDive"&&player().menuOpen);assert.equal(player().sipPose,null);assert.equal(player().riders,0,"Daily Dive owns pointer, no native rider");assert.deepEqual(keys(),[]);assert.equal(catOwner.live.size,0,"Daily Dive releases all projected targets");
 assert(uiArgs.pointer.uiPort.close("dailyDive",uiArgs.context()));owner=null;uiArgs.pointer.uiPort.resume([355,304],uiArgs.context());uiArgs.stateChanged();tick(3);assert.equal(player().overlay,null);assert(player().ordinary);
 click(mugHits["mug-right"]);drink("right");until(()=>!player().sipPose&&player().ordinary);assert.equal(player().riders,1);assert.deepEqual(keys(),[]);
 const prior=rt.snapshot();assert.equal(prior.hitActions,reduced?10:13);assert(rt.handlePointer(evt("pointerleave",[0,0])));const pendingWitness=rt.snapshot().inputQueueWitness.pending;assert.equal(pendingWitness.length,1);assert.equal(pendingWitness[0].type,"pointerleave");for(let i=0;i<4&&rt.snapshot().queuedInput;i++){assert(pending.size,"Queued leave wakes one scheduler");tick();}const after=rt.snapshot();assert.equal(after.queuedInput,0,"Bounded native queue drain");assert.equal(after.hitActions,reduced?10:13);assert.equal(after.rejectedInput,0,"No rejected trusted route");assert(after.inputQueueWitness.lastDrained.some(x=>x.serial===pendingWitness[0].serial&&x.type==="pointerleave"&&x.hitActionsBefore===prior.hitActions&&x.hitActionsAfter===prior.hitActions));totals.queueWitness++;
 assert.equal(mounts,1);assert.equal(uploads,1);assert.equal(submits,draws.length);assert.deepEqual(errors,[]);totals.actions+=after.hitActions;totals.modalActions+=modalActions;totals.draws+=draws.length;totals.mounts+=mounts;totals.uploads+=uploads;rt.dispose();assert.equal(pending.size,0,"Single scheduler disposed");assert.equal(catOwner.live.size,0,"All projected textures disposed");
}
assert(savedCat&&savedMug);
const bad=fakeOwner();assert.throws(()=>bad.owner.prepare([savedCat,savedMug],[1,1,0,0],{restoreParent(){}}),/mutually exclusive source groups/);assert.equal(bad.live.size,0);assert.equal(bad.owner.snapshot().uploads,0);bad.owner.dispose();
assert.equal(totals.actions,46);assert.equal(totals.modalActions,8);assert.equal(totals.queueWitness,50);assert.equal(totals.maxActive,2);assert(totals.transitions>=8);
console.log(JSON.stringify({...totals,sourceOnly:true,slots:51,excluded:9,treeFrames,atlasPixels:atlasPlan.pixels,oneSharedPlayer:true,fullWorld:false,performanceMeasured:false}));
