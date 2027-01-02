import assert from "node:assert/strict";
import {createDailyDiveViewSuspension} from "../src/ui/daily-dive-view-suspension.js";
const make=(enabled=true)=>createDailyDiveViewSuspension({host:new EventTarget(),shadow:new EventTarget(),menu:new EventTarget(),trigger:new EventTarget(),tail:new EventTarget(),queueFrame:()=>1,cancelFrame:()=>{},ports:{},priorityHoverTask:enabled});
const previous=globalThis.scheduler;
let jobs=[],signals=[],count=0,errors=[];
globalThis.scheduler={postTask(fn,opts){signals.push(opts);return new Promise((resolve,reject)=>{
 opts.signal.addEventListener("abort",()=>reject(new Error("aborted")),{once:true});
 jobs.push(()=>{fn();resolve();});
 });}};
let owner=make();assert(typeof owner.priorityTimer==="function");
const first=owner.priorityTimer(()=>count++,125);assert.equal(signals[0].priority,"user-blocking");assert.equal(signals[0].delay,125);
owner.cancel(first);assert(signals[0].signal.aborted);jobs.shift()();await Promise.resolve();assert.equal(count,0);assert.equal(owner.snapshot().pending,0);
owner.priorityTimer(()=>count++,125);jobs.shift()();await Promise.resolve();assert.equal(count,1);
owner.priorityTimer(()=>count++,125);owner.dispose();assert(signals[2].signal.aborted);jobs.shift()();await Promise.resolve();assert.equal(count,1);
owner=make(false);assert.equal(owner.priorityTimer,undefined);owner.dispose();
globalThis.scheduler=undefined;owner=make();assert.equal(owner.priorityTimer,undefined);owner.dispose();
globalThis.scheduler={postTask(){throw Error("synchronous unsupported");}};owner=make();await new Promise(resolve=>owner.priorityTimer(()=>{count++;resolve();},1));assert.equal(count,2);owner.dispose();
globalThis.scheduler=previous;console.log("priority task ownership, actual cancellation and unsupported synchronous timer fallback");
