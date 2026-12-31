// Source-only integration test. Exact c75 map and masks; mocked GPU sink,
// not browser raster or speed qualification. Run from repository root.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {createMultiRegionAssembly,MULTI_EFFECTS} from "../labs/world/native-multi-region.js";
import {createNativeWorldRuntime,validateNativeWorldAssembly} from "../labs/world/native-world-runtime.js";
import {createNativeScenePlan,compileNativeScene,compileScopedNativeScene} from "../labs/world/native-scene-order.js";
import {NATIVE_ASSET_ALIASES} from "../labs/world/native-asset-contract.js";
import {createKitchenActors,paintKitchenActor} from "../labs/world/kitchen-actors.js";
import {createOrreryController} from "../labs/world/orrery-atlas.js";
import {spriteTokens,createSpriteRecorder} from "../labs/world/gpu-command-stream.js";
import {spriteHit} from "../labs/world/sprite-hit.js";
import {createWorldDrive} from "../labs/world/player-drive.js";
import {activeDepth,prepareDepthOcclusion} from "../labs/world/depth-occlusion.js";
import {kitchenAvatarBand,KITCHEN_ROIS} from "../labs/world/kitchen-gpu-scene.js";
const stage=process.argv[2],root="labs/world/art/frozen-c75/",manifest=JSON.parse(readFileSync(root+"full-world-manifest.json","utf8"));
const rows=new Map(manifest.files.map(r=>[r.destination,r]));
function bytes(k){const row=rows.get(NATIVE_ASSET_ALIASES[k].path);assert.ok(row,k);const b=readFileSync(stage?stage+"/"+row.destination:row.source);assert.equal(createHash("sha256").update(b).digest("hex"),row.sha256);return new Uint8Array(b);}
const map=JSON.parse(new TextDecoder().decode(bytes("worldMap"))),full=createNativeScenePlan(map);
const clocked=new Map(),obs=(id,s,c)=>clocked.set(id,{...s,clock:c});
const assembly=createMultiRegionAssembly(map,{observe:obs,includeDecorativeAmbient:true}),scope=assembly.fixture.slotKeys,excluded=assembly.fixture.excludedSlotKeys;
assert.equal(MULTI_EFFECTS.length,11);assert.equal(new Set([...scope,...excluded]).size,full.length);
assert.deepEqual(full.filter(s=>scope.includes(s.key)).map(s=>s.key),scope);
assert.deepEqual(full.filter(s=>!scope.includes(s.key)).map(s=>s.key),excluded);
assert.equal(scope.filter(k=>k.startsWith("plate:")).length,9);
const uiAssembly=createMultiRegionAssembly(map,{includeUi:true});const uiValidation=validateNativeWorldAssembly(uiAssembly);
assert.equal(uiAssembly.fixture.slotKeys.length,34);assert.equal(uiAssembly.fixture.excludedSlotKeys.length,26);assert.equal(uiAssembly.fixture.effects.length,15);
assert.deepEqual(uiValidation.routes,["desk","mailbox","lounge-seats","kitchen","orrery"]);assert.ok(uiAssembly.owners["mailbox-ui"]);assert.ok(uiAssembly.fixture.inputKeys.includes("mailGlyphManifest"));assert.equal(uiAssembly.fixture.inputKeys.filter(k=>k.startsWith("mail-glyph-")).length,12);
assert.throws(()=>validateNativeWorldAssembly({...assembly,fixture:null}),/Missing\/unexpected native effect/);
assert.throws(()=>compileNativeScene(map,{textureSizes:{},scopePlan:full.slice(0,1)}),/Missing native/);
assert.throws(()=>compileScopedNativeScene(map,{scopePlan:[full[2],full[0]],textureSizes:{}}),/Noncanonical/);
const refKitchen=createKitchenActors(map.kitchenActors),refOrrery=createOrreryController();
class Doc extends EventTarget{hidden=false;set(h){this.hidden=h;this.dispatchEvent(new Event("visibilitychange"));}}
const doc=new Doc(),pending=new Map(),draws=[],errors=[];let serial=0,time=0,uploads=0,loads=0;
const sizes=Object.fromEntries(assembly.fixture.inputKeys.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture").map(k=>[k,rows.get(NATIVE_ASSET_ALIASES[k].path).dimensions]));
const assets={plan:{fullWorld:false},textureSizes:sizes,json:key=>{assert.equal(key,"worldMap");return map;},bytes,
 upload(make){uploads++;return make({images:{},sizes,hidden:()=>doc.hidden});}};
const config={...assembly,doc,registryFactory:()=>({async load(req){loads++;assert.equal(req.fixture.id,assembly.fixture.id);return assets;},dispose(){}}),
 backendFactory:()=>({draw(cmds){assert.equal(doc.hidden,false);draws.push(structuredClone(cmds));return true;},dispose(){}}),
 readView:()=>({unit:1,skyScale:1,projection:[1,1,0,0],rects:[[0,0,1344,756]]}),
 projectPointer:e=>({point:[e.clientX,e.clientY],unit:1}),request(fn){const id=++serial;pending.set(id,fn);return id;},cancel:id=>pending.delete(id),now:()=>time,wallNow:()=>1700000000000+time,
 debugTrace:true,onError:e=>errors.push(String(e))};
const rt=createNativeWorldRuntime(config),turn=()=>new Promise(r=>setImmediate(r));
function tick(delta=17){assert.equal(pending.size,1);time+=delta;const [id,fn]=pending.entries().next().value;pending.delete(id);fn(time);assert.equal(errors.length,0,errors.join(";"));}
function evt(type,p){return {type,clientX:p[0],clientY:p[1],isTrusted:true,isPrimary:type!=="click",button:0,pointerId:1,pointerType:"mouse"};}
function click(p){for(const type of ["pointermove","pointerdown","pointerup","click"])assert.ok(rt.handlePointer(evt(type,p)));tick();}
function kitchenState(){return clocked.get("kitchen");}
function playerState(){return clocked.get("player-room");}
function exteriorState(){return clocked.get("exterior-orrery");}
function sameKitchen(ref){const s=kitchenState();assert.deepEqual(s.state.kitchen,ref.update(s.clock.t,s.clock.reduced));return s;}
function findPoint(box,predicate){const [x,y,w,h]=box;for(let v=y+.5;v<y+h;v+=1)for(let u=x+.5;u<x+w;u+=1)if(predicate([u,v]))return [u,v];throw Error("No real source hit "+box);}
const ready=rt.start();for(let i=0;i<50&&rt.snapshot().status!=="first-frame"&&rt.snapshot().status!=="failed";i++)await turn();
assert.equal(rt.snapshot().status,"first-frame",rt.snapshot().failure);tick(0);await ready;
assert.equal(rt.snapshot().fullWorld,false);assert.equal(scope.length,31);assert.equal(excluded.length,29);assert.equal(clocked.get("decorative-ambient").slots["effect:rocket-thruster"].commands.length,11);assert.deepEqual(rt.snapshot().trace.map(s=>s.key),scope);assert.equal(loads,1);assert.equal(uploads,1);
sameKitchen(refKitchen);assert.equal(exteriorState().state.orrerySerial,0);
const probe=createWorldDrive(map),depth=prepareDepthOcclusion(map.depthOcclusion,bytes("depthBytes"));
function findKitchenPoint(predicate){for(const [l,t,r,b] of KITCHEN_ROIS)for(let y=t+1;y<b;y+=2)for(let x=l+1;x<r;x+=2){const p=[x,y];probe.reset();const pose=probe.update(p,0,1,true);if(predicate(p,pose))return p;}throw Error("No actual kitchen proof pose");}
function move(p){assert.ok(rt.handlePointer(evt("pointermove",p)));tick();}
const rolling=findKitchenPoint((p,pose)=>pose.extension===1&&kitchenAvatarBand(map,p)==="front"&&!activeDepth(depth,p,1).length);move(rolling);
let raw=draws.at(-1);assert.ok(raw.filter(c=>c.kind==="shape"&&c.shape==="roundRect").length>=8);assert.ok(raw.some(c=>c.key==="playerCompact"));
const faded=findKitchenPoint((p,pose)=>pose.extension===1&&kitchenAvatarBand(map,p)==="front"&&activeDepth(depth,p,1).length>0);move(faded);for(let i=0;i<20;i++)tick();raw=draws.at(-1);
assert.equal(raw.filter(c=>c.kind==="avatar-depth").length,1);assert.ok(raw.find(c=>c.kind==="avatar-depth").commands.filter(c=>c.kind==="shape"&&c.shape==="roundRect").length>=8);
assert.ok(raw.some(c=>c.kind==="shape"&&c.shape==="radial"));
assert.equal(playerState().state.depthActive,true);
const pan=findPoint(map.boxes["kitchen-pan-0"],p=>refKitchen.hit(...p,0,false)==="kitchen-pan-0");
click(pan);let ks=kitchenState();assert.ok(refKitchen.action(...pan,ks.state.lastActionAt,false));sameKitchen(refKitchen);assert.equal(ks.state.lastTarget,"kitchen-pan-0");
for(let i=0;i<12;i++){tick();sameKitchen(refKitchen);}
ks=kitchenState();let tokens=spriteTokens(sizes),rec=createSpriteRecorder(tokens);paintKitchenActor(rec,tokens,map.kitchenActors,"kitchen-pan-0",ks.state.kitchen,map.boxes["kitchen-pan-0"]);assert.deepEqual(ks.slots["effect:kitchen-pan-0"].commands,rec.finish());
const fridge=findPoint(map.boxes["kitchen-fridge"],p=>refKitchen.hit(...p,ks.clock.t,false)==="kitchen-fridge");
click(fridge);ks=kitchenState();assert.ok(refKitchen.action(...fridge,ks.state.lastActionAt,false));sameKitchen(refKitchen);for(let i=0;i<40;i++){tick();sameKitchen(refKitchen);}assert.ok(kitchenState().state.kitchen.cell>0);
const stool=map.stools[0],meta=map.mediaMasks["stool-0"],mask=bytes("stool-0Hit"),[l,t,r,b]=stool.seat.area;
const sit=findPoint([l,t,r-l,b-t],p=>spriteHit(mask,meta.size,meta.box,p,1));
click(sit);assert.equal(playerState().state.revisionActions,1);for(let i=0;i<32;i++)tick();assert.equal(playerState().state.petPose?.seatKind,"stool");assert.equal(playerState().state.petPose?.seated,true);
const deskMask=bytes("deskHit"),desk=findPoint(map.boxes["desk-chair-model"],p=>spriteHit(deskMask,[159,161],map.boxes["desk-chair-model"],p,1));
click(desk);assert.equal(playerState().state.revisionActions,2);let angles=[],kinds=new Set();
for(let i=0;i<125;i++){tick();const f=playerState().state;angles.push(f.deskAngle);if(f.deskPose)kinds.add(f.deskPose.kind);assert.ok(f.riders<=1,"duplicate shared avatar");}
assert.ok(angles.some(a=>a>6),"original desk full swivel angle not reached");assert.ok(kinds.has("swivel")&&kinds.has("settled"),"original desk phases");assert.equal(playerState().state.deskPose?.kind,"settled");assert.equal(playerState().state.deskPose?.seated,true);
assert.ok(draws.at(-1).filter(c=>c.key==="deskCompact").length>=2,"original rear/front chair slots");
const oreMask=bytes("orreryHit"),scopeMask=bytes("scopeHit"),orrery=findPoint(map.boxes.orrery,p=>p[0]>=620&&p[0]<=886&&p[1]>=0&&p[1]<=229&&spriteHit(oreMask,[339,344],map.boxes.orrery,p,1)&&!spriteHit(scopeMask,[158,203],map.boxes["brass-scope"],p,1));
click(orrery);let es=exteriorState();assert.equal(es.state.orrerySerial,1);assert.ok(refOrrery.activate(es.state.lastActionAt,false));assert.deepEqual(es.state.frame,refOrrery.update(es.clock.t,false).frame);
for(let i=0;i<45;i++){tick();es=exteriorState();assert.deepEqual(es.state.frame,refOrrery.update(es.clock.t,false).frame);}
assert.equal(playerState().state.petPose,null);assert.equal(playerState().state.deskPose,null);assert.equal(rt.snapshot().hitActions,5);assert.ok(draws.at(-1).some(c=>c.key==="exteriorAtlas"));assert.ok(draws.at(-1).some(c=>c.key==="orreryAtlas"));
const ambientBefore=clocked.get("decorative-ambient").state.time;const active=rt.snapshot().revision,stable=draws.at(-1),count=draws.length;doc.set(true);assert.equal(pending.size,0);assert.equal(rt.handlePointer(evt("pointermove",pan)),false);assert.equal(rt.snapshot().revision,active);doc.set(false);tick(1000);assert.equal(rt.snapshot().revision,active);assert.deepEqual(draws.at(-1),stable);assert.equal(draws.length,count+1);assert.equal(clocked.get("decorative-ambient").state.time,ambientBefore);assert.equal(uploads,1);assert.equal(loads,1);
const prior=playerState().state.player;assert.ok(rt.handlePointer(evt("pointermove",[1200,720])));tick();assert.deepEqual(playerState().state.player,prior);assert.ok(playerState().state.unsupportedPointer>0);
assert.equal(errors.length,0);rt.dispose();assert.equal(pending.size,0);
console.log(JSON.stringify({sourceOnly:true,fullWorld:false,selectedSlots:scope.length,excludedSlots:excluded.length,effects:MULTI_EFFECTS.length,uiScopedSlots:uiAssembly.fixture.slotKeys.length,uiScopedEffects:uiAssembly.fixture.effects.length,sourceActions:5,decorativeAmbient:true,deskSwivelPeak:Math.max(...angles),singleAvatar:true,draws:draws.length,uploads,performanceMeasured:false,physicalDeviceVerified:false}));
