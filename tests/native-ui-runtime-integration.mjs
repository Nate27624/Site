// Source-only assembly/lifecycle unit tests. Uses the actual frozen map and
// native painter/scheduler modules; mocked room emissions/hits/backend are
// intentionally scoped fixtures, not a claim of full native runtime or FPS.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createNativeScenePlan} from "../labs/world/native-scene-order.js";
import {createNativeWorldRuntime,validateNativeWorldAssembly} from "../labs/world/native-world-runtime.js";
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
function harness({hidden=false,active=true,failAdvance=false,failDraw=false,delayBoot=false,badScope=false,badSnapshot=false,uiFactory=null}={}){
 class Doc extends EventTarget{hidden=hidden;set(h){this.hidden=h;this.dispatchEvent(new Event("visibilitychange"));}}
 const doc=new Doc(),pending=new Map(),callbacks=[],events=[],advances=[],snapshots=[],draws=[],errors=[],lostHandlers=[];let serial=0,time=0,loads=0,uploads=0,disposes=0,targetParks=0,created=0,armed=true,resolveBoot;
 const stats=()=>({loads,uploads,disposes,targetParks,created,events,advances,snapshots,draws,errors});
 function makeRoom(id,{slotKeys}){
  created++;let state=0;
  return {
   initialize(ctx){assert.equal(ctx.clock.revision,0);if(uiFactory)assert.equal(ctx.ui.state.owner,null);},
   advance(ctx){if(failAdvance&&id==="atlas")throw Error("test owner failure");state++;advances.push([id,ctx.clock.revision]);},
   snapshot(ctx){snapshots.push([id,ctx.clock.revision]);const slots=Object.fromEntries((slotKeys[id]??[]).map(k=>[k,{commands:[{id:k,state,rev:ctx.clock.revision}]}]));if(badSnapshot&&id==="atlas")delete slots[Object.keys(slots)[0]];return {slots,state};},
   wantsFrame(){return active;},
   pointer(e,p){events.push(["pointer",e.type,p?.point??null]);},
   hit(route,p){if(p.point[0]<0)return null;if(route==="city")return p.point[0]<100?"actual-city-test":null;return "actual-blossom-test";},
   activate(route,target,p,ctx){assert.ok(Object.isFrozen(ctx.before)&&Object.isFrozen(ctx.before.rooms));events.push(["action",route,target,p.point]);return true;}
  };
 }
 function registryFactory(){
  let currentBackend=null,closed=false;
  return {
   async load(req){loads++;assert.equal(req.fixture.id,"runtime-unit");assert.deepEqual(req.fixture.inputKeys,scopeKeys);
    if(delayBoot&&loads===1)await new Promise(r=>{resolveBoot=r;});
    if(closed)throw Error("test registry closed");
    const handle={plan:{fullWorld:false},json:key=>{assert.equal(key,"worldMap");return map;},textureSizes:{"sky":[1344,756],"base-consolidated-0":[1997,1240]},
     upload(factory){uploads++;currentBackend=factory({images:{},sizes:handle.textureSizes,hidden:()=>doc.hidden});return currentBackend;}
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
  doc,registryFactory,...(uiFactory?{uiFactory}:{}),backendFactory({onLost,hidden}){lostHandlers.push(onLost);return {draw(cmds){assert.equal(hidden(),false);if(failDraw)return false;draws.push(cmds.map(c=>({...c})));return true;},parkTargets(){assert.equal(hidden(),true);targetParks++;},dispose(){}};},
  request(fn){const id=++serial;pending.set(id,fn);callbacks.push(fn);return id;},cancel:id=>pending.delete(id),
  now:()=>time,wallNow:()=>1700000000000+time,readView:()=>({skyScale:1,projection:[1,1,0,0],rects:[[0,0,200,150]]}),
  projectPointer:e=>({point:[e.clientX,e.clientY],unit:1}),profile:true,debugTrace:true,onError:e=>errors.push(String(e))
 };
 const runtime=createNativeWorldRuntime(config);
 const tick=(ts)=>{assert.equal(pending.size,1);time=ts;const [id,fn]=pending.entries().next().value;pending.delete(id);fn(ts);};
 async function begin(){const ready=runtime.start();await waitFor(()=>runtime.snapshot().status==="first-frame"||runtime.snapshot().status==="failed");return {ready};}
 async function first(){const {ready}=await begin();tick(time);await ready;return runtime.snapshot();}
 return {runtime,config,doc,pending,callbacks,stats,tick,begin,first,resolveBoot:()=>resolveBoot?.(),lost:i=>lostHandlers[i??lostHandlers.length-1](),setActive:v=>{active=v;}};
}

function uiHarness(){
 let args,owner=null,needs=false,disposed=false;const log=[];
 return {log,get args(){return args;},open(kind){owner=kind;args.stateChanged();},close(){owner=null;args.stateChanged();},queue(){needs=true;args.wake();},
  factory(a){args=a;log.push("mount");return {
   blocked:()=>!!owner,state:()=>({owner,mailbox:{open:owner==="mailbox"}}),hitMailbox:()=>false,activateMailbox:()=>false,needsFrame:()=>needs,
   flush(ms){if(needs){log.push(["service",ms]);needs=false;}},notePointer(e){log.push(["pointer",e.type]);},resize(){},
   afterSubmit(f,{currentPointer}){log.push(["submit",f.revision,currentPointer,owner]);},
   park(){log.push("park");},dispose(){assert(!disposed);disposed=true;log.push("dispose");}
  };}
 };
}
await test("native UI mounts once before initial closed room capture and only witnesses actual successful draw",async()=>{
 const u=uiHarness(),h=harness({active:false,uiFactory:u.factory});await h.first();assert.deepEqual(u.log,["mount",["submit",0,true,null]]);
 assert.equal(h.pending.size,0);u.queue();assert.equal(h.pending.size,1);h.tick(1000);assert.equal(h.pending.size,0);
 assert.deepEqual(u.log.at(-1),["service",1000]);assert.equal(h.runtime.snapshot().submitted,1);assert.equal(h.stats().advances.length,0);
 h.doc.set(true);assert.equal(u.log.at(-1),"park");u.queue();assert.equal(h.pending.size,0);
 h.doc.set(false);h.tick(2000);assert(u.log.some(x=>Array.isArray(x)&&x[0]==="service"&&x[1]===2000));assert.equal(u.log.filter(x=>x==="mount").length,1);
 h.runtime.dispose();assert.equal(u.log.at(-1),"dispose");
});
await test("opening original modal clears any armed or queued world action and waits for fresh room snapshot",async()=>{
 const u=uiHarness(),h=harness({active:false,uiFactory:u.factory});await h.first();
 h.runtime.handlePointer(evt("pointerdown"));assert.equal(h.runtime.snapshot().queuedInput,1);h.tick(1000);h.tick(1017);
 // Candidate is armed from real source down, but dialog opening immediately
 // invalidates it and rejects subsequent world up/click and queued gestures.
 u.open("dailyDive");assert.equal(h.runtime.handlePointer(evt("pointerup")),false);assert.equal(h.runtime.handlePointer(evt("click")),false);
 h.runtime.invalidateView();h.tick(2000);assert.equal(h.runtime.snapshot().hitActions,0);
 h.tick(2017);assert.equal(u.log.at(-1)[3],"dailyDive");u.close();h.tick(2034);
 h.runtime.handlePointer(evt("pointerup"));h.runtime.handlePointer(evt("click"));h.tick(2051);if(h.pending.size)h.tick(2068);
 assert.equal(h.runtime.snapshot().hitActions,0);
 for(const type of ["pointerdown","pointerup","click"])h.runtime.handlePointer(evt(type));h.tick(3000);if(h.pending.size)h.tick(3017);
 assert.equal(h.runtime.snapshot().hitActions,1);h.runtime.dispose();
});
await test("failed backend first draw never asserts pointer presented; tears down mounted UI",async()=>{
 const u=uiHarness(),h=harness({active:false,failDraw:true,uiFactory:u.factory}),{ready}=await h.begin();h.tick(0);
 await assert.rejects(ready,/submission rejected/);assert.deepEqual(u.log,["mount","dispose"]);h.runtime.dispose();
});
await test("context loss parks native cursor and preserves one modal island across trusted reupload",async()=>{
 const u=uiHarness(),h=harness({active:false,uiFactory:u.factory});await h.first();h.lost();assert.equal(u.log.at(-1),"park");
 u.queue();assert.equal(h.pending.size,0);assert(h.runtime.restoreContext({type:"webglcontextrestored",isTrusted:true}));
 await waitFor(()=>h.runtime.snapshot().status==="first-frame");h.tick(1000);
 assert.equal(u.log.filter(x=>x==="mount").length,1);assert.equal(u.log.filter(x=>Array.isArray(x)&&x[0]==="submit").length,2);
 h.runtime.dispose();
});
console.log(JSON.stringify({passes,sourceOnly:true,performanceMeasured:false}));
