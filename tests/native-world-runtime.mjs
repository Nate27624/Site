// Source-only assembly/lifecycle unit tests. Uses the actual frozen map and
// native painter/scheduler modules; mocked room emissions/hits/backend are
// intentionally scoped fixtures, not a claim of full native runtime or FPS.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createNativeScenePlan} from "../labs/world/native-scene-order.js";
import {createNativeWorldRuntime,validateNativeWorldAssembly} from "../labs/world/native-world-runtime.js";
import {createStaticPlateViewTransaction} from "../labs/world/native-static-projected-plates.js";
import {PROVIDER_ASSETS} from "../labs/world/native-asset-contract.js";
const map=JSON.parse(readFileSync("labs/world/art/frozen-c75/world.json","utf8"));
const full=createNativeScenePlan(map),selected=full.filter(s=>["sky","sky-city","windmill","blossom-tree","base-consolidated-0"].includes(s.id));
const effects=["sky-city","windmill"],hooks=["blossom-tree"],routes=["city","blossom"];
const scopeKeys=[...new Set(["worldMap","sky","base-consolidated-0",...effects.flatMap(k=>PROVIDER_ASSETS[k]),...hooks.flatMap(k=>PROVIDER_ASSETS[k])])];
const bind=(id,owner)=>({owner,maxCommands:2,requires:["sprite"],assetKeys:[...PROVIDER_ASSETS[id]]});
const evt=(type,x=10,extra={})=>({type,clientX:x,clientY:20,isTrusted:true,isPrimary:true,button:0,pointerId:7,pointerType:"mouse",...extra});
const turn=()=>new Promise(r=>setImmediate(r));
async function waitFor(f){for(let i=0;i<50;i++){if(f())return;await turn();}assert.ok(f(),"Async state did not settle");}
let passes=0;
async function test(name,fn){await fn();passes++;console.log("PASS",name);}
function harness({hidden=false,active=true,failAdvance=false,failDraw=false,delayBoot=false,streamUpload=false,delayUpload=false,withUI=false,badScope=false,badSnapshot=false,capturePointer=false,viewFixture=false}={}){
 class Doc extends EventTarget{hidden=hidden;set(h){this.hidden=h;this.dispatchEvent(new Event("visibilitychange"));}}
 const doc=new Doc(),pending=new Map(),callbacks=[],events=[],advances=[],snapshots=[],draws=[],errors=[],lostHandlers=[];let serial=0,time=0,loads=0,uploads=0,disposes=0,targetParks=0,created=0,armed=true,resolveBoot,resolveUpload,committedUploads=0,uiMounts=0,uiDisposes=0,uiParks=0,uiSubmits=0;
 const view=(size)=>({skyScale:1,projection:[size,size,0,0],rects:[[0,0,200*size,150*size]],unit:size});
 let wanted=view(1),deferPrepare=false,failUpload=0,failGuard=false,uiSuspended=false,uiDraft="",uiWriteActions=0;
 const ownership=[],preparations=[],writes=[],layout=[],guards=[],releases=[];
 const authority={measureDesiredView:()=>wanted,viewKey:v=>String(v.unit),applyBacking(v){layout.push(v.unit);return true;},guardFullDraw(){guards.push("full");ownership.push("guard");return !failGuard;},
  createGeneration(ports){
   let serial=0;
   const planFor=v=>Object.freeze({view:v,viewKey:String(v.unit),mode:v.unit===1?"linear":"projected"});
   return createStaticPlateViewTransaction({...ports,initialPlan:planFor(ports.initialView),planFor,
    async prepare(plan,{signal}){const item={plan,signal,done:null};preparations.push(item);if(deferPrepare)await new Promise(resolve=>{item.done=resolve;});let disposed=false;return {plan,writes:[{id:"a"},{id:"b"}],dispose(){assert.equal(disposed,false);disposed=true;releases.push(plan.viewKey);}};},
    validateStage:(stage,plan)=>stage.plan===plan&&stage.writes.map(w=>w.id).join(",")==="a,b",
    upload(row){writes.push(row.id);serial++;return serial!==failUpload;},guard(){return true;}});
  }};
 const stats=()=>({ownership,preparations,writes,layout,guards,releases,uiSuspended,uiDraft,uiWriteActions,loads,uploads,disposes,targetParks,created,committedUploads,uiMounts,uiDisposes,uiParks,uiSubmits,events,advances,snapshots,draws,errors});
 function makeRoom(id,{slotKeys}){
  created++;let state=0,livePoint=null;
  return {
   initialize(ctx){assert.equal(ctx.clock.revision,0);},
   advance(ctx){if(failAdvance&&id==="atlas")throw Error("test owner failure");state++;advances.push(viewFixture?[id,ctx.clock.revision,ctx.view.unit]:[id,ctx.clock.revision]);},
   snapshot(ctx){snapshots.push([id,ctx.clock.revision]);const slots=Object.fromEntries((slotKeys[id]??[]).map(k=>[k,{commands:[{id:k,state,rev:ctx.clock.revision}]}]));if(badSnapshot&&id==="atlas")delete slots[Object.keys(slots)[0]];return {slots,state};},
   wantsFrame(){return active;},
   pointer(e,p){livePoint=p?.point?.slice()??null;events.push(["pointer",e.type,p?.point??null]);},
   ...(capturePointer&&id==="atlas"?{captureBefore(){return {player:livePoint?.slice()??null};}}:{}),
   hit(route,p){if(p.point[0]<0)return null;if(route==="city")return p.point[0]<100?"actual-city-test":null;return "actual-blossom-test";},
   activate(route,target,p,ctx){assert.ok(Object.isFrozen(ctx.before)&&Object.isFrozen(ctx.before.rooms));events.push(["action",route,target,p.point]);if(capturePointer){assert.ok(Object.isFrozen(ctx.pointerBefore));if(ctx.pointerBefore.player)assert.ok(Object.isFrozen(ctx.pointerBefore.player));events.push(["pointerBefore",ctx.pointerBefore.player,ctx.before.revision]);}return true;}
  };
 }
 function registryFactory(){
  let currentBackend=null,closed=false;
  return {
   async load(req){loads++;assert.equal(req.fixture.id,"runtime-unit");assert.deepEqual(req.fixture.inputKeys,scopeKeys);
    if(delayBoot&&loads===1)await new Promise(r=>{resolveBoot=r;});
    if(closed)throw Error("test registry closed");
    const handle={plan:{fullWorld:false},json:key=>{assert.equal(key,"worldMap");return map;},textureSizes:{"sky":[1344,756],"base-consolidated-0":[1997,1240]},
     upload(factory){assert.equal(streamUpload,false);uploads++;currentBackend=factory({images:{},sizes:handle.textureSizes,hidden:()=>doc.hidden});committedUploads++;return currentBackend;},
     ...(streamUpload?{async uploadStreaming(factory){uploads++;currentBackend=factory({images:{},sizes:handle.textureSizes,hidden:()=>doc.hidden,deferTextureUploads:true});if(delayUpload&&uploads===1)await new Promise(r=>{resolveUpload=r;});if(closed)throw Error("test streaming registry closed");committedUploads++;return currentBackend;}}:{})
    };return handle;
   },
   dispose(){if(closed)return;closed=true;disposes++;currentBackend?.dispose?.();}
  };
 }
 const compiler=(map,{scopePlan,effects,hooks})=>({plan:scopePlan,compose(frame,view,{commands,trace}){
  assert.ok(Object.isFrozen(frame)&&Object.isFrozen(frame.rooms));commands.length=0;if(trace)trace.length=0;
  for(const slot of scopePlan){const n=commands.length;
   if(slot.kind==="plate"||slot.id==="sky")commands.push({id:slot.key,rev:frame.revision});
   else{const row=(slot.kind==="effect"?effects:hooks)[slot.id].emit(frame,slot,view);assert.ok(Object.isFrozen(row)&&Object.isFrozen(row.commands));commands.push(...row.commands);}
   if(trace)trace.push({key:slot.key,first:n,count:commands.length-n});
  }return{commands};}});
 const config={
  fixture:{id:"runtime-unit",effects,hooks,routes,inputKeys:scopeKeys,slotKeys:(badScope?[...selected].reverse():selected).map(s=>s.key),compile:compiler},
  owners:{atlas:{create:s=>makeRoom("atlas",s)},tree:{create:s=>makeRoom("tree",s)}},
  effects:Object.fromEntries(effects.map(id=>[id,bind(id,"atlas")])),hooks:{"blossom-tree":bind("blossom-tree","tree")},
  routes:{city:{owner:"atlas",assetKeys:["worldMap","cityHit"]},blossom:{owner:"tree",assetKeys:["worldMap"]}},pointerOwner:"atlas",capabilities:["sprite"],
  doc,registryFactory,backendFactory({onLost,hidden}){lostHandlers.push(onLost);return {draw(cmds){assert.equal(hidden(),false);if(failDraw)return false;if(viewFixture)ownership.push("draw");draws.push(cmds.map(c=>({...c})));return true;},parkTargets(){assert.equal(hidden(),true);targetParks++;},dispose(){}};},
  request(fn){const id=++serial;pending.set(id,fn);callbacks.push(fn);return id;},cancel:id=>pending.delete(id),
  now:()=>time,wallNow:()=>1700000000000+time,readView:()=>({skyScale:1,projection:[1,1,0,0],rects:[[0,0,200,150]]}),
  ...(withUI||viewFixture?{uiFactory(){assert.ok(committedUploads>0,"UI cannot mount on incomplete texture owner");uiMounts++;return {blocked:()=>false,state:()=>({}),hitMailbox:()=>null,activateMailbox:()=>false,needsFrame:()=>false,flush(){if(viewFixture){assert.equal(uiSuspended,false);ownership.push("flush");}},notePointer(){},resize(){},afterSubmit(){uiSubmits++;},...(viewFixture?{suspendView(){assert.equal(uiSuspended,false);uiSuspended=true;ownership.push("suspend");return true;},resumeView(){assert.equal(uiSuspended,true);uiSuspended=false;ownership.push("resume");return true;}}:{}),park(){uiParks++;},dispose(){uiDisposes++;}};}}:{}),
  ...(viewFixture?{viewAuthority:authority}:{}),projectPointer:e=>({point:[e.clientX,e.clientY],unit:1}),profile:true,debugTrace:true,onError:e=>errors.push(String(e))
 };
 const runtime=createNativeWorldRuntime(config);
 const tick=(ts)=>{assert.equal(pending.size,1);time=ts;const [id,fn]=pending.entries().next().value;pending.delete(id);fn(ts);};
 async function begin(){const ready=runtime.start();await waitFor(()=>runtime.snapshot().status==="first-frame"||runtime.snapshot().status==="failed");return {ready};}
 async function first(){const {ready}=await begin();tick(time);await ready;return runtime.snapshot();}
 return {runtime,config,doc,pending,callbacks,stats,tick,begin,first,setView:n=>{wanted=view(n);},typeDraft:value=>{if(uiSuspended||!uiMounts||uiDisposes)return false;uiDraft=value;uiWriteActions++;return true;},deferPrepare:v=>{deferPrepare=v;},failUpload:n=>{failUpload=n;},failGuard:v=>{failGuard=v;},resolveBoot:()=>resolveBoot?.(),resolveUpload:()=>resolveUpload?.(),lost:i=>lostHandlers[i??lostHandlers.length-1](),setActive:v=>{active=v;}};
}
await test("full missing registrations fail before any boot or asset I/O",async()=>{
 const h=harness();const cfg={...h.config,fixture:null};assert.throws(()=>validateNativeWorldAssembly(cfg),/Missing\/unexpected native effect/);assert.equal(h.stats().loads,0);h.runtime.dispose();
});
await test("exact c75 selected order, first successful submission is readiness",async()=>{
 const h=harness(),{ready}=await h.begin();let done=false;ready.then(()=>done=true);
 assert.equal(h.runtime.snapshot().status,"first-frame");assert.equal(done,false);assert.equal(h.stats().draws.length,0);
 h.tick(0);await ready;assert.equal(h.runtime.snapshot().status,"ready");assert.equal(h.runtime.snapshot().fullWorld,false);
 assert.deepEqual(h.runtime.snapshot().trace.map(r=>r.key),selected.map(s=>s.key));assert.equal(h.stats().advances.length,0);
 assert.equal(h.stats().snapshots.length,2);assert.equal(h.pending.size,1);
 h.tick(17);assert.equal(h.stats().advances.length,2);assert.equal(h.stats().snapshots.length,4);assert.equal(h.stats().draws.length,2);
 h.tick(67);assert.equal(h.runtime.snapshot().scheduler.maxStepsPerCallback,3);assert.equal(h.stats().advances.length,8);assert.equal(h.stats().draws.length,3);
 assert.equal(h.runtime.snapshot().updateCount,4);assert.equal(h.runtime.snapshot().submitted,3);h.runtime.dispose();
});
await test("missing source route input is rejected before any load",async()=>{const h=harness(),cfg={...h.config,routes:{...h.config.routes,city:{owner:"atlas",assetKeys:["worldMap"]}}};assert.throws(()=>validateNativeWorldAssembly(cfg),/Missing source route asset cityHit/);assert.equal(h.stats().loads,0);h.runtime.dispose();});
await test("explicit wrong painter order rejected before room factories or GPU upload",async()=>{
 const h=harness({badScope:true}),ready=h.runtime.start();await assert.rejects(ready,/painter keys\/order mismatch/);assert.equal(h.stats().created,0);assert.equal(h.stats().uploads,0);h.runtime.dispose();
});
await test("hidden initial boot, park stale RAF, same frame and room state on return",async()=>{
 const h=harness({hidden:true}),ready=h.runtime.start();await turn();assert.equal(h.stats().loads,0);assert.equal(h.pending.size,0);
 h.doc.set(false);await waitFor(()=>h.runtime.snapshot().status==="first-frame");h.tick(0);await ready;h.tick(17);
 const r=h.runtime.snapshot().revision,draws=h.stats().draws.length,stale=h.callbacks.at(-1);h.doc.set(true);assert.equal(h.pending.size,0);assert.equal(h.stats().targetParks,1);h.doc.set(true);assert.equal(h.stats().targetParks,1);stale(5000);assert.equal(h.stats().draws.length,draws);assert.equal(h.runtime.snapshot().revision,r);
 assert.equal(h.runtime.handlePointer(evt("pointerdown")),false);h.doc.set(false);h.tick(6000);assert.equal(h.runtime.snapshot().revision,r);assert.equal(h.stats().draws.length,draws+1);assert.equal(h.stats().loads,1);assert.equal(h.stats().created,2);assert.equal(h.stats().uploads,1);
 assert.deepEqual(h.stats().draws.at(-1),h.stats().draws.at(-2));h.doc.set(true);assert.equal(h.stats().targetParks,2);h.runtime.dispose();h.doc.set(false);h.doc.set(true);assert.equal(h.stats().targetParks,2);
});
await test("park before first submission retains backend and ready promise",async()=>{
 const h=harness(),{ready}=await h.begin();assert.equal(h.stats().uploads,1);h.doc.set(true);assert.equal(h.stats().targetParks,1);
 assert.equal(h.pending.size,0);assert.equal(h.stats().draws.length,0);h.doc.set(false);h.tick(1000);await ready;
 assert.equal(h.stats().uploads,1);assert.equal(h.stats().loads,1);assert.equal(h.stats().draws.length,1);assert.equal(h.runtime.snapshot().status,"ready");h.runtime.dispose();
});
await test("hidden during asynchronous boot tears down and starts fresh only visible",async()=>{
 const h=harness({delayBoot:true}),ready=h.runtime.start();await waitFor(()=>h.stats().loads===1);
 h.doc.set(true);assert.equal(h.stats().disposes,1);assert.equal(h.stats().targetParks,0);h.resolveBoot();await waitFor(()=>h.runtime.snapshot().status==="waiting-visible");assert.equal(h.stats().created,0);assert.equal(h.stats().uploads,0);
 h.doc.set(false);await waitFor(()=>h.runtime.snapshot().status==="first-frame");h.tick(0);await ready;assert.equal(h.stats().loads,2);assert.equal(h.stats().created,2);h.runtime.dispose();
});
await test("streaming without UI blocks all draws until complete; real hidden restart then warm return",async()=>{
 const h=harness({streamUpload:true,delayUpload:true}),ready=h.runtime.start();await waitFor(()=>h.stats().uploads===1);
 assert.equal(h.runtime.snapshot().status,"booting");assert.equal(h.pending.size,0);assert.equal(h.stats().draws.length,0);assert.equal(h.stats().committedUploads,0);
 h.doc.set(true);assert.equal(h.stats().disposes,1);h.resolveUpload();await waitFor(()=>h.runtime.snapshot().status==="waiting-visible");assert.equal(h.stats().draws.length,0);
 h.doc.set(false);await waitFor(()=>h.runtime.snapshot().status==="first-frame");h.tick(0);await ready;
 assert.equal(h.stats().uploads,2);assert.equal(h.stats().loads,2);assert.equal(h.stats().committedUploads,1);assert.equal(h.stats().draws.length,1);
 h.doc.set(true);h.doc.set(false);h.tick(1000);assert.equal(h.stats().uploads,2);assert.equal(h.stats().loads,2);h.runtime.dispose();
});
await test("streaming and UI mount only after complete upload; hidden abort no UI; warm keeps one island",async()=>{
 const h=harness({streamUpload:true,delayUpload:true,withUI:true}),ready=h.runtime.start();await waitFor(()=>h.stats().uploads===1);
 assert.equal(h.runtime.snapshot().status,"booting");assert.equal(h.stats().uiMounts,0);assert.equal(h.stats().uiSubmits,0);assert.equal(h.pending.size,0);
 h.doc.set(true);h.resolveUpload();await waitFor(()=>h.runtime.snapshot().status==="waiting-visible");assert.equal(h.stats().uiMounts,0);
 h.doc.set(false);await waitFor(()=>h.runtime.snapshot().status==="first-frame");assert.equal(h.stats().uiMounts,1);h.tick(0);await ready;
 assert.equal(h.stats().uiSubmits,1);assert.equal(h.stats().uploads,2);assert.equal(h.stats().committedUploads,1);
 h.doc.set(true);assert.equal(h.stats().uiParks,1);h.doc.set(false);h.tick(1000);assert.equal(h.stats().uiMounts,1);assert.equal(h.stats().uiSubmits,2);assert.equal(h.stats().uploads,2);h.runtime.dispose();assert.equal(h.stats().uiDisposes,1);
});
await test("streaming with UI trusted context restore keeps room and UI identity",async()=>{
 const h=harness({streamUpload:true,withUI:true});await h.first();h.tick(17);const revision=h.runtime.snapshot().revision,last=h.stats().draws.at(-1);
 h.lost();assert.equal(h.runtime.snapshot().status,"context-lost");assert.equal(h.stats().uiParks,1);assert.equal(h.stats().uiMounts,1);
 assert.equal(h.runtime.restoreContext({type:"webglcontextrestored",isTrusted:true}),true);
 await waitFor(()=>h.runtime.snapshot().status==="first-frame");h.tick(2000);
 assert.equal(h.runtime.snapshot().status,"ready");assert.equal(h.runtime.snapshot().revision,revision);assert.equal(h.stats().uploads,2);assert.equal(h.stats().committedUploads,2);assert.equal(h.stats().created,2);assert.equal(h.stats().uiMounts,1);assert.deepEqual(h.stats().draws.at(-1),last);h.runtime.dispose();assert.equal(h.stats().uiDisposes,1);
});
await test("actual context loss is distinct: fresh registry after trusted restore, same room frame",async()=>{
 const h=harness();await h.first();h.tick(17);const revision=h.runtime.snapshot().revision,last=h.stats().draws.at(-1);
 h.lost();assert.equal(h.runtime.snapshot().status,"context-lost");assert.equal(h.pending.size,0);assert.equal(h.stats().disposes,1);
 h.doc.set(true);h.doc.set(false);assert.equal(h.stats().loads,1);assert.equal(h.stats().targetParks,0);assert.equal(h.runtime.restoreContext({type:"webglcontextrestored",isTrusted:false}),false);
 h.doc.set(true);assert.equal(h.runtime.restoreContext({type:"webglcontextrestored",isTrusted:true}),true);await turn();assert.equal(h.stats().loads,1);h.doc.set(false);
 await waitFor(()=>h.runtime.snapshot().status==="first-frame");h.tick(2000);
 assert.equal(h.runtime.snapshot().status,"ready");assert.equal(h.runtime.snapshot().revision,revision);assert.equal(h.stats().loads,2);assert.equal(h.stats().uploads,2);assert.equal(h.stats().created,2);assert.deepEqual(h.stats().draws.at(-1),last);h.lost(0);assert.equal(h.runtime.snapshot().status,"ready");h.runtime.dispose();
});
await test("trusted same-owner primary completion, one source owner and no duplicate action",async()=>{
 const h=harness();await h.first();assert.equal(h.runtime.handlePointer(evt("pointerdown",10,{isTrusted:false})),false);
 assert.equal(h.runtime.handlePointer(evt("pointerdown",10,{button:1})),false);
 h.runtime.handlePointer(evt("pointerdown"));h.tick(17);assert.equal(h.runtime.snapshot().hitActions,0);
 h.runtime.handlePointer(evt("pointerup",150));h.runtime.handlePointer(evt("click",150));h.tick(34);assert.equal(h.runtime.snapshot().hitActions,0);
 for(const type of ["pointerdown","pointerup","click","click"])h.runtime.handlePointer(evt(type));h.tick(51);
 assert.equal(h.runtime.snapshot().hitActions,1);assert.deepEqual(h.stats().events.filter(e=>e[0]==="action"),[["action","city","actual-city-test",[10,20]]]);
 for(const type of ["pointerdown","pointermove","pointermove","pointerup","click"])h.runtime.handlePointer(evt(type,type==="pointermove"&&h.runtime.snapshot().queuedInput===1?150:10));h.tick(68);
 assert.equal(h.runtime.snapshot().hitActions,1);h.runtime.dispose();
});
await test("parked idle has no RAF and fresh input wakes exactly one clock owner",async()=>{
 const h=harness({active:false});await h.first();assert.equal(h.pending.size,0);
 for(const type of ["pointerdown","pointerup","click"])h.runtime.handlePointer(evt(type));assert.equal(h.pending.size,1);h.tick(1000);assert.equal(h.runtime.snapshot().hitActions,0);h.tick(1017);assert.equal(h.runtime.snapshot().hitActions,1);assert.equal(h.stats().advances.length,2);assert.equal(h.pending.size,0);h.runtime.dispose();
});
await test("room snapshot missing slot is hard boot hold",async()=>{
 const h=harness({badSnapshot:true});await assert.rejects(h.runtime.start(),/room painter slot/);assert.equal(h.stats().uploads,0);assert.equal(h.pending.size,0);h.runtime.dispose();
});
await test("owner advance error fails closed without partial submission",async()=>{
 const h=harness({failAdvance:true});await h.first();h.tick(17);assert.equal(h.runtime.snapshot().status,"failed");assert.equal(h.stats().draws.length,1);assert.equal(h.pending.size,0);assert.equal(h.stats().errors.length,1);assert.equal(h.stats().disposes,1);h.runtime.dispose();
});
await test("rejected first GPU submission is not ready",async()=>{
 const h=harness({failDraw:true}),{ready}=await h.begin();h.tick(0);await assert.rejects(ready,/submission rejected/);assert.equal(h.runtime.snapshot().submitted,0);assert.equal(h.runtime.snapshot().scheduler.submitted,0);assert.equal(h.runtime.snapshot().status,"failed");h.runtime.dispose();
});
await test("Chrome 159 click false primary commits only matching accepted primary transaction",async()=>{
 const h=harness();await h.first();let t=17;
 const send=(type,x=10,extra={})=>h.runtime.handlePointer(evt(type,x,extra));
 const step=()=>{h.tick(t);t+=17;};
 // Actual hosted Chrome sample: primary mouse down/up true, then click
 // PointerEvent false, same pointerId/type and rounded client coordinates.
 assert.equal(send("pointerdown",10.4,{isPrimary:true,pointerId:1}),true);
 assert.equal(send("pointerup",10.4,{isPrimary:true,pointerId:1}),true);
 assert.equal(send("click",10,{isPrimary:false,pointerId:1}),true);step();
 assert.equal(h.runtime.snapshot().hitActions,1);
 assert.deepEqual(h.stats().events.filter(e=>e[0]==="action"),[["action","city","actual-city-test",[10,20]]]);
 const primaryPair=()=>{assert.equal(send("pointerdown",10,{isPrimary:true,pointerId:1}),true);assert.equal(send("pointerup",10,{isPrimary:true,pointerId:1}),true);};
 primaryPair();assert.equal(send("click",10,{isPrimary:false,pointerId:2}),true);step();assert.equal(h.runtime.snapshot().hitActions,1,"wrong click pointer id");
 primaryPair();assert.equal(send("click",10,{isPrimary:false,pointerId:1,pointerType:"pen"}),true);step();assert.equal(h.runtime.snapshot().hitActions,1,"wrong click pointer type");
 primaryPair();assert.equal(send("click",150,{isPrimary:false,pointerId:1}),true);step();assert.equal(h.runtime.snapshot().hitActions,1,"wrong click owner");
 primaryPair();assert.equal(send("click",10,{isPrimary:false,pointerId:1,isTrusted:false}),false);step();assert.equal(h.runtime.snapshot().hitActions,1,"forged click");
 assert.equal(send("pointerdown",10,{isPrimary:false,pointerId:1}),false);
 assert.equal(send("pointerup",10,{isPrimary:false,pointerId:1}),false);
 // Cancel previously armed candidate before testing standalone false click.
 assert.equal(send("pointercancel",10,{pointerId:1}),true);step();
 assert.equal(send("click",10,{isPrimary:false,pointerId:1}),true);step();assert.equal(h.runtime.snapshot().hitActions,1,"standalone click");
 primaryPair();assert.equal(send("click",10,{isPrimary:false,pointerId:undefined}),false);step();assert.equal(h.runtime.snapshot().hitActions,1,"click with no native identity");
 assert.equal(send("pointerdown",10,{button:1,pointerId:1}),false);assert.equal(send("pointerup",10,{button:1,pointerId:1}),false);assert.equal(send("click",10,{button:1,isPrimary:false,pointerId:1}),false);step();
 assert.equal(h.runtime.snapshot().hitActions,1,"non-primary mouse button");
 assert.equal(send("pointerdown",10,{pointerId:1}),true);assert.equal(send("pointerup",10,{pointerId:1,pointerType:"pen"}),true);assert.equal(send("click",10,{isPrimary:false,pointerId:1}),true);step();
 assert.equal(h.runtime.snapshot().hitActions,1,"pointerup type mismatch");
 h.runtime.dispose();
});
await test("optional original pointer capture precedes queued down movement and retains fractional anchor",async()=>{
 const h=harness({capturePointer:true});await h.first();
 // All four pointer events are processed in one fixed step. A preceding
 // native move is not in ctx.before, but IS the live source pose before down.
 for(const [type,x,extra] of [["pointermove",8.625,{}],["pointerdown",10.4375,{isPrimary:true}],["pointerup",10.4375,{isPrimary:true}],["click",10,{isPrimary:false}]]){
  assert.equal(h.runtime.handlePointer(evt(type,x,extra)),true);
 }
 h.tick(17);assert.equal(h.runtime.snapshot().hitActions,1);
 assert.deepEqual(h.stats().events.filter(e=>e[0]==="action"),[["action","city","actual-city-test",[10.4375,20]]]);
 assert.deepEqual(h.stats().events.filter(e=>e[0]==="pointerBefore"),[["pointerBefore",[8.625,20],0]]);
 for(const [type,x,extra] of [["pointerdown",11.5,{}],["pointerup",11.5,{}],["click",150,{isPrimary:false}]]){
  assert.equal(h.runtime.handlePointer(evt(type,x,extra)),true);
 }
 h.tick(34);assert.equal(h.runtime.snapshot().hitActions,1,"down anchor cannot bypass click owner verification");
 h.runtime.dispose();
});

