// Source-only adapter seam. Actual original DOM fixture was separately qualified.
import assert from "node:assert/strict";
import {createNativeUiRuntimePort} from "../labs/world/native-ui-runtime-port.js";
let c={clock:{t:1,reduced:false},view:{left:10,top:20,unit:2,w:200,h:150,width:400,height:300}},args,blocked=false,ready=false,resizeCount=0,disposed=false,wakes=0,changes=0;
const log=[],heading={step(){},steer(){},rest(){},angle:0,turning:false},doc={hidden:false};
const port={heading,release(k,ctx){log.push(["release",k,ctx.clock.t]);},close(k,ctx){log.push(["close",k,ctx.clock.t]);},resume(p,ctx){log.push(["resume",p,ctx.clock.t]);},avatarPresented:f=>f.avatar===true};
const adapter=createNativeUiRuntimePort({map:{},assets:{bytes:k=>k},pointer:{uiPort:port},context:()=>c,wake(){wakes++;},stateChanged(){changes++;},handlePointer:e=>log.push(["trusted-runtime-route",e]),resolveAsset:n=>"local/"+n,doc,
 mount(a){args=a;return {blocked:()=>blocked,snapshot:()=>({owner:blocked?"dailyDive":null}),hitMailbox:(p,u)=>u===2,action:(p,u,t)=>{log.push(["mail",p,u,t]);return true;},needsFrame:()=>true,flush:ms=>log.push(["flush",ms]),setAvatarPresented:v=>{ready=v;},resize(){resizeCount++;ready=false;},dispose(){disposed=true;}};}
});
assert.equal(args.heading,heading);assert.deepEqual(args.masks,{mailbox:"mailboxHit","mail-door":"mail-doorHit","mail-post":"mail-postHit","mail-garden":"mail-gardenHit"});assert.deepEqual(args.geometry(),{left:10,top:20,unit:2});
assert.equal(args.resolveAsset("game-icons/worldle.png"),"local/game-icons/worldle.png");assert.equal(args.clock(),1);assert.equal(args.reduce.matches,false);
adapter.afterSubmit({avatar:true});assert.equal(ready,false);
let e={type:"pointermove",pointerType:"mouse",clientX:50,clientY:60};args.move(e);assert.deepEqual(log.at(-1),["trusted-runtime-route",e]);adapter.notePointer(e);
assert.deepEqual(args.location(),{x:50,y:60});adapter.afterSubmit({avatar:false});assert(!ready);adapter.afterSubmit({avatar:true},{currentPointer:false});assert(!ready);adapter.afterSubmit({avatar:true});assert(ready);
blocked=true;args.releaseWorldInput("dailyDive");assert.deepEqual(log.at(-1),["release","dailyDive",1]);assert.equal(changes,1);adapter.afterSubmit({avatar:true});assert(!ready);
args.resume(30,40);assert.deepEqual(log.at(-1),["resume",[10,10],1]);blocked=false;args.report({type:"closed",kind:"dailyDive"});assert.deepEqual(log.at(-1),["close","dailyDive",1]);assert.equal(changes,3);
adapter.afterSubmit({avatar:true});assert(ready);adapter.park();assert(!ready);adapter.resize({...c.view});assert.equal(resizeCount,0);
c={...c,view:{...c.view,left:20,unit:1}};adapter.resize(c.view);assert.equal(resizeCount,1);assert.deepEqual(args.geometry(),{left:20,top:20,unit:1});
adapter.afterSubmit({avatar:true});assert(ready);doc.hidden=true;adapter.afterSubmit({avatar:true});assert(!ready);adapter.flush(100);assert.notDeepEqual(log.at(-1),["flush",100]);doc.hidden=false;adapter.flush(101);assert.deepEqual(log.at(-1),["flush",101]);args.wake();assert.equal(wakes,1);
assert(adapter.hitMailbox([0,0],2));assert(adapter.activateMailbox([0,0],2,123));assert.deepEqual(log.at(-1),["mail",[0,0],2,123]);args.releaseWorldInput("mailbox");assert.equal(args.location(),null);adapter.afterSubmit({avatar:true});assert(!ready);
adapter.notePointer({...e,type:"pointerleave"});assert(!ready);adapter.dispose();assert(disposed);assert(!adapter.needsFrame());assert(!adapter.activateMailbox([0,0],2,0));
console.log("PASS native UI actual shared heading port, CSS→world resume, trusted route forwarding, presentation witness, hidden/resize and disposal (source seam only)");
