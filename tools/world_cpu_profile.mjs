// V8 main-thread CPU sample profile; not a presented-FPS measurement.
import {spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';
const url=new URL(process.argv[2]);
assert.equal(url.hostname,'127.0.0.1');
const out=process.argv[3]??'world-cpu-profile.json';
const profile=mkdtempSync(join(tmpdir(),'realm-tabs-'));
const executable=process.env.REALM_CHROME_PATH??(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':process.platform==='win32'?join(process.env.PROGRAMFILES,'Google/Chrome/Application/chrome.exe'):'/usr/bin/chromium');
const args=['--no-first-run','--no-default-browser-check','--disable-search-engine-choice-screen','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=1536,900','about:blank'];
if(process.env.LAB_HEADLESS==='1')args.unshift('--headless=new');
if(process.env.LAB_NO_SANDBOX==='1')args.unshift('--no-sandbox');
const browser=spawn(executable,args,{stdio:['ignore','ignore','inherit']});
let browserError;
browser.on('error',e=>browserError=e);
const report={host:process.platform,physicalDeviceVerified:false,headless:process.env.LAB_HEADLESS==='1',passes:false};
let ws;
try{
 let port,path;
 for(let i=0;i<300;i++){
    if(browserError)throw browserError;
    if(browser.exitCode!==null)throw Error('Chrome exited');
    try{[port,path]=readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n');break}catch{await sleep(100)}
 }
 assert(port&&path,'Chrome did not expose CDP');
 ws=new WebSocket('ws://127.0.0.1:'+port+path);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 let next=0;const waiting=new Map();let traceComplete;
 const traceEnabled=process.env.REALM_PRESENTATION_TRACE==="1";
 ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.method==="Tracing.tracingComplete"&&traceComplete)traceComplete(m.params.stream);const cb=waiting.get(m.id);if(cb){waiting.delete(m.id);cb(m)}};
 function send(method,params={},sessionId){
    const id=++next;
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{waiting.delete(id);reject(Error(method+' timeout'))},30000);
      waiting.set(id,m=>{clearTimeout(timer);m.error?reject(Error(JSON.stringify(m.error))):resolve(m.result)});
      ws.send(JSON.stringify({id,method,params,sessionId}));
    });
 }
 const evalPage=async(t,expression)=>(await send('Runtime.evaluate',{expression,returnByValue:true},t.sessionId)).result.value;
 async function state(t,heap=false){
   const s=await evalPage(t,`(()=>{const c=document.querySelector('canvas'),w=window.world;return {hidden:document.hidden,boot:c?.dataset.boot??null,ready:!!c?.hasAttribute('data-ready'),canvases:document.querySelectorAll('canvas').length,backing:c?c.width*c.height:0,frames:w?.frames??0,clock:w?.time??0,parked:w?.parked??false,hits:w?.hits??0,lights:w?.lights??0,moves:w?.moves??0,dimensions:[innerWidth,innerHeight,devicePixelRatio]}})()`);
   if(heap)s.heap=await send('Runtime.getHeapUsage',{},t.sessionId);
   return s;
 }
 async function create(background){
   const {targetId}=await send('Target.createTarget',{url:'about:blank',background,newWindow:false});
   const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
   await send('Emulation.setDeviceMetricsOverride',{width:1536,height:791,deviceScaleFactor:2.5,mobile:false},sessionId);
   return {targetId,sessionId};
 }
 async function activate(t){await send('Target.activateTarget',{targetId:t.targetId})}
 async function nav(t){await send('Page.navigate',{url:url.href},t.sessionId)}
 async function waitFor(fn,label){
    for(let i=0;i<400;i++){const r=await fn();if(r)return r;await sleep(150)}
    throw Error('Timed out: '+label);
 }
 const tabs=[await create(false)];
 const first=tabs[0];
 await activate(first);await nav(first);
 await waitFor(async()=>{const s=await state(first);return s.ready&&!s.hidden&&s.frames>3},'first ready');
 async function visibility(index){
    const states=await Promise.all(tabs.map(t=>state(t)));
    return states.every((s,i)=>s.hidden===(i!==index));
 }
 async function phase(t,moving,label){
    const name=moving?'move':'idle';
    const before=await state(t);
    await send('Profiler.enable',{},t.sessionId);
    await send('Profiler.setSamplingInterval',{interval:1000},t.sessionId);
    await send('Profiler.start',{},t.sessionId);
    const start=performance.now();let n=0;
    while(performance.now()-start<5000){
      if(moving){const k=(performance.now()-start)/5000*2*Math.PI;await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:770+480*Math.sin(k),y:400+220*Math.cos(k)},t.sessionId);n++;}
      await sleep(moving?Math.max(0,start+n*1000/60-performance.now()):100);
    }
    const elapsed=performance.now()-start;
    const {profile:cpu}=await send('Profiler.stop',{},t.sessionId);
    await send('Profiler.disable',{},t.sessionId);
    const after=await state(t);
    assert(after.ready&&!after.hidden&&after.canvases===1);
    if(moving)assert(after.moves-before.moves>10);
    const nodes=new Map(cpu.nodes.map(n=>[n.id,n])),parents=new Map();
    for(const n of cpu.nodes)for(const c of n.children??[])parents.set(c,n.id);
    const key=n=>`${n.callFrame.functionName||'(anonymous)'} @ ${n.callFrame.url||'(native)'}:${n.callFrame.lineNumber+1}`;
    const aggregate = new Map();
    function add(nid,ms,exclusive){
      const k=key(nodes.get(nid));const v=aggregate.get(k)??{name:k,selfMs:0,inclusiveMs:0};
      v.inclusiveMs+=ms;if(exclusive)v.selfMs+=ms;aggregate.set(k,v);
    }
    let totalMs=0;
    for(let i=0;i<cpu.samples.length;i++){
      const ms=cpu.timeDeltas[i]/1000;totalMs+=ms;
      let id=cpu.samples[i];const seen=new Set();let exclusive=true;
      while(id!=null&&!seen.has(id)){seen.add(id);add(id,ms,exclusive);id=parents.get(id);exclusive=false;}
    }
    const all=[...aggregate.values()];
    const topSelf=all.toSorted((a,b)=>b.selfMs-a.selfMs).slice(0,35);
    const topInclusive=all.filter(x=>x.name.includes('/world.js')).toSorted((a,b)=>b.inclusiveMs-a.inclusiveMs).slice(0,35);
    const raw=out.replace('.json','')+'-'+label+'-'+name+'.cpuprofile';
    writeFileSync(raw,JSON.stringify(cpu));
    return {diagnosticOnly:true,elapsedMs:elapsed,profileSampleMs:totalMs,callbacks:after.frames-before.frames,trustedMoves:after.moves-before.moves,sent:n,dimensions:after.dimensions,topSelf,topInclusive,raw};
 }
 for(const label of ['first','second']){
   report[label]={idle:await phase(first,false,label),moving:await phase(first,true,label)};
 }
 report.passes=true;
}finally{
 writeFileSync(out,JSON.stringify(report,null,2)+'\n');
 if(ws)ws.close();
 browser.kill();await sleep(500);
 try{rmSync(profile,{recursive:true,force:true})}catch{}
}
