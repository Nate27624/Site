// Real ten-document stress for the isolated direct-world route. Native CDP,
// no Playwright focus emulation, no spoofed visibility or forced lifecycle.
// Browser callback pacing is not physical display FPS.
import {spawn,spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';
const url=new URL(process.argv[2]);
assert.equal(url.hostname,'127.0.0.1');
const out=process.argv[3]??'world-ten-tabs.json';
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
 const memoryEnabled=process.env.REALM_BROWSER_MEMORY==="1";if(memoryEnabled)report.memory={};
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
   const s=await evalPage(t,`(()=>{const c=document.querySelector('canvas'),w=window.world;return {hidden:document.hidden,boot:c?.dataset.boot??null,ready:!!c?.hasAttribute('data-ready'),canvases:document.querySelectorAll('canvas').length,backing:c?c.width*c.height:0,decodedSourcePixels:w?.pixels??0,residentSourcePixels:w?.textureResidency?.().residentPixels??w?.pixels??0,texture:w?.textureResidency?.()??null,resuming:c?.hasAttribute("data-resuming")??false,frames:w?.frames??0,clock:w?.time??0,parked:w?.parked??false,hits:w?.hits??0,lights:w?.lights??0,moves:w?.moves??0,dimensions:[innerWidth,innerHeight,devicePixelRatio]}})()`);
   if(heap)s.heap=await send('Runtime.getHeapUsage',{},t.sessionId);
   return s;
 }
 async function memory(label){
    if(!memoryEnabled)return;
    // Sample after settling, outside every frame pacing trace. The set of
    // PIDs comes from this exact browser, not other processes on the runner.
    await sleep(1500);const samples=[];
    for(let i=0;i<3;i++){
      const info=await send('SystemInfo.getProcessInfo');
      const m=spawnSync(process.env.REALM_PYTHON??'python',['tools/world_browser_memory.py'],{input:JSON.stringify(info.processInfo),encoding:'utf8'});
      if(m.error||m.status!==0)throw Error(m.error?.message??m.stderr);
      samples.push(JSON.parse(m.stdout));if(i<2)await sleep(500);
    }
    const tabsNow=await Promise.all(tabs.map(t=>state(t,true)));
    report.memory[label]={samples,tabs:tabsNow,decodedSourceBytes:tabsNow.reduce((n,x)=>n+4*x.decodedSourcePixels,0),residentSourceBytes:tabsNow.reduce((n,x)=>n+4*x.residentSourcePixels,0)};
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
 async function phase(t,moving){
    const name=moving?'move':'idle';
    if(traceEnabled)await evalPage(t,`performance.mark('realm-accept-${name}-start')`);
    const before=await state(t);const start=performance.now();let n=0;
    while(performance.now()-start<5000){
      if(moving){const k=(performance.now()-start)/5000*2*Math.PI;await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:770+480*Math.sin(k),y:400+220*Math.cos(k)},t.sessionId);n++;}
      await sleep(moving?Math.max(0,start+n*1000/60-performance.now()):100);
    }
    if(traceEnabled)await evalPage(t,`performance.mark('realm-accept-${name}-stop')`);
    const after=await state(t);return {callbackFPS:1000*(after.frames-before.frames)/(performance.now()-start),trustedMoves:after.moves-before.moves,sent:n};
 }
 async function phasePair(t,label){
    if(!traceEnabled)return {idle:await phase(t,false),moving:await phase(t,true)};
    let timer;
    const complete=new Promise((resolve,reject)=>{traceComplete=resolve;timer=setTimeout(()=>reject(Error('Tracing completion timed out')),90000)});
    // Match the existing strict renderer acceptance event categories.
    await send('Tracing.start',{categories:'devtools.timeline,blink.user_timing,disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.frame',transferMode:'ReturnAsStream'});
    const result={idle:await phase(t,false),moving:await phase(t,true)};
    await send('Tracing.end');const handle=await complete;clearTimeout(timer);traceComplete=null;assert(handle,'Chrome did not return trace stream');
    const parts=[];
    while(true){const part=await send('IO.read',{handle});parts.push(part.base64Encoded?Buffer.from(part.data,'base64'):Buffer.from(part.data));if(part.eof)break;}
    await send('IO.close',{handle});
    const names=new Set(['AnimationFrame::Presentation','BeginFrame','DrawFrame','DroppedFrame','EventDispatch','RunTask','Commit','Layerize','Layout','UpdateLayoutTree','Paint','Decode Image','FunctionCall','RasterTask']);
    const events=JSON.parse(Buffer.concat(parts).toString('utf8')).traceEvents.filter(e=>names.has(e.name)||e.name?.startsWith('realm-accept-'));
    const raw=out.replace(/\.json$/,'')+'-'+label+'-trace.json';writeFileSync(raw,JSON.stringify({traceEvents:events}));result.trace=raw;
    return result;
 }
 report.single=await phasePair(first,'single');
 await memory('single');
 for(let i=0;i<9;i++){
    const t=await create(true);tabs.push(t);
    await waitFor(()=>visibility(0),'native visibility before background navigation');
    await nav(t);
 }
 await waitFor(async()=>{const s=await Promise.all(tabs.slice(1).map(t=>state(t)));return s.every(x=>x.boot==='deferred'&&x.backing===1&&!x.ready)},'nine cold boot deferred');
 report.cold=await Promise.all(tabs.map(t=>state(t,true)));
 report.coldPacing=await phasePair(first,'cold');
 await memory('cold');
 for(let i=1;i<tabs.length;i++){
    await activate(tabs[i]);await waitFor(()=>visibility(i),'tab '+i+' visibility');
    await waitFor(async()=>{const s=await state(tabs[i]);return s.ready&&s.frames>2&&s.backing>1},'tab '+i+' ready');
 }
 await activate(first);await waitFor(()=>visibility(0),'return foreground');
 await waitFor(async()=>{const s=await state(first);return s.ready&&s.backing>1&&!s.parked&&!s.resuming},'resume backing');
 report.loaded=await Promise.all(tabs.map(t=>state(t,true)));
 assert(report.loaded.slice(1).every(s=>s.parked&&s.backing===1&&s.ready));
 report.loadedPacing=await phasePair(first,'warm');
 await memory('warm');
 if(memoryEnabled){await sleep(20000);await memory('warmDwell');}
 report.after=await Promise.all(tabs.map(t=>state(t,true)));
 for(let i=1;i<tabs.length;i++){
   assert.equal(report.loaded[i].frames,report.after[i].frames);
   assert.equal(report.loaded[i].clock,report.after[i].clock);
   assert.equal(report.after[i].backing,1);
 }
 if(process.env.REALM_RESIDENCY_TEST==="1"){
   report.reactivation=[];
   const isEvict=url.searchParams.has("evict-textures");
   if(isEvict)assert(report.after.slice(1).every(s=>s.texture?.state==="evicted"&&s.residentSourcePixels===0),JSON.stringify(report.after));
   for(let i=1;i<tabs.length;i++){
     const t=tabs[i],before=await state(t),started=performance.now();await activate(t);
     let result,snapshotSeen=false;
     for(let j=0;j<500;j++){
       result=await state(t);snapshotSeen||=result.resuming;
       if(!result.hidden&&!result.parked&&result.backing>1&&result.frames>before.frames)break;
       await sleep(10);
     }
     assert(!result.hidden&&!result.parked&&result.frames>before.frames,"revisit did not render");
     const visibleMs=performance.now()-started;
     const moveStart=performance.now(),[w,h]=result.dimensions;
     await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:w*.52,y:h*.48},t.sessionId);
     let after;
     for(let j=0;j<100;j++){after=await state(t);if(after.moves>result.moves&&after.frames>result.frames)break;await sleep(10);}
     assert(after.moves>result.moves&&after.frames>result.frames,"input not rendered");
     report.reactivation.push({i,beforeTexture:before.texture,afterTexture:after.texture,visibleMs,inputMs:performance.now()-moveStart,snapshotSeen});
   }
 }
 assert.equal(report.after[0].canvases,1);
 assert(report.loadedPacing.moving.trustedMoves>10);
 report.passes=true;
}finally{
 writeFileSync(out,JSON.stringify(report,null,2)+'\n');
 if(ws)ws.close();
 browser.kill();await sleep(500);
 try{rmSync(profile,{recursive:true,force:true})}catch{}
}
