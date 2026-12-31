// Actual frozen source controller integration, no DOM painter/browser/performance claim.
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
import {createSharedPlayerRoom,createSharedBandResolver,SHARED_PLAYER_MASKS,SHARED_PLAYER_ROUTES} from "../labs/world/native-shared-player-room.js";
import {NATIVE_ASSET_ALIASES} from "../labs/world/native-asset-contract.js";
import {createPlayerHeading} from "../labs/world/player-atlas.js";
import {createWorldDrive} from "../labs/world/player-drive.js";
import {createLoungeCat} from "../labs/world/lounge-cat.js";
import {createDeskMotion} from "../labs/world/desk-motion.js";
import {createLoungeSeatTargets} from "../labs/world/lounge-seats.js";
import {createWorldMugs} from "../labs/world/mugs.js";
import {kitchenAvatarBand} from "../labs/world/kitchen-gpu-scene.js";
import {spriteHit} from "../labs/world/sprite-hit.js";
const equal=assert.deepStrictEqual;
const hash=b=>crypto.createHash("sha256").update(b).digest("hex");
const manifest=JSON.parse(fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json"));
const rows=new Map(manifest.files.map(r=>[r.destination,r]));
function bytes(k){const r=rows.get(NATIVE_ASSET_ALIASES[k].path),b=fs.readFileSync(r.source);assert.equal(hash(b),r.sha256);assert.equal(b.length,r.bytes);return new Uint8Array(b);}
const map=JSON.parse(Buffer.from(bytes("worldMap")).toString("utf8"));
const tex=Object.fromEntries(Object.entries(NATIVE_ASSET_ALIASES).filter(([,a])=>rows.get(a.path)?.dimensions).map(([k,a])=>[k,rows.get(a.path).dimensions]));
const masks=Object.fromEntries(SHARED_PLAYER_MASKS.map(k=>[k,bytes(k+"Hit")]));
const assets={textureSizes:tex,bytes};
const scope=["effect:desk-chair-model","effect:stool-0","effect:stool-1","effect:stool-2","hook:occluded-desk-front",..."tree sofa table rails front".split(" ").map(x=>"hook:avatar/"+x)];
let time=0,rev=0,still=false,ready=false,sourceWakes=0,nativeWakes=0,sourceKeys=0,nativeKeys=0,sourceLibrary=null,nativeLibrary=null,total=0,ordinary=0,held=0,maxRiders=0;
const ctx=()=>({clock:{t:time,wallMs:0,revision:rev,visible:true,reduced:still},view:{unit:1}});
const native=createSharedPlayerRoom({map,assets,capabilities:["sprite","shape","avatar-depth"],clearKeys:()=>nativeKeys++,wakeWii:()=>nativeWakes++,libraryPointer:(...p)=>nativeLibrary=p});
const seat=createLoungeCat(map.boxes.cat),desk=createDeskMotion(),heading=createPlayerHeading(),drive=createWorldDrive(map);
let player=null,petPose=null,sipPose=null,deskPose=null,lastTravelAt=-100,lastT=null,mode=null,sourceAccepted=false;
// Original seat target constructor registers inaccessible fixture buttons;
// real source action/hit implementation is used, no original render calls.
globalThis.document={createElement:()=>({setAttribute(){},addEventListener(){},style:{}}),body:{append(){}}};
const srcMug=createWorldMugs(null,map,{},masks["coffee-table"],{get matches(){return still;}},{
 fixed:false,clock:()=>time,begin(){desk.detach(time);seat.leave();sourceKeys++;},finish(p,a){player=[...p];heading.set(a);}
});
const srcSeats=createLoungeSeatTargets(map,masks,(place,p,before)=>{desk.detach(time);sourceAccepted=seat.sitAt(place,p,heading.angle,time,still,false,before??p);return sourceAccepted;},
 p=>{desk.detach(time);sourceAccepted=seat.startWii(p,heading.angle,time,still);if(sourceAccepted)sourceWakes++;});
function before(){return structuredClone({player,petPose,sipPose,deskPose});}
function origin(b){return b.deskPose?.point??b.sipPose?.point??b.petPose?.point??b.player;}
function srcPointer(type,p){
 if(mode)return;
 if(!p){sourceLibrary=[-1,-1];if(!sipPose)player=null;return;}
 if(type==="pointermove"&&srcMug.keepsPointer(...p,1))return;
 srcMug.stop();if(player){const dx=p[0]-player[0],dy=p[1]-player[1];heading.steer(dx,dy);if(Math.hypot(dx,dy)>0)lastTravelAt=time;}
 player=[...p];sourceLibrary=p;seat.move(p,time,still,1);desk.move(p,time,still);
}
function ptr(type,p){native.pointer({type},p?{point:p,unit:1}:null,ctx());srcPointer(type,p);}
function routeAt(p){for(const r of SHARED_PLAYER_ROUTES){const target=native.hit(r,{point:p,unit:1},ctx());if(target)return [r,target];}return null;}
function find(route,id){
 // Exact authored masks must expose reachable points, not rounded guesses.
 const meta= id==="desk-chair-model"?{box:map.boxes[id]}:id==="cat"?{box:map.boxes.cat}:id.startsWith("mug-")?{box:map.boxes["coffee-table"]}:id==="greenhouse"?map.mediaMasks["reading-chair"]:id==="wii"?map.mediaMasks["lounge-wii-console"]:id==="beanbag"?map.mediaMasks["lounge-beanbag"]:id==="sofa"?map.mediaMasks.sofa:map.mediaMasks[id];
 const [x,y,w,h]=meta.box;
 for(let dy=1;dy<h;dy+=1)for(let dx=1;dx<w;dx+=1){const p=[x+dx,y+dy],a=routeAt(p);if(a?.[0]===route&&a[1]===id)return p;}
 throw Error("Unreachable original authored source target "+id);
}
function act(route,id,p=find(route,id)){
 const b=before(),cb=native.captureBefore(ctx());equal(cb,b);
 ptr("pointerdown",p);const q={point:p,unit:1};
 assert.equal(native.hit(route,q,ctx()),id);
 let accepted=false;const prev=origin(b)??p;
 if(route==="desk"){
  assert(spriteHit(masks.desk,[159,161],map.boxes["desk-chair-model"],p,1));
  accepted=desk.start(prev,heading.angle,time,time-lastTravelAt<.14?heading.travel:[0,0],still,p);
  if(accepted){seat.leave();srcMug.stop();}
 }else if(route==="mugs")accepted=srcMug.action(...p,1,prev);
 else if(route==="cat"){assert(spriteHit(masks.cat,map.catSprite.size,map.boxes.cat,p,1));desk.detach(time);accepted=seat.sit(p,heading.angle,time,still);}
 else {sourceAccepted=false;assert(srcSeats.action(...p,1,prev));desk.detach(time);accepted=sourceAccepted;}
 assert.equal(native.activate(route,id,q,{...ctx(),pointerBefore:cb}),accepted);
 total++;return accepted;
}
function tick(dt=1/60){
 time+=dt;if(ready)rev++;ready=true;
 if(mode!=="dailyDive")heading.step(lastT===null?0:time-lastT,!still);
 petPose=seat.update(time);sipPose=srcMug.update(time);deskPose=desk.update(time);
 const wii=seat.wiiState(time),stools=seat.stoolPressure(time,still),bagScale=seat.bagScale(time),menuOpen=mode==="dailyDive";
 const ordinarySrc=!!player&&!deskPose&&!sipPose&&!petPose&&!menuOpen;
 const d=drive.update(ordinarySrc?player:null,time,1,!still);
 const f=native.advance(ctx());lastT=time;
 equal(f.player,player);equal(f.heading,heading.angle);equal(f.travel,heading.travel);equal(f.lastTravelAt,lastTravelAt);
 equal(f.petPose,petPose);equal(f.sipPose,sipPose);equal(f.deskPose,deskPose);equal(f.deskAngle,desk.angle);equal(f.deskCoasting,desk.snapshot().coasting);
 equal(f.wii,wii);equal(f.stools,stools);equal(f.bagScale,bagScale);equal(f.ordinary,ordinarySrc);equal(f.drive,d);equal(f.visiblePlayer,deskPose?.point??sipPose?.point??petPose?.point??player);
 equal(f.band,kitchenAvatarBand(map,f.visiblePlayer));equal(f.skipDesk,desk.active);equal(f.skipBag,ordinarySrc&&bagScale.some(v=>v!==1));equal(sourceWakes,nativeWakes);equal(sourceKeys,nativeKeys);equal(sourceLibrary,nativeLibrary);
 assert(f.riders<=1);maxRiders=Math.max(maxRiders,f.riders);if(f.ordinary){ordinary++;assert(f.avatarPresented||f.heldSlots.some(k=>k.startsWith("hook:avatar/")));}
 if(f.heldSlots.length)held++;assert(f.heldSlots.every(k=>f.slots[k].held&&!f.slots[k].commands));assert.equal(f.advances,rev+1);
 assert.throws(()=>native.advance(ctx()),/Duplicate/);
 // All supported fixture slots always present; held avatar prop paths must fail closed.
 if(scope.every(k=>!f.slots[k].held))assert.deepEqual(Object.keys(native.runtimeSnapshot(scope).slots),scope);
 else assert.throws(()=>native.runtimeSnapshot(scope),/HOLD/);
 return f;
}
function run(n){let f;for(let i=0;i<n;i++)f=tick();return f;}
function move(p){ptr("pointermove",p);}
function settle(){return run(48);}
function overlay(kind){native.openOverlay(kind,ctx());desk.detach(time);sourceLibrary=[-1,-1];srcMug.stop();seat.leave();sourceKeys++;mode=kind;}
function close(kind){assert(native.closeOverlay(kind,ctx()));mode=null;}
tick(0);
move([260,244]);run(4);
// Multiple pointer moves before the next simulation tick: pre-down capture
// must use latest ordinary point, not prior immutable frame.
move([269,249]);move([278,250]);assert.deepEqual(native.captureBefore(ctx()).player,[278,250]);assert.notDeepEqual(native.state.player,[278,250]);
act("lounge-seats","stool-0");let f=settle();assert.equal(f.petPose.seatKind,"stool");
act("lounge-seats","stool-1");f=settle();assert.equal(f.petPose.seatKind,"stool");
act("lounge-seats","stool-2");f=settle();assert.equal(f.petPose.seatKind,"stool");
act("lounge-seats","greenhouse");f=settle();assert.equal(f.petPose.seatKind,"greenhouse");
act("lounge-seats","wii");f=run(240);assert(f.wii?.playing);assert.equal(nativeWakes,1);
move([800,450]);f=settle();assert(f.ordinary);
act("lounge-seats","beanbag");f=settle();assert.equal(f.petPose.seatKind,"beanbag");
act("desk","desk-chair-model");let peakDeskAngle=0;for(let i=0;i<150;i++){f=tick();peakDeskAngle=Math.max(peakDeskAngle,Math.abs(f.deskAngle));}assert(f.deskPose);assert(peakDeskAngle>6);
move([1080,475]);f=settle();assert(f.ordinary);
act("mugs","mug-left");f=run(35);assert(f.sipPose);
move([800,463]);f=run(4);assert(!f.sipPose);
act("mugs","mug-right");f=run(300);assert(!f.sipPose);
act("cat","cat");f=settle();assert.equal(f.petPose.kind,"petting");
act("lounge-seats","sofa");f=settle();assert.equal(f.petPose.seatKind,"sofa");
overlay("dailyDive");f=tick();assert(f.menuOpen&&!f.avatarPresented&&f.riders===0);
assert(!native.pointer({type:"pointermove"},{point:[600,600],unit:1},ctx()));
native.uiPort.heading.steer(10,-5);heading.steer(10,-5);native.uiPort.heading.step(1/60,true);heading.step(1/60,true);tick();
close("dailyDive");native.resumePointer([770,375],ctx());player=[770,375];tick();
overlay("mailbox");f=tick();assert(!f.menuOpen&&f.ordinary);close("mailbox");
still=true;act("desk","desk-chair-model");f=tick();assert(f.deskPose?.seated);move([1080,475]);f=tick();assert(f.ordinary);
act("lounge-seats","stool-0");f=tick();assert(f.petPose?.seated);move([770,500]);f=tick();assert(f.ordinary);
ptr("pointerleave",null);f=tick();assert(!f.visiblePlayer);
assert.throws(()=>native.pointer({type:"pointermove"},{point:[5,5],unit:1},{...ctx(),clock:{...ctx().clock,visible:false}}),/Hidden/);
assert.throws(()=>native.runtimeSnapshot(["effect:cat-dreams"]),/HOLD/);
const band=createSharedBandResolver(map);let bandCases=0;for(let x=20;x<1320;x+=37)for(let y=20;y<740;y+=31){assert.equal(band([x,y]),kitchenAvatarBand(map,[x,y]));bandCases++;}
console.log(JSON.stringify({branchSource:"original source controller integration",steps:rev+1,actions:total,ordinary,held,maxRiders,bandCases,wiiWake:nativeWakes,heldSpecialPainters:true,fullWorldQualified:false}));
