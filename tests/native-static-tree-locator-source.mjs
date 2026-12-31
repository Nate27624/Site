import assert from "node:assert/strict";import fs from "node:fs";import crypto from "node:crypto";
import {createMultiRegionAssembly,ordinaryWorldPoint} from "../labs/world/native-multi-region.js";
import {extendNativePondAssembly} from "../labs/world/native-pond-assembly.js";
import {extendNativeOriginalAmbientAssembly} from "../labs/world/native-original-ambient.js";
import {NATIVE_ASSET_ALIASES} from "../labs/world/native-asset-contract.js";
import {createNativeScenePlan} from "../labs/world/native-scene-order.js";
import {createPlayerHeading} from "../labs/world/player-atlas.js";
import {createWorldDrive,worldDriveGeometry,avatarMaskOverlap,paintDriveAvatar,paintDriveShadow} from "../labs/world/player-drive.js";
import {activeDepth,prepareDepthOcclusion,fillDepthImage} from "../labs/world/depth-occlusion.js";
import {depthGroupPlan} from "../labs/world/gpu-depth-groups.js";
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
const assemble=(opt,tree=false)=>extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{...standard,includeOrdinaryWorldPointer:opt,includeStaticTreeLocator:tree}),map),map);
const testAssembly=assemble(true,true),oldAssembly=assemble(true,false);
assert.deepEqual(testAssembly.fixture.slotKeys,oldAssembly.fixture.slotKeys);assert.deepEqual(testAssembly.fixture.routes,oldAssembly.fixture.routes);
assert.throws(()=>createMultiRegionAssembly(map,{includeStaticTreeLocator:true}),/requires exact/);assert.deepEqual(testAssembly.fixture.inputKeys,oldAssembly.fixture.inputKeys);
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

