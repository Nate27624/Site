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


const geom=worldDriveGeometry(map),contact=createContactModel(geom).snapshot(()=>true),treeFoot=geom.footprints.find(p=>p[0]==="blossom-tree")[1],{depthGroups,railPaths}=createSceneGeometry(false);
const depth=prepareDepthOcclusion(map.depthOcclusion,bytes("depthBytes"));
const masks={sofa:bytes("sofaHit"),"coffee-table":bytes("coffee-tableHit")};
function behind([x,y]){
 for(const [id,box,band] of [["blossom-tree",map.boxes["blossom-sway"],"tree"],["sofa",map.boxes.sofa,"sofa"],["coffee-table",map.boxes["coffee-table"],"table"]]){
 const [l,t,w,h]=box;if(x<l-18||x>l+w+18||y<t||y>t+h+30)continue;
 if(frontGap(box,depthGroups.find(g=>g.ids[0]===id).front,x,y)>0)return band;
 }
 for(const {id,paths} of railPaths){if(!id.startsWith("stair-rail"))continue;for(const path of paths)for(let i=1;i<path.length;i++){const [a,b]=path[i-1],[c,d]=path[i],u=Math.max(0,Math.min(1,(x-a)/(c-a||1))),gap=b+(d-b)*u-y;if(Math.abs(a+(c-a)*u-x)<17&&gap>0&&gap<60)return "rails";}}
 return "front";
}
function loc(p){const band=behind(p),id=band==="tree"?"blossom-tree":band==="sofa"?"sofa":band==="table"?"coffee-table":null;if(!id)return null;
 if(id==="blossom-tree"?!inside(...p,treeFoot):!avatarMaskOverlap(masks[id],map.mediaMasks[id],p))return null;
 const gap=frontGap(map.boxes[id==="blossom-tree"?"blossom-sway":id],depthGroups.find(g=>g.ids[0]===id).front,...p);return gap>0?{id,gap}:null;}
