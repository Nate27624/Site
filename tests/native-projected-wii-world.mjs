// Shared original Wii route source proof; mock backend only, no rendering claim.
import fs from "node:fs";import crypto from "node:crypto";import assert from "node:assert/strict";
import {createProjectedWiiAssembly} from "../labs/world/native-projected-wii-assembly.js";
import {createNativeWorldRuntime,validateNativeWorldAssembly} from "../labs/world/native-world-runtime.js";
import {NATIVE_ASSET_ALIASES} from "../labs/world/native-asset-contract.js";
import {createSharedBandResolver} from "../labs/world/native-shared-player-room.js";
import {createNativeScenePlan} from "../labs/world/native-scene-order.js";
import {planProjectedTarget,PROJECTED_TARGET_LIMITS} from "../labs/world/native-projected-actor-owner.js";
globalThis.Path2D=class{constructor(){} moveTo(){} lineTo(){} closePath(){}};globalThis.document={addEventListener(){}};
const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};Object.defineProperty(globalThis,"localStorage",{value:storage,configurable:true});
const stage=process.argv[2],manifest=JSON.parse(fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json")),rows=new Map(manifest.files.map(r=>[r.destination,r]));
function bytes(k){const r=rows.get(NATIVE_ASSET_ALIASES[k].path);assert.ok(r,k);const b=fs.readFileSync(stage?stage+"/"+r.destination:r.source);assert.equal(crypto.createHash("sha256").update(b).digest("hex"),r.sha256);return new Uint8Array(b)}
const map=JSON.parse(new TextDecoder().decode(bytes("worldMap")));const band=createSharedBandResolver(map);let leave=null;for(let y=510;y>=490&&!leave;y-=5)for(let x=185;x<=220&&!leave;x+=5)if(band([x,y])==="front")leave=[x,y];assert.ok(leave,"missing source front exit");let phases=new Set,labels=new Set,drawCount=0,maxPixels=0;
for(const reduced of [false,true]){
 values.set("personalRealm.loungeTvPower","off");let latest,specs,stageObj={dataset:{},classList:{contains:()=>false},dispatchEvent(){}};
 const a=createProjectedWiiAssembly(map,{observe:s=>latest=s,withTargets:s=>specs=s,makeStage:()=>stageObj,shotRandom:()=>.7});
 assert.deepEqual(validateNativeWorldAssembly(a).routes,["media","lounge-seats"]);assert.deepEqual(createNativeScenePlan(map).filter(s=>a.fixture.slotKeys.includes(s.key)).map(s=>s.key),a.fixture.slotKeys);
 class Doc extends EventTarget{hidden=false}const doc=new Doc(),pending=new Map(),errors=[];let id=0,time=0;
 const sizes=Object.fromEntries(a.fixture.inputKeys.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture").map(k=>[k,rows.get(NATIVE_ASSET_ALIASES[k].path).dimensions]));
 const assets={plan:{fullWorld:false},textureSizes:sizes,json:()=>map,bytes,upload:make=>make({images:{},sizes,hidden:()=>doc.hidden})};
 const runtime=createNativeWorldRuntime({...a,doc,registryFactory:()=>({async load(){return assets},dispose(){}}),backendFactory:()=>({capabilities:a.capabilities,draw(commands){const groups=commands.filter(c=>c.kind==="projected-authored-target");assert.ok(groups.length===1||groups.length===2);let pixels=0;for(const c of groups){assert.ok(Object.isFrozen(c.state));pixels+=planProjectedTarget(specs[c.key].bounds(c.state),[2,2,.2,-.3],specs[c.key]).pixels}assert.ok(pixels<=PROJECTED_TARGET_LIMITS.maxResidentPixels);maxPixels=Math.max(maxPixels,pixels);drawCount++;return true},dispose(){}}),readView:()=>({unit:1,skyScale:1,projection:[1,1,0,0],rects:[[0,0,1344,756]]}),projectPointer:e=>({point:[e.clientX,e.clientY],unit:1}),request(fn){pending.set(++id,fn);return id},cancel:i=>pending.delete(i),now:()=>time,wallNow:()=>1700000000000+time,reduced:()=>reduced,debugTrace:true,onError:e=>errors.push(String(e))});
 function tick(n=1){for(let i=0;i<n&&pending.size;i++){assert.equal(pending.size,1);time+=1000/60+.001;const [i,fn]=pending.entries().next().value;pending.delete(i);fn(time);assert.deepEqual(errors,[]);const p=latest.state;assert.ok(p.riders<=1);if(p.wii?.phase)phases.add(p.wii.phase);if(p.media.shot?.shot?.label)labels.add(p.media.shot.shot.label);if(p.wii?.phase==="approach"||p.wii?.phase==="insert"){const c=latest.slots["hook:avatar/"+p.band].commands;assert.equal(c.at(-1).key,"wii-props");assert.equal(c.at(-2).key,"playerCompact")}if(p.bagLayer&&p.petPose?.wii){const c=latest.slots["effect:beanbag"].commands;assert.deepEqual(c.map(x=>x.key),["beanbag","playerCompact","wii-props"])}}}
 const evt=(type,p)=>({type,clientX:p[0],clientY:p[1],isTrusted:true,isPrimary:type!=="click",button:0,pointerId:1,pointerType:"mouse"});
 function send(type,p){assert.ok(runtime.handlePointer(evt(type,p)))}function drain(){for(let i=0;i<4&&runtime.snapshot().queuedInput;i++)tick();assert.equal(runtime.snapshot().queuedInput,0)}
 function click(p){for(const type of ["pointermove","pointerdown","pointerup","click"])send(type,p);drain()}
 const begin=runtime.start();for(let i=0;i<100&&runtime.snapshot().status!=="first-frame"&&runtime.snapshot().status!=="failed";i++)await new Promise(r=>setImmediate(r));assert.equal(runtime.snapshot().status,"first-frame",runtime.snapshot().failure);tick();await begin;
 click([258,463]);tick(reduced?10:2000);assert.equal(latest.state.riders,1);assert.ok(latest.state.wii.playing);assert.equal(stageObj.dataset.loungeTv,"on");assert.equal(values.get("personalRealm.loungeTvPower"),"off");assert.equal(latest.state.wiiWake,1);
 // Exit far from the seat anchor, remains in deliberately supported front band.
 send("pointermove",leave);drain();tick(80);assert.equal(latest.state.wii,null);assert.equal(latest.state.petPose,null);
 click([260,405]);assert.equal(stageObj.dataset.loungeTv,"off");assert.equal(values.get("personalRealm.loungeTvPower"),"off");click([260,405]);assert.equal(stageObj.dataset.loungeTv,"on");assert.equal(values.get("personalRealm.loungeTvPower"),"on");assert.equal(runtime.snapshot().hitActions,3);
 runtime.dispose();assert.equal(pending.size,0)
}
assert.equal(labels.size,7);assert.equal(phases.size,5);console.log(JSON.stringify({drawCount,maxPixels,labels:[...labels],phases:[...phases],sourceOnly:true,performanceMeasured:false,qualified:false}));