const views=[[960,640,1],[1280,720,1],[1920,989,2],[390,844,3],[3840,1978,1],[1024,768,2]];
const makeView=([w,h,dpr])=>{const density=Math.min(dpr,Math.sqrt(2100000/(w*h))),width=Math.floor(w*density),height=Math.floor(h*density),unit=Math.min((w-2*Math.min(26,Math.max(8,w*.012)))/1344,h/862),left=(w-1344*unit)/2,top=(h-756*unit)/2;return {unit,projection:[width/w*unit,height/h*unit,width/w*left,height/h*top],skyScale:1,rects:[[0,0,width,height]]};};
const proj=v=>({scaleX:v.projection[0],scaleY:v.projection[1],offsetX:v.projection[2],offsetY:v.projection[3],unit:v.unit});
const staticIds=new Set(["tree-roots","pond-lamp"]),point=[128,476];
assert.equal(hash(bytes("depthBytes")),"86c5357a47123dcaf132b53c50d663650f62072191b44ccd94bed19064578e25");
assert.equal(loc(point)?.id,"blossom-tree");assert(Math.abs(loc(point).gap-32.129375)<1e-10);
let checks=0,masked=0,unmasked=0,maxScratch=0,maxSamples=0,roomCases=0,resizeCases=0;const reports=[],variant=new Map();
function exact(point,v){
 const a=depthGroupPlan(depth,point,proj(v),true);if(!a||a.active.some(x=>x.id==="lab-bench"))return null;
 const [originX,originY,w,h]=a.rect,z=fillDepthImage({width:w,height:h,data:new Uint8ClampedArray(w*h*4)},a.active,point,{...proj(v),originX,originY});
 assert.equal(a.masked,!!z.maskedPixels);assert.equal(a.overlap,z.overlap);maxScratch=Math.max(maxScratch,w*h);maxSamples=Math.max(maxSamples,a.centerSamples+a.presenceSamples);
 return {a,z};
}
const witnesses=[];
for(const dims of views){
 const v=makeView(dims);let truePoint=null,falsePoint=null;
 const primary=exact(point,v);assert(primary&&!primary.a.masked&&primary.z.maskedPixels===0);assert.deepEqual(primary.a.active.map(x=>x.id),["tree-roots","pond-lamp"]);
 for(let y=470;y<=510;y+=2)for(let x=96;x<=166;x+=2){
  const p=[x+.25,y+.5],r=exact(p,v);if(!r)continue;
  checks++;if(r.a.masked)masked++;else unmasked++;
  if(loc(p)?.id==="blossom-tree"&&ordinaryWorldPoint(p)&&r.a.active.every(q=>staticIds.has(q.id))){
   if(r.a.masked&&!truePoint)truePoint=p;if(!r.a.masked&&!falsePoint)falsePoint=p;
   const key=p.join(",");let row=variant.get(key);if(!row){row=[];variant.set(key,row);}row.push({dims,point:p,masked:r.a.masked});
  }
 }
 assert(truePoint&&falsePoint,"Need original masked and unmasked eligible tree witnesses");
 witnesses.push({dims,truePoint,falsePoint});
}
assert.equal(checks,4536);assert.equal(masked,4032);assert.equal(unmasked,504);assert(maxScratch<=65536/2);assert(maxSamples<=65536);
const lab=[...Array(756/4)].flatMap((_,y)=>Array.from({length:1344/4},(_,x)=>[4+x*4,4+y*4])).find(p=>activeDepth(depth,p,1).some(x=>x.id==="lab-bench"));
assert(lab);
function checkRoom(room,ctx,p,v,reduced){
 const q=room.snapshot(ctx()),f=q.state,a=depthGroupPlan(depth,p,proj(v),true);
 assert(a&&a.active.every(x=>staticIds.has(x.id)));assert.deepEqual(f.player,p);assert.equal(f.band,"tree");assert.equal(f.ordinary,true);assert.equal(f.riders,1);assert.equal(f.staticTreeMask,a.masked);assert.equal(f.depthActive,a.masked);assert(q.avatarPresented);
 const g=createSpriteRecorder(tokens);paintDriveAvatar(g,sprites,p,f.heading,f.t,!reduced,f.drive);const body=g.finish();
 const sh=createSpriteRecorder(tokens);if(f.drive.shadow)paintDriveShadow(sh,f.drive.shadow,floor);const shadow=sh.finish();
 assert.deepEqual(q.slots["hook:avatar/tree"].commands,a.masked?[...shadow,{kind:"avatar-depth",point:p,unit:v.unit,multi:f.drive.extension>.001,flags:{skipDesk:false,skipBag:false},commands:body}]:[...shadow,...body]);
 if(a.masked){assert.equal(q.slots["hook:avatar-locator/tree"].commands.length,0);assert(!f.locatorPasses);}
 else{const r=createSpriteRecorder(tokens);r.save();r.globalAlpha=1-.62*Math.min(1,loc(p).gap*v.unit/8);paintDriveAvatar(r,sprites,p,f.heading,f.t,!reduced,f.drive);r.restore();assert.deepEqual(q.slots["hook:avatar-locator/tree"].commands,r.finish());assert.equal(f.locatorPasses,1);}
 assert(room.uiPort.avatarPresented({rooms:{"player-room":{avatarPresented:q.avatarPresented}}}));
 return {point:p,mask:a.masked,locatorPasses:f.locatorPasses??0,opacity:a.masked?null:1-.62*Math.min(1,loc(p).gap*v.unit/8)};
}
for(const {dims,truePoint,falsePoint} of witnesses)for(const reduced of [false,true]){
 let revision=0,t=0,v=makeView(dims);const ctx=()=>({clock:{revision,t,wallMs:1700000000000+t*1000,reduced,visible:true},view:v});
 const {room,library}=make(testAssembly),old=make(oldAssembly);room.initialize(ctx());old.room.initialize(ctx());const step=()=>{t+=1/60;revision++;room.advance(ctx());};
 const result=[];
 for(const p of [point,truePoint,falsePoint,point]){
  // Original hit scope remains exactly as before the optional motion expansion.
  for(const route of ["desk","mugs","cat","lounge-seats"])assert.equal(room.hit(route,pFor(p,v.unit),ctx()),old.room.hit(route,pFor(p,v.unit),ctx()));
  assert(room.pointer(move,pFor(p,v.unit),ctx()));step();result.push(checkRoom(room,ctx,p,v,reduced));roomCases++;
 }
 assert.equal(result[0].locatorPasses,1);assert.equal(result[0].opacity,.38);
 assert.equal(old.room.pointer(move,pFor(point,v.unit),ctx()),false);
 assert(room.uiPort.release("dailyDive",ctx()));step();assert.equal(room.snapshot(ctx()).state.riders,0);
 assert(room.uiPort.close("dailyDive",ctx()));assert(room.uiPort.resume(point,ctx()));step();assert.equal(checkRoom(room,ctx,point,v,reduced).opacity,.38);
 assert.equal(room.pointer(move,pFor(lab,v.unit),ctx()),false);step();assert.equal(room.snapshot(ctx()).state.riders,0);assert.equal(room.uiPort.avatarPresented({rooms:{"player-room":{avatarPresented:true}}}),false);
 assert.equal(room.uiPort.resume(lab,ctx()),false);assert.equal(room.uiPort.resume([-1,476],ctx()),false);
 library.dispose();old.library.dispose();reports.push({dims,reduced,result});
}
const changed=[...variant.values()].find(a=>a.some(x=>x.masked)&&a.some(x=>!x.masked));
if(changed){
 const a=changed.find(x=>x.masked),b=changed.find(x=>!x.masked),p=a.point;
 let v=makeView(a.dims),revision=0,t=0;const ctx=()=>({clock:{revision,t,wallMs:1700000000000+t*1000,reduced:false,visible:true},view:v});
 const {room,library}=make(testAssembly);room.initialize(ctx());const step=()=>{t+=1/60;revision++;room.advance(ctx());};
 assert(room.pointer(move,pFor(p,v.unit),ctx()));step();assert(checkRoom(room,ctx,p,v,false).mask);
 v=makeView(b.dims);step();assert.equal(checkRoom(room,ctx,p,v,false).mask,false);v=makeView(a.dims);step();assert(checkRoom(room,ctx,p,v,false).mask);resizeCases=3;library.dispose();
}
console.log(JSON.stringify({sourceOnly:true,slots:testAssembly.fixture.slotKeys.length,checks,masked,unmasked,maxScratch,maxSamples,roomCases,resizeCases,changed:changed??null,treeOriginalOpacity:.38,routeScopeUnchanged:true,originalLocator:true,dynamicLabHeld:true,strictRasterQualified:false,reports}));
