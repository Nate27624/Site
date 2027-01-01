import assert from "node:assert/strict";import fs from "node:fs";import crypto from "node:crypto";
import {createMultiRegionAssembly,ordinaryWorldPoint} from "../labs/world/native-multi-region.js";
import {extendNativePondAssembly} from "../labs/world/native-pond-assembly.js";
import {extendNativeOriginalAmbientAssembly} from "../labs/world/native-original-ambient.js";
import {NATIVE_ASSET_ALIASES} from "../labs/world/native-asset-contract.js";
import {createNativeScenePlan} from "../labs/world/native-scene-order.js";
import {createPlayerHeading} from "../labs/world/player-atlas.js";
import {createWorldDrive,worldDriveGeometry,avatarMaskOverlap,paintDriveAvatar,paintDriveShadow} from "../labs/world/player-drive.js";
import {activeDepth,prepareDepthOcclusion} from "../labs/world/depth-occlusion.js";
import {createSceneGeometry} from "../src/engine/scene/placement-data.js";
import {frontGap,inside} from "../src/engine/core/scene-space.js";
import {createContactModel} from "../src/engine/scene/contact-query.js";
import {createSpriteRecorder,spriteTokens} from "../labs/world/gpu-command-stream.js";
const manifest=JSON.parse(fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json")),rows=new Map(manifest.files.map(r=>[r.destination,r])),gr="labs/world/art/native-mailbox-glyphs/";
const hash=b=>crypto.createHash("sha256").update(b).digest("hex");
const glyphRaw=fs.readFileSync(gr+"manifest.json");assert.equal(hash(glyphRaw),"6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d");const glyphs=JSON.parse(glyphRaw).glyphs;assert.equal(Object.keys(glyphs).length,12);
for(const [k,r] of Object.entries(glyphs)){const b=fs.readFileSync(gr+k+".png");assert.equal(b.length,r.bytes);assert.equal(hash(b),r.sha256);}
function bytes(k){const r=rows.get(NATIVE_ASSET_ALIASES[k].path);assert.ok(r,k);const b=fs.readFileSync(r.source);assert.equal(b.length,r.bytes);assert.equal(hash(b),r.sha256);return new Uint8Array(b);}
const map=JSON.parse(new TextDecoder().decode(bytes("worldMap"))),standard={includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true};
const assemble=opt=>extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{...standard,includeOrdinaryWorldPointer:opt}),map),map);
const testAssembly=assemble(true),oldAssembly=assemble(false);
assert.deepEqual(testAssembly.fixture.slotKeys,oldAssembly.fixture.slotKeys);assert.deepEqual(testAssembly.fixture.routes,oldAssembly.fixture.routes);
assert.throws(()=>createMultiRegionAssembly(map,{includeOrdinaryWorldPointer:true}),/requires exact/);
const textureSizes=Object.fromEntries(testAssembly.fixture.inputKeys.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture").map(k=>[k,NATIVE_ASSET_ALIASES[k].supplemental?glyphs[k].size:rows.get(NATIVE_ASSET_ALIASES[k].path).dimensions]));

import {createSharedPlayerRoom,isCatDreamControllerWitness} from "../labs/world/native-shared-player-room.js";
import {createTypedLoungeGestureOwner,TYPED_GESTURE_CAP} from "../labs/world/native-typed-lounge-gesture.js";
import {CAT_DREAM_CONTROLLER_CAP} from "../labs/world/native-cat-dream-controller-witness.js";
const assets={textureSizes,bytes,json:()=>map},caps=[...new Set([...testAssembly.capabilities,TYPED_GESTURE_CAP])];
function room(optional){const capabilities=optional?[...caps,CAT_DREAM_CONTROLLER_CAP]:caps,typed=createTypedLoungeGestureOwner({map,textureSizes,capabilities});return createSharedPlayerRoom({map,assets,capabilities,renderSpecial:(f,keys)=>typed.paint(f,keys),typedWiiProps:typed.wiiProps,...(optional?{includeCatDreamWitness:true}:{})});}
const a=room(false),b=room(true),witness=b.catDreamWitness,scope=["effect:cat","effect:cat-dreams"];let previous=null,lastCtx=null;assert(isCatDreamControllerWitness(witness));assert.deepEqual(Object.keys(witness).sort(),["ownsDescriptor","ownsFrame","snapshot"]);assert(!isCatDreamControllerWitness(Object.freeze({...witness})));
for(let i=0;i<120;i++){const ctx={clock:{revision:i,t:i/60,wallMs:1700000000000+i*1000/60,reduced:i>=60,visible:true},view:{unit:1}};a.advance(ctx);b.advance(ctx);lastCtx=ctx;
 const old=a.runtimeSnapshot(["effect:cat"]),actual=b.runtimeSnapshot(scope);assert.deepEqual(actual.slots["effect:cat"],old.slots["effect:cat"]);assert(a.state.slots["effect:cat-dreams"].held);
 const descriptor=actual.slots["effect:cat-dreams"].commands[0];assert.equal(descriptor,b.state.slots["effect:cat-dreams"].commands[0]);assert(witness.ownsFrame(actual));assert(witness.ownsDescriptor(descriptor));assert.equal(b.runtimeSnapshot(scope),actual);
 assert(!witness.ownsFrame(Object.freeze({...actual})));assert(!witness.ownsDescriptor(Object.freeze({...descriptor})));assert.equal(descriptor.state.t,ctx.clock.t);assert.equal(descriptor.state.still,ctx.clock.reduced);assert.equal(descriptor.state.petting,false);
 if(previous)assert(!witness.ownsDescriptor(previous));previous=descriptor;
 if(i===30){b.parkCatDreamWitness();assert(!witness.ownsDescriptor(descriptor));assert(!witness.ownsFrame(actual));assert.throws(()=>b.resumeCatDreamWitness({...ctx,clock:{...ctx.clock,t:ctx.clock.t+.01}}),/same-revision/);assert(b.resumeCatDreamWitness(ctx));assert.equal(b.runtimeSnapshot(scope),actual);assert(witness.ownsDescriptor(descriptor));}
}
assert.throws(()=>b.advance(lastCtx),/Duplicate/);assert(!witness.ownsDescriptor(previous));assert.throws(()=>b.runtimeSnapshot(scope),/revoked/);b.parkCatDreamWitness();assert.throws(()=>b.resumeCatDreamWitness(lastCtx),/same-revision/);b.dispose();assert(witness.snapshot().closed);assert(!witness.ownsDescriptor(previous));
const other=room(true);other.advance(lastCtx);const otherFrame=other.runtimeSnapshot(scope);assert.throws(()=>other.runtimeSnapshot([...scope].reverse()),/equal-revision/);assert(!other.catDreamWitness.ownsFrame(otherFrame));other.dispose();
assert.throws(()=>createSharedPlayerRoom({map,assets,capabilities:[...caps,CAT_DREAM_CONTROLLER_CAP],catDreamWitness:witness}),/Caller cat dream witness/);
console.log(JSON.stringify({sourceOnly:true,actualSharedController:true,actualTypedSourcePainter:true,exactCloneBoundary:true,revisionChecks:120,defaultCatUnchanged:true,compilerAndTransactionHeld:true,actualGL:false}));
