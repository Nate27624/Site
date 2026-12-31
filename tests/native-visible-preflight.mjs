import assert from "node:assert/strict";
import {runVisiblePreflight} from "../labs/world/native-visible-preflight.js";
class Doc extends EventTarget{constructor(hidden){super();this.hidden=hidden;}set(hidden){this.hidden=hidden;this.dispatchEvent(new Event("visibilitychange"));}}
const turn=()=>new Promise(r=>setImmediate(r));
const waitFor=async f=>{for(let i=0;i<25&&!f();i++)await turn();assert.ok(f());};
{
 const doc=new Doc(true),calls=[];const p=runVisiblePreflight(doc,async({gate})=>{gate();calls.push("preflight","map","manifest");return 42;});
 await turn();assert.deepEqual(calls,[]);doc.set(false);assert.equal(await p,42);assert.deepEqual(calls,["preflight","map","manifest"]);
}
{
 const doc=new Doc(false),calls=[];let finish,attempt=0;
 const p=runVisiblePreflight(doc,async({gate,signal})=>{
  gate();const i=++attempt;calls.push(["preflight",i]);calls.push(["map",i]);
  if(i===1)await new Promise(resolve=>finish=resolve);gate();assert.equal(signal.aborted,false);calls.push(["manifest",i]);return i;
 });
 await waitFor(()=>!!finish);doc.set(true);finish();await turn();assert.deepEqual(calls,[["preflight",1],["map",1]]);
 doc.set(false);assert.equal(await p,2);assert.deepEqual(calls,[["preflight",1],["map",1],["preflight",2],["map",2],["manifest",2]]);
}
{
 const doc=new Doc(false),calls=[];let firstSignal,finish;
 const p=runVisiblePreflight(doc,async({signal,gate})=>{gate();calls.push(signal);if(calls.length===1){firstSignal=signal;await new Promise(resolve=>finish=resolve);}gate();return calls.length;});
 await waitFor(()=>!!finish);doc.set(true);doc.set(false);assert.equal(firstSignal.aborted,true);finish();assert.equal(await p,2);
}
{
 const doc=new Doc(true),stop=new AbortController();let calls=0;const p=runVisiblePreflight(doc,async()=>++calls,{signal:stop.signal});
 stop.abort();await assert.rejects(p,/disposed/);doc.set(false);assert.equal(calls,0);
}
{
 const doc=new Doc(false),stop=new AbortController();let attempt;
 const p=runVisiblePreflight(doc,async({signal})=>{attempt=signal;await new Promise((resolve,reject)=>signal.addEventListener("abort",()=>reject(Error("aborted")),{once:true}));},{signal:stop.signal});
 await waitFor(()=>!!attempt);stop.abort();await assert.rejects(p,/disposed/);assert.equal(attempt.aborted,true);
}
{
 const doc=new Doc(false);await assert.rejects(runVisiblePreflight(doc,async()=>{throw Error("strict hardware HOLD");}),/strict hardware HOLD/);
}
console.log("Six visible preflight source lifecycle cases passed");