await test("Chrome direct touch completion survives only its matched post-up implicit leave",async()=>{
 const h=harness({capturePointer:true});await h.first();let tick=17,stamp=2714.9;
 const emit=(type,x=10.4375,more={})=>h.runtime.handlePointer(evt(type,x,{
  pointerId:9,pointerType:"touch",isPrimary:type!=="click",button:type==="pointerleave"?-1:0,buttons:type==="pointerdown"?1:0,relatedTarget:null,timeStamp:stamp,...more
 }));
 const step=()=>{h.tick(tick);tick+=17;stamp+=20;};
 // Actual integrated browser EventTiming: pointerdown2714.9, pointerup2715,
 // lostpointercapture/out/leave/touchend then click2715, same interaction ID.
 // Identity fields below are the precise accepted direct-contact contract,
 // not fabricated raw values from EventTiming (targeted DOM trace still due).
 assert(emit("pointerdown"));stamp=2715;assert(emit("pointerup"));assert(emit("pointerleave"));assert(emit("click",10));step();
 assert.equal(h.runtime.snapshot().hitActions,1);
 assert.deepEqual(h.stats().events.filter(e=>e[0]==="action"),[["action","city","actual-city-test",[10.4375,20]]]);
 assert(h.stats().events.some(e=>e[0]==="pointer"&&e[1]==="pointerleave"&&e[2]===null),"original pointer fallback still receives leave");
 assert(emit("click",10));step();assert.equal(h.runtime.snapshot().hitActions,1,"once consumed");
 const pair=()=>{assert(emit("pointerdown"));assert(emit("pointerup"));};
 pair();step();assert(emit("pointerleave"));step();assert(emit("click",10));step();assert.equal(h.runtime.snapshot().hitActions,2,"same transaction across fixed frames");
 const reject=(name,fn)=>{fn();step();assert.equal(h.runtime.snapshot().hitActions,2,name);assert(emit("pointercancel"));step();};
 reject("pre-up leave",()=>{assert(emit("pointerdown"));assert(emit("pointerleave"));assert(emit("pointerup"));assert(emit("click"));});
 reject("cancel after accepted implicit leave",()=>{pair();assert(emit("pointerleave"));assert(emit("pointercancel"));assert(emit("click"));});
 reject("another pointer leave",()=>{pair();assert(emit("pointerleave",10,{pointerId:10}));assert(emit("click"));});
 reject("another pointer type leave",()=>{pair();assert(emit("pointerleave",10,{pointerType:"pen"}));assert(emit("click"));});
 reject("ongoing buttons at leave",()=>{pair();assert(emit("pointerleave",10,{buttons:1}));assert(emit("click"));});
 reject("nonprimary button on leave",()=>{pair();assert(emit("pointerleave",10,{button:2}));assert(emit("click"));});
 reject("leave to another DOM target",()=>{pair();assert(emit("pointerleave",10,{relatedTarget:{}}));assert(emit("click"));});
 reject("duplicate implicit leave",()=>{pair();assert(emit("pointerleave"));assert(emit("pointerleave"));assert(emit("click"));});
 reject("move after implicit leave",()=>{pair();assert(emit("pointerleave"));assert(emit("pointermove"));assert(emit("click"));});
 reject("click different pointer identity",()=>{pair();assert(emit("pointerleave"));assert(emit("click",10,{pointerId:10}));});
 reject("click different owner",()=>{pair();assert(emit("pointerleave"));assert(emit("click",150));});
 reject("synthetic click",()=>{pair();assert(emit("pointerleave"));assert.equal(emit("click",10,{isTrusted:false}),false);});
 reject("late trusted event timestamp",()=>{pair();assert(emit("pointerleave"));stamp+=501;assert(emit("click"));});
 pair();assert(emit("pointerleave"));step();
 tick+=501;h.tick(tick);tick+=17;assert(emit("click"));step();assert.equal(h.runtime.snapshot().hitActions,2,"late event receipt even when event timestamp unchanged");
 // Mouse post-up leave is still a cancel. Pen follows the recognized
 // direct-contact no-buttons/null-related-target completion contract.
 for(const type of ["pointerdown","pointerup","pointerleave","click"])assert(emit(type,10,{pointerType:"mouse"}));
 step();assert.equal(h.runtime.snapshot().hitActions,2,"mouse leave unchanged");
 for(const type of ["pointerdown","pointerup","pointerleave","click"])assert(emit(type,10,{pointerType:"pen"}));
 step();assert.equal(h.runtime.snapshot().hitActions,3,"recognized nonmouse direct contact");
 h.runtime.dispose();
});
await test("optional view authority blocks pending input and atomically presents newest prepared state",async()=>{
 const h=harness({viewFixture:true});await h.first();assert.equal(h.runtime.snapshot().viewAuthority.committed.unit,1);
 h.deferPrepare(true);assert(h.runtime.handlePointer(evt("pointerdown")));h.setView(2);assert(h.runtime.invalidateView());await waitFor(()=>h.stats().preparations.length===1);
 const before=h.runtime.snapshot();assert.equal(before.viewAuthority.committed.unit,1);assert.equal(before.viewAuthority.blocked,true);assert.equal(before.queuedInput,0);assert.equal(h.pending.size,0);assert.equal(h.stats().uiSuspended,true);assert.equal(h.runtime.handlePointer(evt("pointermove")),false);
 h.setView(3);h.runtime.invalidateView();assert.equal(h.stats().preparations[0].signal.aborted,true);h.stats().preparations[0].done();await waitFor(()=>h.stats().preparations.length===2);assert.deepEqual(h.stats().writes,[]);assert.deepEqual(h.stats().layout,[1]);h.stats().preparations[1].done();
 await waitFor(()=>h.runtime.snapshot().viewAuthority.committed.unit===3);const after=h.runtime.snapshot();assert.equal(after.viewAuthority.blocked,false);assert.deepEqual(h.stats().writes,["a","b"]);assert.deepEqual(h.stats().layout,[1,3]);assert.deepEqual(h.stats().releases,["2","3"]);assert.equal(after.revision,before.revision+1);assert(h.stats().advances.slice(-2).every(x=>x[2]===3));assert.deepEqual(h.stats().ownership.slice(-3),["draw","guard","resume"]);assert.equal(h.stats().guards.length,2);assert.equal(after.viewAuthority.generation.acceptedWrites,2);
 h.doc.set(true);assert.equal(h.pending.size,0);assert.equal(h.stats().uiSuspended,true);h.doc.set(false);assert.equal(h.stats().uiSuspended,true);await waitFor(()=>!h.stats().uiSuspended);assert.equal(h.runtime.snapshot().revision,after.revision);assert.equal(h.runtime.snapshot().submitted,after.submitted+1);assert.deepEqual(h.stats().ownership.slice(-3),["draw","guard","resume"]);assert.equal(h.stats().guards.length,3);assert.deepEqual(h.stats().writes,["a","b"]);assert.equal(h.stats().loads,1);h.runtime.dispose();
});
await test("optional failed source write never mutates authoritative layout or resumes",async()=>{
 const h=harness({viewFixture:true});await h.first();assert(h.typeDraft("mailbox draft"));h.failUpload(2);h.setView(2);assert(h.runtime.invalidateView());await waitFor(()=>h.runtime.snapshot().status==="renderer-held");assert.equal(h.runtime.snapshot().viewAuthority.committed.unit,1);assert.deepEqual(h.stats().layout,[1]);assert.deepEqual(h.stats().writes,["a","b"]);assert.equal(h.stats().ownership.filter(x=>x==="resume").length,1);assert.equal(h.runtime.handlePointer(evt("pointermove")),false);assert.equal(h.stats().uiDisposes,0);assert.equal(h.stats().uiMounts,1);assert.equal(h.stats().uiDraft,"mailbox draft");assert.equal(h.typeDraft("lost?"),false);assert.equal(h.stats().uiWriteActions,1);h.doc.set(true);h.doc.set(false);await turn();assert.equal(h.stats().loads,1);assert.equal(h.runtime.snapshot().status,"renderer-held");h.runtime.dispose();assert.equal(h.stats().uiDisposes,1);
});
await test("optional full draw guard failure blocks input rather than accepting new layout",async()=>{
 const h=harness({viewFixture:true});await h.first();assert(h.typeDraft("mailbox draft"));h.failGuard(true);h.setView(2);h.runtime.invalidateView();await waitFor(()=>h.runtime.snapshot().status==="renderer-held");assert.equal(h.runtime.snapshot().viewAuthority.committed.unit,1);assert.deepEqual(h.stats().layout,[1,2]);assert.equal(h.stats().ownership.filter(x=>x==="resume").length,1);assert.equal(h.runtime.handlePointer(evt("pointermove")),false);assert.equal(h.stats().uiDisposes,0);assert.equal(h.stats().uiMounts,1);assert.equal(h.stats().uiDraft,"mailbox draft");assert.equal(h.typeDraft("lost?"),false);assert.equal(h.stats().uiWriteActions,1);h.doc.set(true);h.doc.set(false);await turn();assert.equal(h.stats().loads,1);assert.equal(h.runtime.snapshot().status,"renderer-held");h.runtime.dispose();assert.equal(h.stats().uiDisposes,1);
});
await test("optional context recovery waits for canceled preparation to drain",async()=>{
 const h=harness({viewFixture:true});await h.first();h.deferPrepare(true);h.setView(2);h.runtime.invalidateView();await waitFor(()=>h.stats().preparations.length===1);h.lost();assert.equal(h.runtime.snapshot().status,"context-lost");assert.equal(h.stats().preparations[0].signal.aborted,true);assert(h.runtime.restoreContext({type:"webglcontextrestored",isTrusted:true}));await turn();assert.equal(h.stats().loads,1);h.stats().preparations[0].done();await waitFor(()=>h.runtime.snapshot().status==="first-frame");assert.equal(h.stats().loads,2);assert.deepEqual(h.stats().writes,[]);assert.equal(h.runtime.snapshot().viewAuthority.committed.unit,1);h.tick(17);assert.equal(h.runtime.snapshot().viewAuthority.committed.unit,2);assert.equal(h.stats().uiSuspended,false);h.runtime.dispose();
});
await test("optional first-frame hidden return keeps DOM suspended until guarded presentation",async()=>{
 const h=harness({viewFixture:true});const {ready}=await h.begin();assert.equal(h.stats().uiSuspended,true);assert.equal(h.runtime.snapshot().viewAuthority.committed,null);h.doc.set(true);assert.equal(h.pending.size,0);h.doc.set(false);assert.equal(h.stats().uiSuspended,true);assert.equal(h.pending.size,0);await ready;assert.deepEqual(h.stats().ownership.slice(-3),["draw","guard","resume"]);assert.equal(h.stats().uiSuspended,false);assert.equal(h.runtime.snapshot().viewAuthority.committed.unit,1);assert.equal(h.stats().loads,1);h.runtime.dispose();
});
await test("optional canceled resize back to committed view drains old decode before zero-write full guard",async()=>{
 const h=harness({viewFixture:true});await h.first();assert(h.typeDraft("preserved draft"));const before=h.runtime.snapshot();
 h.deferPrepare(true);assert(h.runtime.handlePointer(evt("pointerdown")));h.setView(2);h.runtime.invalidateView();await waitFor(()=>h.stats().preparations.length===1);
 h.setView(1);assert(h.runtime.invalidateView());assert.equal(h.stats().preparations[0].signal.aborted,true);
 await turn();assert.equal(h.stats().uiSuspended,true);assert.equal(h.runtime.snapshot().queuedInput,0);assert.equal(h.runtime.snapshot().submitted,before.submitted);assert.equal(h.typeDraft("bad"),false);assert.equal(h.runtime.handlePointer(evt("click")),false);
 h.stats().preparations[0].done();await waitFor(()=>!h.stats().uiSuspended);const after=h.runtime.snapshot();
 assert.equal(after.viewAuthority.committed.unit,1);assert.equal(after.revision,before.revision);assert.equal(after.submitted,before.submitted+1);assert.deepEqual(h.stats().writes,[]);assert.deepEqual(h.stats().layout,[1]);assert.deepEqual(h.stats().releases,["2"]);assert.deepEqual(h.stats().ownership.slice(-3),["draw","guard","resume"]);assert.equal(h.stats().uiDraft,"preserved draft");
 assert.equal(h.stats().preparations.length,1);assert.equal(h.stats().guards.length,2);const pending=h.runtime.snapshot().scheduler.dirty;h.runtime.invalidateView();assert.equal(h.stats().guards.length,2);assert.equal(h.runtime.snapshot().scheduler.dirty,pending);h.runtime.dispose();
});
await test("optional renderer-only failed new draw retains mounted owners and trusted recovery reuses captured state",async()=>{
 const h=harness({viewFixture:true});await h.first();assert(h.typeDraft("unsaved note"));h.failGuard(true);h.setView(2);h.runtime.invalidateView();
 await waitFor(()=>h.runtime.snapshot().status==="renderer-held");const held=h.runtime.snapshot();assert.equal(held.viewAuthority.committed.unit,1);assert.equal(held.viewAuthority.uiSuspended,true);assert.equal(h.stats().uiDisposes,0);assert.equal(h.stats().created,2);assert.equal(h.stats().uiDraft,"unsaved note");assert.equal(h.runtime.restoreContext({type:"webglcontextrestored",isTrusted:false}),false);
 h.failGuard(false);assert(h.runtime.restoreContext({type:"webglcontextrestored",isTrusted:true}));await waitFor(()=>h.runtime.snapshot().status==="first-frame");assert.equal(h.stats().uiSuspended,true);assert.equal(h.stats().created,2);assert.equal(h.stats().uiMounts,1);h.tick(17);assert.equal(h.runtime.snapshot().viewAuthority.committed.unit,2);assert.equal(h.runtime.snapshot().revision,held.revision);assert.deepEqual(h.stats().ownership.slice(-3),["draw","guard","resume"]);assert.equal(h.stats().uiDraft,"unsaved note");h.runtime.dispose();assert.equal(h.stats().uiDisposes,1);
});
await test("optional same-view return guard failure holds mounted draft with zero source writes",async()=>{
 const h=harness({viewFixture:true});await h.first();assert(h.typeDraft("retained note"));const before=h.runtime.snapshot();
 h.doc.set(true);h.failGuard(true);h.doc.set(false);await waitFor(()=>h.runtime.snapshot().status==="renderer-held");const held=h.runtime.snapshot();
 assert.equal(held.viewAuthority.committed.unit,1);assert.equal(held.revision,before.revision);assert.equal(held.submitted,before.submitted);assert.deepEqual(h.stats().writes,[]);assert.deepEqual(h.stats().layout,[1]);assert.equal(h.stats().uiDraft,"retained note");assert.equal(h.stats().uiDisposes,0);assert.equal(h.stats().uiSuspended,true);assert.deepEqual(h.stats().ownership.slice(-2),["draw","guard"]);h.runtime.dispose();
});
console.log(JSON.stringify({passes,sourceOnly:true,fullWorldRuntime:false,nativePhysicalBrowser:false,performanceMeasured:false}));
