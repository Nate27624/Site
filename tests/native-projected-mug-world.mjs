// Isolated mug scope: actual shared source runtime and input owner; mock GPU only.
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
import {createMultiRegionAssembly,MULTI_CAPS,MULTI_PROJECTED_MUG_CAPS,projectedMugTargets} from "../labs/world/native-multi-region.js";
import {createNativeWorldRuntime,validateNativeWorldAssembly} from "../labs/world/native-world-runtime.js";
import {createNativeScenePlan} from "../labs/world/native-scene-order.js";
import {NATIVE_ASSET_ALIASES} from "../labs/world/native-asset-contract.js";
import {createSharedSeatResolver,SHARED_PLAYER_MASKS} from "../labs/world/native-shared-player-room.js";
import {mugs,mugPose} from "../labs/world/mug-motion.js";
import {activeDepth,prepareDepthOcclusion} from "../labs/world/depth-occlusion.js";
import {createProjectedMugSpecs} from "../labs/world/native-projected-mug.js";
import {planProjectedTarget,PROJECTED_TARGET_LIMITS} from "../labs/world/native-projected-actor-owner.js";
const stage=process.argv[2],manifest=JSON.parse(fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json")),rows=new Map(manifest.files.map(r=>[r.destination,r]));
function bytes(k){const r=rows.get(NATIVE_ASSET_ALIASES[k].path);assert.ok(r,k);const b=fs.readFileSync(stage?stage+"/"+r.destination:r.source);assert.equal(b.length,r.bytes);assert.equal(crypto.createHash("sha256").update(b).digest("hex"),r.sha256);return new Uint8Array(b);}
const map=JSON.parse(new TextDecoder().decode(bytes("worldMap"))),normal=createMultiRegionAssembly(map),mugScope=createMultiRegionAssembly(map,{includeProjectedMug:true}),full=createNativeScenePlan(map);
assert.equal(normal.fixture.slotKeys.length,30);assert.equal(normal.capabilities,MULTI_CAPS);assert(!normal.fixture.routes.includes("mugs"));
assert.equal(mugScope.fixture.slotKeys.length,33);assert.equal(mugScope.fixture.excludedSlotKeys.length,27);assert.deepEqual(mugScope.capabilities,MULTI_PROJECTED_MUG_CAPS);
assert.deepEqual(validateNativeWorldAssembly(mugScope).routes,["desk","mugs","lounge-seats","kitchen","orrery"]);
assert(!mugScope.fixture.routes.includes("cat")&&!mugScope.fixture.effects.includes("cat-dreams"));assert.throws(()=>createMultiRegionAssembly(map,{includeProjectedCat:true,includeProjectedMug:true}),/isolated/);
assert.deepEqual(full.filter(s=>mugScope.fixture.slotKeys.includes(s.key)).map(s=>s.key),mugScope.fixture.slotKeys);
const masks=Object.fromEntries(SHARED_PLAYER_MASKS.map(k=>[k,bytes(k+"Hit")])),targets=createSharedSeatResolver(map,masks),depth=prepareDepthOcclusion(map.depthOcclusion,bytes("depthBytes"));
const texSizes=Object.fromEntries(mugScope.fixture.inputKeys.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture").map(k=>[k,rows.get(NATIVE_ASSET_ALIASES[k].path).dimensions]));
const exact=projectedMugTargets(map,{textureSizes:texSizes,bytes});
const hits=Object.fromEntries(mugs.map(m=>[m.name,exact["mug-"+m.name]])),leave=[355,304],S=createProjectedMugSpecs();
assert.deepEqual(hits,{left:[463.5,449.5],right:[550.5,449.5]});
for(const m of mugs)assert([.27,1,1.3].every(u=>targets.mug(hits[m.name],u)?.name===m.name));
assert(activeDepth(depth,hits.right,.27).some(q=>q.id==="pond-balustrade"),"Correct right mug compact depth witness");
let totals={draws:0,projected:0,actions:0,contact:0,holding:0,approach:0,lower:0,finished:0,cancelled:0,completedReduced:0,maxPixels:0};
for(const unit of [1.252900232,.27827380952380953])for(const reduced of [false,true]){
 const projection=unit<1?[unit*2,unit*2,16,633.625]:[unit,unit,118.051044,66.403712];
 const obs=new Map(),assembly=createMultiRegionAssembly(map,{includeProjectedMug:true,observe:(id,s,c)=>obs.set(id,{...s,clock:c})});class Doc extends EventTarget{hidden=false;}
 const doc=new Doc(),pending=new Map(),draws=[],errors=[];let serial=0,time=0;
 const texSizes=Object.fromEntries(assembly.fixture.inputKeys.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture").map(k=>[k,rows.get(NATIVE_ASSET_ALIASES[k].path).dimensions]));
 const assets={plan:{fullWorld:false},textureSizes:texSizes,json:()=>map,bytes,upload:make=>make({images:{},sizes:texSizes,hidden:()=>doc.hidden})};
 const rt=createNativeWorldRuntime({...assembly,doc,registryFactory:()=>({async load(){return assets;},dispose(){}}),backendFactory:()=>({capabilities:assembly.capabilities,draw(cmds){for(const c of cmds)if(c.kind==="projected-authored-target")assert(Object.isFrozen(c.state));draws.push(structuredClone(cmds));return true;},dispose(){}}),readView:()=>({unit,skyScale:1,projection,rects:[[0,0,unit<1?780:1920,unit<1?1688:1080]]}),projectPointer:e=>({point:[e.clientX,e.clientY],unit}),request(fn){const id=++serial;pending.set(id,fn);return id;},cancel:id=>pending.delete(id),now:()=>time,wallNow:()=>1700000000000+time,reduced:()=>reduced,debugTrace:true,onError:e=>errors.push(String(e))});
 function tick(n=1){for(let i=0;i<n&&pending.size;i++){assert.equal(pending.size,1);time+=1000/60+.001;const [id,fn]=pending.entries().next().value;pending.delete(id);fn(time);assert.deepEqual(errors,[]);}}
 const evt=(type,p)=>({type,clientX:p[0],clientY:p[1],isTrusted:true,isPrimary:type!=="click",button:0,pointerId:1,pointerType:"mouse"});
 const drain=()=>{for(let i=0;i<4&&rt.snapshot().queuedInput;i++)tick();assert.equal(rt.snapshot().queuedInput,0);};
 const move=p=>{assert(rt.handlePointer(evt("pointermove",p)));drain();},click=p=>{for(const type of ["pointermove","pointerdown","pointerup","click"])assert(rt.handlePointer(evt(type,p)));drain();},state=()=>obs.get("player-room").state;
 const ready=rt.start();for(let i=0;i<100&&rt.snapshot().status!=="first-frame"&&rt.snapshot().status!=="failed";i++)await new Promise(r=>setImmediate(r));assert.equal(rt.snapshot().status,"first-frame",rt.snapshot().failure);tick();await ready;
 function verify(){
  const p=state(),q=obs.get("player-room").slots["effect:coffee-table"].commands,groups=q.filter(c=>c.kind==="projected-authored-target"),keys=q.map(c=>c.key);assert(p.riders<=1);
  if(p.sipPose){
   const m=p.sipPose;assert.equal(p.riders,1);assert(!p.ordinary&&!p.petPose&&!p.deskPose);
   assert.deepEqual(p.visiblePlayer,m.point);assert(m.clearance>=2.25-1e-9);
   assert.equal(keys[0],"playerCompact");assert.equal(keys[1],m.holding?"table-clean-"+m.name:"coffee-table");
   if(m.reach){assert.deepEqual(groups.map(c=>c.key),["mug-sip-arm","mug-sip-glove"]);assert(groups.every(c=>JSON.stringify(c.state)===JSON.stringify(m)));
    assert(keys.indexOf("mug-sip-arm")<keys.indexOf("mug-sip-glove"));
    if(m.holding)assert(keys.indexOf("mug-sip-arm")<keys.indexOf("cup-"+m.name)&&keys.indexOf("cup-"+m.name)<keys.indexOf("mug-sip-glove"));
    let pixels=0;for(const c of groups)pixels+=planProjectedTarget(S[c.key].bounds(m),projection,S[c.key]).pixels;
    assert(pixels<=PROJECTED_TARGET_LIMITS.maxResidentPixels);totals.maxPixels=Math.max(totals.maxPixels,pixels);totals.projected++;
   }
   if(m.holding)totals.holding++;if(m.contact>.99)totals.contact++;
   if(!m.reach)totals.approach++;if(!reduced&&m.reach>0&&m.reach<1&&!m.holding)totals.lower++;
  }else assert.deepEqual(keys,["coffee-table"]);
 }
 for(const m of mugs){
  move(leave);move(hits[m.name]);click(hits[m.name]);assert.equal(state().sipPose?.name,m.name);totals.actions++;
  let active=true;for(let i=0;i<145;i++){tick();verify();if(!state().sipPose){active=false;break;}}
  assert(!active&&state().ordinary&&state().riders===1,"Natural mug completion and ordinary player restore");
  totals.finished++;if(reduced)totals.completedReduced++;
  move(hits[m.name]);click(hits[m.name]);assert.equal(state().sipPose?.name,m.name);totals.actions++;tick(12);verify();move(leave);tick();assert.equal(state().sipPose,null);assert(state().ordinary);totals.cancelled++;
 }
 assert.equal(rt.snapshot().hitActions,4);assert.equal(rt.snapshot().queuedInput,0);totals.draws+=draws.length;rt.dispose();assert.equal(pending.size,0);
}
assert(totals.projected>100&&totals.contact>0&&totals.holding>0&&totals.approach>0&&totals.finished===8&&totals.completedReduced===4&&totals.cancelled===8);
console.log(JSON.stringify({...totals,hits,sourceOnly:true,fullWorld:false,selected:33,excluded:27,performanceMeasured:false}));
