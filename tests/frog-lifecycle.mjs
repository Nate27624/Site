// Actual tab visibility and trusted input. Private SwiftShader correctness build only.
import {spawn} from 'node:child_process';
import {mkdtempSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';
const url=new URL(process.argv[2]);
assert.equal(url.hostname,'127.0.0.1');
const profile=mkdtempSync(join(tmpdir(),'frog-tabs-'));
const browser=spawn('/usr/bin/chromium',['--no-first-run','--no-default-browser-check','--enable-unsafe-swiftshader','--use-angle=swiftshader','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=880,700',...(process.env.LAB_NO_SANDBOX?['--no-sandbox']:[]),'about:blank']);
let ws;
try{
 let port,path;
 for(let i=0;i<300;i++){
  try{[port,path]=readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n');break}catch{await sleep(50)}
 }
 ws=new WebSocket('ws://127.0.0.1:'+port+path);
 await new Promise(r=>ws.onopen=r);
 const pending=new Map();let id=0;
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){pending.get(m.id)(m);pending.delete(m.id)}};
 const send=(method,params={},sessionId)=>new Promise((resolve,reject)=>{
  pending.set(++id,m=>m.error?reject(Error(m.error.message)):resolve(m.result));
  ws.send(JSON.stringify({id,method,params,sessionId}));
 });
 const blank=(await send('Target.getTargets')).targetInfos.find(x=>x.type==='page').targetId;
 const {targetId}=await send('Target.createTarget',{url:url.href});
 const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
 const read=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true},sessionId)).result.value;
 const until=async expr=>{for(let i=0;i<500;i++){if(await read(expr))return;await sleep(100)}throw Error('Timeout '+expr)};
 const state=async()=>await read('({hidden:document.hidden,frames:frogStats()[1].frames,uploads:frogStats()[1].uploads,phase:frogFrame.state.animals.frog,actions:frogStats()[0].hitActions,error:window.__NATIVE_ERROR})');
 await until('window.__NATIVE_READY||window.__NATIVE_ERROR');
 assert.equal(await read('window.__NATIVE_ERROR'),undefined);
 const {left,top,unit}=await read('frogStats()[0].viewAuthority.committed');
 const click=async()=>{for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,x:left+433*unit,y:top+593*unit,button:'left',clickCount:1},sessionId)};
 await click();await until('frogFrame.state.animals.frog.active');
 await send('Target.activateTarget',{targetId:blank});
 await until('document.hidden');
 const a=await state();await sleep(1600);const b=await state();console.log('park',a,b);
 assert(a.phase.active);assert.deepEqual(a,b);
 await send('Target.activateTarget',{targetId});await until('!document.hidden&&frogStats()[1].frames>'+b.frames);
 console.log('resume',await state());
 await until('!frogFrame.state.animals.frog.active');
 const end=await state();console.log('end',end);
 assert.equal(end.phase.state,'water');assert.equal(end.uploads,57);
 await click();await until('frogStats()[0].hitActions>1');
 const repeat=await state();console.log('repeat',repeat);assert.deepEqual(end.phase,repeat.phase);
}finally{ws?.close();browser.kill()}
