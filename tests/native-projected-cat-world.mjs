// Actual original shared player/route/slot source test, mock GPU only.
import assert from "node:assert/strict";import fs from "node:fs";import crypto from "node:crypto";
import {createMultiRegionAssembly,MULTI_CAPS,MULTI_PROJECTED_CAT_CAPS} from "../labs/world/native-multi-region.js";
import {createNativeWorldRuntime,validateNativeWorldAssembly} from "../labs/world/native-world-runtime.js";
import {createNativeScenePlan,compileScopedNativeScene} from "../labs/world/native-scene-order.js";
import {NATIVE_ASSET_ALIASES} from "../labs/world/native-asset-contract.js";
import {createSharedSeatResolver,SHARED_PLAYER_MASKS} from "../labs/world/native-shared-player-room.js";
import {petGeometry} from "../labs/world/lounge-cat.js";
import {spriteHit} from "../labs/world/sprite-hit.js";
import {activeDepth,prepareDepthOcclusion} from "../labs/world/depth-occlusion.js";
import {validateScopedCommands} from "../labs/world/gpu-scoped-command-pass.js";
import {createProjectedActorOwner} from "../labs/world/native-projected-actor-owner.js";
import {createProjectedCatSpecs} from "../labs/world/native-projected-cat.js";
const stage=process.argv[2],manifest=JSON.parse(fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json")),rows=new Map(manifest.files.map(r=>[r.destination,r]));
function bytes(k){const r=rows.get(NATIVE_ASSET_ALIASES[k].path);assert.ok(r,k);const b=fs.readFileSync(stage?stage+"/"+r.destination:r.source);assert.equal(crypto.createHash("sha256").update(b).digest("hex"),r.sha256);return new Uint8Array(b);}
const map=JSON.parse(new TextDecoder().decode(bytes("worldMap"))),full=createNativeScenePlan(map),normal=createMultiRegionAssembly(map),cat=createMultiRegionAssembly(map,{includeProjectedCat:true});
assert.equal(normal.fixture.slotKeys.length,30);assert.equal(normal.capabilities,MULTI_CAPS);assert.ok(!normal.fixture.effects.includes("cat"));
assert.equal(cat.fixture.slotKeys.length,33);assert.equal(cat.fixture.excludedSlotKeys.length,27);assert.deepEqual(cat.capabilities,MULTI_PROJECTED_CAT_CAPS);assert.deepEqual(validateNativeWorldAssembly(cat).routes,["desk","cat","lounge-seats","kitchen","orrery"]);assert.ok(!cat.fixture.effects.includes("cat-dreams")&&!cat.fixture.routes.includes("mugs"));
assert.deepEqual(full.filter(s=>cat.fixture.slotKeys.includes(s.key)).map(s=>s.key),cat.fixture.slotKeys);
const projected={kind:"projected-authored-target",key:"cat-pet-arm",state:Object.freeze({})};
assert.throws(()=>validateScopedCommands([projected]),/HOLD projected/);assert.equal(validateScopedCommands([projected],{allowProjectedTargets:true}),false);assert.throws(()=>validateScopedCommands([{kind:"clip-push",scope:{rect:[0,0,10,10]}},projected,{kind:"clip-pop"}],{allowProjectedTargets:true}),/inside unqualified clip scope/);
const catSlot=full.find(s=>s.key==="effect:cat"),provider={requires:["sprite"],maxCommands:1,emit:()=>[projected]};
assert.throws(()=>compileScopedNativeScene(map,{scopePlan:[catSlot],textureSizes:{},effects:{cat:provider},capabilities:["sprite","projected-authored-target"]}).compose({},{}),/Undeclared/);
const S=createProjectedCatSpecs(),h=Object.freeze({ax:1,ay:2,x:3,y:4,tx:5,ty:6,side:1,reach:.5,release:.2,heart:-.1,still:false});
assert.deepEqual(S["cat-pet-arm"].signature(h),S["cat-pet-arm"].signature({...h,heart:.5}));assert.deepEqual(S["cat-pet-glove-heart"].signature(h),S["cat-pet-glove-heart"].signature({...h,heart:-.2}));assert.notDeepEqual(S["cat-pet-glove-heart"].signature(h),S["cat-pet-glove-heart"].signature({...h,heart:.5}));
let uploads=0,releases=0,hidden=false;const gl=new Proxy({getParameter:()=>1024,createVertexArray:()=>({}),createTexture:()=>({}),getUniformLocation:()=>({}),texSubImage2D:()=>uploads++,deleteTexture:()=>releases++},{get:(o,k)=>k in o?o[k]:typeof k==="string"&&k===k.toUpperCase()?0:()=>{}});
const dummy={bounds:p=>[p.x,0,p.x+3,3],signature:p=>[p.x],paint(){},maxWorldWidth:8,maxWorldHeight:8,apron:2},own=createProjectedActorOwner(gl,{one:dummy},{hidden:()=>hidden,makeCanvas:()=>({width:1,height:1,getContext:()=>({reset(){},setTransform(){}})}),makeProgram:()=>({}),now:()=>0});
const descriptor=x=>Object.freeze({kind:"projected-authored-target",key:"one",state:Object.freeze({x})}),prep=q=>own.prepare([q],[1,1,.2,.3],{restoreParent(){}});
let d=descriptor(1);assert.ok(prep(d));own.sample(d,100,100);assert.equal(uploads,1);let same=descriptor(1);assert.ok(prep(same));assert.equal(uploads,1);assert.throws(()=>own.sample(d,100,100),/unprepared/);own.sample(same,100,100);hidden=true;assert.equal(prep(same),false);assert.equal(releases,1);assert.equal(own.snapshot().residentPixels,0);hidden=false;assert.ok(prep(same));assert.equal(uploads,2);own.dispose();
const masks=Object.fromEntries(SHARED_PLAYER_MASKS.map(k=>[k,bytes(k+"Hit")])),targets=createSharedSeatResolver(map,masks),depth=prepareDepthOcclusion(map.depthOcclusion,bytes("depthBytes")),B=map.boxes.cat;
function find(box,pred){const [x,y,w,h]=box;let best=null,e=Infinity;for(let v=y+.5;v<y+h;v++)for(let u=x+.5;u<x+w;u++){const a=(u-x-w/2)**2+(v-y-h/2)**2;if(a<e&&pred([u,v])){e=a;best=[u,v];}}assert.ok(best,"Missing exact source hit");return best;}
const units=[.27,1,1.3],left=find([B[0],B[1],B[2]/2,B[3]],p=>units.every(u=>spriteHit(masks.cat,map.catSprite.size,B,p,u))),right=find([B[0]+B[2]/2,B[1],B[2]/2,B[3]],p=>units.every(u=>spriteHit(masks.cat,map.catSprite.size,B,p,u))),leave=[355,304],seat=find(map.boxes.sofa,p=>units.every(u=>{const q=targets.seat(p,u);return !targets.hit("cat",p,u)&&q?.id==="sofa"&&(q.place.x<406||q.place.x>507)&&!activeDepth(depth,p,u).length;}));
let totals={draws:0,projected:0,locator:0,actions:0,petting:0,landing:0,departing:0};
for(const reduced of [false,true]){
 const obs=new Map(),assembly=createMultiRegionAssembly(map,{includeProjectedCat:true,observe:(id,s,c)=>obs.set(id,{...s,clock:c})});class Doc extends EventTarget{hidden=false;}
 const doc=new Doc(),pending=new Map(),draws=[],errors=[];let serial=0,time=0;
 const texSizes=Object.fromEntries(assembly.fixture.inputKeys.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture").map(k=>[k,rows.get(NATIVE_ASSET_ALIASES[k].path).dimensions]));
 const assets={plan:{fullWorld:false},textureSizes:texSizes,json:()=>map,bytes,upload:make=>make({images:{},sizes:texSizes,hidden:()=>doc.hidden})};
 const rt=createNativeWorldRuntime({...assembly,doc,registryFactory:()=>({async load(){return assets;},dispose(){}}),backendFactory:()=>({capabilities:assembly.capabilities,draw(cmds){for(const c of cmds)if(c.kind==="projected-authored-target")assert.ok(Object.isFrozen(c.state));draws.push(structuredClone(cmds));return true;},dispose(){}}),readView:()=>({unit:1,skyScale:1,projection:[1,1,0,0],rects:[[0,0,1344,756]]}),projectPointer:e=>({point:[e.clientX,e.clientY],unit:1}),request(fn){const id=++serial;pending.set(id,fn);return id;},cancel:id=>pending.delete(id),now:()=>time,wallNow:()=>1700000000000+time,reduced:()=>reduced,debugTrace:true,onError:e=>errors.push(String(e))});
 function tick(n=1){for(let i=0;i<n&&pending.size;i++){assert.equal(pending.size,1);time+=1000/60+.001;const [id,fn]=pending.entries().next().value;pending.delete(id);fn(time);assert.deepEqual(errors,[]);}}
 const evt=(type,p)=>({type,clientX:p[0],clientY:p[1],isTrusted:true,isPrimary:type!=="click",button:0,pointerId:1,pointerType:"mouse"});
 const drain=()=>{for(let i=0;i<3&&rt.snapshot().queuedInput;i++)tick();assert.equal(rt.snapshot().queuedInput,0);};
 const move=p=>{assert.ok(rt.handlePointer(evt("pointermove",p)));drain();},click=p=>{for(const type of ["pointermove","pointerdown","pointerup","click"])assert.ok(rt.handlePointer(evt(type,p)));drain();},state=()=>obs.get("player-room").state;
 const ready=rt.start();for(let i=0;i<100&&rt.snapshot().status!=="first-frame"&&rt.snapshot().status!=="failed";i++)await new Promise(r=>setImmediate(r));assert.equal(rt.snapshot().status,"first-frame",rt.snapshot().failure);tick();await ready;
 function verify(){const p=state(),c=obs.get("player-room").slots["effect:cat"].commands,keys=c.map(q=>q.key??q.shape),groups=c.filter(q=>q.kind==="projected-authored-target");assert.ok(p.riders<=1&&(p.locatorPasses??0)<=1);if(p.locatorPasses){assert.ok(p.ordinary&&!p.depthActive&&p.riders===1);totals.locator++;}
  if(p.petPose?.kind==="landing")totals.landing++;if(p.petPose?.kind==="departing")totals.departing++;
  if(p.petPose?.kind==="petting"){totals.petting++;assert.equal(p.riders,1);assert.deepEqual(p.hand,petGeometry(p.petPose,map.boxes.cat,reduced));if(p.hand?.reach){assert.deepEqual(groups.map(q=>q.key),["cat-pet-arm","cat-pet-glove-heart"]);assert.ok(groups.every(q=>JSON.stringify(q.state)===JSON.stringify(p.hand)));const a=keys.indexOf("cat-pet-arm"),b=keys.indexOf("cat-pet-glove-heart"),k=keys.indexOf("cat"),l=keys.indexOf("playerCompact");assert.ok(l<a&&a<b&&(p.petPose.side==="right"?a<k&&k<b:k<l));totals.projected++;}}else assert.equal(groups.length,0);
 }
 for(const [side,p] of [["left",left],["right",right]]){move(p);assert.equal(state().riders,1);assert.equal(state().locatorPasses,1,"Exact original sofa locator repaint");verify();click(p);for(let i=0;i<160;i++){tick();verify();if(reduced&&!pending.size)break;}assert.equal(state().petPose?.kind,"petting");assert.equal(state().petPose?.side,side);assert.ok(state().hand?.reach>0);totals.actions++;move(leave);for(let i=0;i<60;i++){tick();verify();if(!pending.size)break;}assert.equal(state().petPose,null);assert.ok(state().ordinary&&state().riders===1);}
 move(seat);click(seat);tick(100);assert.equal(state().petPose?.kind,"seated");assert.equal(state().petPose?.seatKind,"sofa");assert.equal(state().riders,1);assert.equal(draws.at(-1).filter(c=>c.kind==="projected-authored-target").length,0);totals.actions++;assert.equal(rt.snapshot().hitActions,3);totals.draws+=draws.length;rt.dispose();assert.equal(pending.size,0);
}
assert.ok(totals.projected>100&&totals.landing>0&&totals.departing>0&&totals.locator>0);console.log(JSON.stringify({...totals,sourceOnly:true,fullWorld:false,selected:33,excluded:27,performanceMeasured:false}));
