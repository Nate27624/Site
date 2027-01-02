import test from "node:test";import assert from "node:assert/strict";
import {createNativePriorFrameAdmission} from "../../patch/labs/world/native-prior-frame-admission.js";
import {createNativeFrameScheduler} from "../../patch/labs/world/native-frame-lifecycle.js";
import {createPrivateResponsiveViewAuthority} from "../../patch/labs/world/native-private-responsive-view-adapter.js";
test("single owned fence, TIMEOUT, ready, hidden rejection, bounded and loss",()=>{
 let hidden=false,lost=false,calls=[],response=3;
 const gl={SYNC_GPU_COMMANDS_COMPLETE:1,ALREADY_SIGNALED:2,TIMEOUT_EXPIRED:3,CONDITION_SATISFIED:4,WAIT_FAILED:5,clientWaitSync(...args){calls.push(["poll",...args.slice(1)]);return response;},fenceSync(...args){calls.push(["fence",...args]);return {};},deleteSync(){calls.push(["delete"]);},isContextLost(){return lost;}};
 const a=createNativePriorFrameAdmission(gl,{hidden:()=>hidden,maxPolls:3});
 assert.equal(a.poll("scheduler"),true);a.admitted();assert.equal(a.poll("scheduler"),false);
 hidden=true;assert.throws(()=>a.poll("view-return"));assert.equal(calls.filter(c=>c[0]==="poll").length,1);
 hidden=false;response=4;assert.equal(a.poll("view-return"),true);a.admitted();
 lost=true;a.dispose();assert.equal(a.snapshot().lostDrops,1);assert.equal(a.snapshot().created,2);assert.equal(a.snapshot().deleted,1);assert.deepEqual(calls.filter(c=>c[0]==="poll"),[["poll",0,0],["poll",0,0]]);
 const b=createNativePriorFrameAdmission(gl,{hidden:()=>false,maxPolls:2});lost=false;b.admitted();response=3;assert.equal(b.poll("scheduler"),false);assert.throws(()=>b.poll("scheduler"),/bounded/);b.dispose();
 const c=createNativePriorFrameAdmission(gl,{hidden:()=>false});c.admitted();response=5;assert.throws(()=>c.poll("scheduler"),/unexpected/);c.dispose();
});
test("reduced/static dirty draw survives deferral; hidden cancels; normal step and service remain",()=>{
 let callbacks=new Map(),seq=0,hidden=false,active=false,eligible=false,steps=0,draws=0,service=0;
 const advance=()=>steps++,draw=()=>{draws++;return true},s=createNativeFrameScheduler({hidden:()=>hidden,request:fn=>{callbacks.set(++seq,fn);return seq},cancel:id=>callbacks.delete(id),advance,draw,canAdvance:()=>active,canSubmit:()=>eligible,service:()=>service++});
 const tick=ts=>{assert.equal(callbacks.size,1);let [id,f]=[...callbacks][0];callbacks.delete(id);f(ts);};
 s.dirty();tick(1);assert.equal(s.snapshot().dirty,true);assert.equal(draws,0);assert.equal(s.snapshot().admissionDeferred,1);eligible=true;tick(17);assert.equal(draws,1);assert.equal(callbacks.size,0);
 active=true;eligible=false;s.wake();tick(30);tick(50);assert.equal(steps,1);assert.equal(s.snapshot().dirty,true);assert.equal(draws,1);eligible=true;tick(70);assert.equal(steps,2);assert.equal(draws,2);assert.equal(service,5);
 hidden=true;s.park();assert.equal(callbacks.size,0);
});
test("direct warm view waits before begin; canceled hide never mutates port; next generation legal",async()=>{
 let hidden=false,desired={w:900,h:500,dpr:1},activeKey,pendingKey=null,beginCount=0,commits=0,waits=[],retired=false;
 const a=createPrivateResponsiveViewAuthority({measure:()=>desired,applyBacking:()=>true}),view=a.measureDesiredView();activeKey=a.viewKey(view);
 const p={planFor:m=>({viewKey:m.key}),needsWrites:()=>false,prepare:()=>{throw Error("unexpected")},discard(){},begin(plan){beginCount++;pendingKey=plan.viewKey;return true;},retire(){retired=true;},drain:()=>Promise.resolve(),snapshot:()=>({activeKey,pendingKey,invalid:false,closed:retired,prepared:false})};
 const gen=a.createGeneration({backend:{privateResponsiveAtlas:p},initialView:view,hidden:()=>hidden,isCurrent:()=>true,onStale(){},suspend:()=>true,resume(){},commitLayoutAndPresent(plan){commits++;activeKey=plan.viewKey;pendingKey=null;return true;},failClosed:e=>{throw e},waitAdmission:signal=>new Promise(resolve=>{waits.push({signal,resolve});signal.addEventListener("abort",()=>resolve(false),{once:true});})});
 gen.park();let first=gen.request(view);await new Promise(r=>setImmediate(r));assert.equal(waits.length,1);assert.equal(beginCount,0);
 hidden=true;gen.park();assert.equal(await first,false);assert.equal(beginCount,0);hidden=false;
 const second=gen.request(view);await new Promise(r=>setImmediate(r));assert.equal(beginCount,0);waits.at(-1).resolve(true);assert.equal(await second,true);assert.equal(beginCount,1);assert.equal(commits,1);assert.equal(gen.allowsInput(),true);gen.dispose();
});