const tokens=spriteTokens(textureSizes),sprites={...tokens};for(const k of ["headings","seated"])sprites[k]={atlas:tokens.playerCompact,compactEntries:map.playerCompact.entries[k]};
const floor={polygons:geom.surfaces.map(([,p])=>p)};
const slots=Object.fromEntries(Object.keys(testAssembly.owners).map(id=>[id,createNativeScenePlan(map).filter(s=>s.kind==="effect"?testAssembly.effects[s.id]?.owner===id:s.kind==="hook"&&testAssembly.hooks[s.id]?.owner===id).map(s=>s.key)]));
const assets={textureSizes,bytes,json:k=>map};
const move={type:"pointermove"},pFor=(point,unit)=>({point,unit});
function make(assembly){const setup={map,assets,slotKeys:slots};const room=assembly.owners["player-room"].create(setup);const library=assembly.owners.library.create(setup);return {room,library};}
const reports=[];
for(const unit of [1.252900232,.27827380952380953])for(const reduced of [false,true]){
 let revision=0,t=0;const ctx=()=>({clock:{revision,t,wallMs:1700000000000+t*1000,reduced,visible:true},view:{unit}});
 const {room,library}=make(testAssembly),legacy=make(oldAssembly);room.initialize(ctx());legacy.room.initialize(ctx());
 const heading=createPlayerHeading(),drive=createWorldDrive(map),chosen={floor:null,depth:null,locator:null,lab:null,overlap:null,pond:null,rails:null,desk:null,sofa:null};
 for(let y=4;y<756;y+=4)for(let x=4;x<1344;x+=4){const p=[x,y],a=activeDepth(depth,p,unit),l=loc(p);
 const safe=!a.some(v=>v.id==="lab-bench")&&!(l&&a.length);
 if(safe&&!chosen.pond&&x>70&&x<440&&y>540&&y<620)chosen.pond=p;
 if(safe&&!chosen.rails&&behind(p)==="rails")chosen.rails=p;
 if(safe&&!chosen.desk&&x>930&&x<1040&&y>370&&y<450)chosen.desk=p;
 if(safe&&!chosen.sofa&&behind(p)==="sofa")chosen.sofa=p;
 if(!chosen.floor&&!a.length&&!l&&!contact.blocked(x,y)&&contact.surface(x,y)&&x>1070)chosen.floor=p;
 if(!chosen.depth&&a.length&&!l&&!a.some(v=>v.id==="lab-bench")&&x>1100)chosen.depth=p;
 if(!chosen.locator&&l&&!a.length&&l.id==="blossom-tree")chosen.locator=p;
 if(!chosen.lab&&a.some(v=>v.id==="lab-bench"))chosen.lab=p;
 if(l&&a.length&&(!chosen.overlap||l.id==="blossom-tree"&&loc(chosen.overlap)?.id!=="blossom-tree"))chosen.overlap=p;
 }
 console.log(JSON.stringify({unit,reduced,chosen}));assert(chosen.floor&&chosen.depth&&chosen.lab&&chosen.pond&&chosen.rails&&chosen.desk&&chosen.sofa,"Missing authored depth/floor/hold witnesses "+JSON.stringify(chosen));
 const legacyTree=legacy.room.pointer(move,pFor([21,321],unit),ctx());assert.equal(legacyTree,false);
 let prior=null,previousT=0;const path=[[559,201],[21,321],chosen.floor,chosen.depth,chosen.pond,chosen.rails,chosen.desk,chosen.sofa,...(chosen.locator?[chosen.locator]:[]),[1200,110]];
 for(const point of path){
  assert(ordinaryWorldPoint(point));assert(room.pointer(move,pFor(point,unit),ctx()),"Ordinary pointer held "+point);
  if(prior)heading.steer(point[0]-prior[0],point[1]-prior[1]);prior=point;
  t+=1/60;revision++;heading.step(t-previousT,!reduced);previousT=t;const expected=drive.update(point,t,unit,!reduced);
  room.advance(ctx());const s=room.snapshot(ctx()),f=s.state,active=activeDepth(depth,point,unit),l=loc(point);
  assert.deepEqual(f.player,point);assert.deepEqual(f.visiblePlayer,point);assert.equal(f.heading,heading.angle);assert.deepEqual(f.travel,heading.travel);assert.deepEqual(f.drive,expected);assert.equal(f.band,behind(point));assert.equal(f.riders,1);assert.equal(f.ordinary,true);assert.deepEqual(f.depthIds,[...new Set(active.map(a=>a.id))]);assert.equal(f.depthActive,!!active.length);
  const g=createSpriteRecorder(tokens);paintDriveAvatar(g,sprites,point,heading.angle,t,!reduced,expected);const body=g.finish();
  const shadowRecorder=createSpriteRecorder(tokens);if(expected.shadow)paintDriveShadow(shadowRecorder,expected.shadow,floor);const shadow=shadowRecorder.finish();
  assert.deepEqual(s.slots["hook:avatar/"+f.band].commands,active.length?[...shadow,{kind:"avatar-depth",point,unit,multi:expected.extension>.001,flags:{skipDesk:false,skipBag:false},commands:body}]:[...shadow,...body]);
  if(l){assert.equal(active.length,0);const g=createSpriteRecorder(tokens);g.save();g.globalAlpha=1-.62*Math.min(1,l.gap*unit/8);paintDriveAvatar(g,sprites,point,heading.angle,t,!reduced,expected);g.restore();assert.deepEqual(s.slots["hook:avatar-locator/"+f.band].commands,g.finish());assert.equal(f.locatorPasses,1);}else assert(!f.locatorPasses);
  assert(room.uiPort.avatarPresented({rooms:{"player-room":{avatarPresented:s.avatarPresented}}}));
 }
 for(const point of [chosen.lab,...(chosen.overlap?[chosen.overlap]:[]),[-1,400],[1345,400],[500,757]]){
  assert.equal(room.pointer(move,pFor(point,unit),ctx()),false,"Unsupported pointer "+point);assert.equal(room.uiPort.avatarPresented({rooms:{"player-room":{avatarPresented:true}}}),false);revision++;t+=1/60;room.advance(ctx());assert.equal(room.snapshot(ctx()).state.player,null);assert.equal(room.snapshot(ctx()).state.riders,0);
 }
 // Unsupported seats stay held, even when position is newly eligible.
 for(const point of [[1140,210],[332,475],[255,420]])assert.equal(room.hit("lounge-seats",pFor(point,unit),ctx()),null);
 assert(room.uiPort.release("dailyDive",ctx()));assert.equal(room.pointer(move,pFor([21,321],unit),ctx()),false);assert(room.uiPort.close("dailyDive",ctx()));assert.equal(room.uiPort.resume([21,321],ctx()),true);revision++;t+=1/60;room.advance(ctx());assert.deepEqual(room.snapshot(ctx()).state.player,[21,321]);
 assert.equal(room.uiPort.resume(chosen.lab,ctx()),false);assert.equal(room.uiPort.avatarPresented({rooms:{"player-room":{avatarPresented:true}}}),false);
 assert.equal(room.uiPort.resume([-2,321],ctx()),false);library.dispose();legacy.library.dispose();
 reports.push({unit,reduced,points:path,holds:{lab:chosen.lab,labDepth:activeDepth(depth,chosen.lab,unit).map(a=>a.id),locatorOverlap:chosen.overlap,locator:chosen.overlap?loc(chosen.overlap):null,overlapDepth:chosen.overlap?activeDepth(depth,chosen.overlap,unit).map(a=>a.id):[]},ordinaryBodies:path.length});
}
console.log(JSON.stringify({sourceOnly:true,slots:testAssembly.fixture.slotKeys.length,reports,routeScopeUnchanged:true,strictRasterQualified:false}));
