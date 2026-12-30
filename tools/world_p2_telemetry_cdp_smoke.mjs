// Narrow actual native-CDP lifecycle/export test. This is not an FPS,
// compositor-presentation, or physical-device test. No simulated visibility,
// manual RAF, Playwright focus, background throttling bypass, or runtime edits.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,dirname} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {createHash} from 'node:crypto';
import {attributeReturn} from './world_lifecycle_attribution.mjs';
const url=new URL(process.argv[2]),out=resolve(process.argv[3]);
assert.equal(url.hostname,'127.0.0.1');
assert.equal(url.pathname,'/Site/p2/test/');
assert.equal(url.search,'?measure=1','Do not enable extra flags');
assert.equal(process.platform,'win32');
const expectedBuild='d22356d1b86f52bd2f3759344f691c5da7f9b4b9d7571796fcacfddd2873ca4d';
const expectedAssets='31f50df742156a5fee6abba0dd72c001b62efa1cfdda3bcc34bb59b8025453e3';
const dims=[1536,791,2.5],[width,height,deviceScaleFactor]=dims;
const parkedMs=120000,order=Array.from({length:9},(_,i)=>[i+1,0]).flat();
mkdirSync(dirname(out),{recursive:true});
const downloadDir=join(dirname(out),'downloads');mkdirSync(downloadDir,{recursive:true});
const report={passes:false,physicalDeviceVerified:false,releaseGatePass:false,host:process.platform,headless:false,
 route:url.pathname,query:url.search,viewport:dims,parkedDwellTargetMs:parkedMs,switchOrder:order,
 scope:'Actual native CDP page visibility, world tick execution/parking, first synchronous draw readiness and built-in Download JSON. Diagnostic only; no physical or compositor FPS.',
 starts:[],rapidSwitches:[],activationWitnesses:[],downloadEvents:[]};
const save=()=>writeFileSync(out,JSON.stringify(report,null,2)+'\n');
const profile=mkdtempSync(join(tmpdir(),'realm-p2-cdp-'));
const executable=process.env.REALM_CHROME_PATH??join(process.env.PROGRAMFILES,'Google/Chrome/Application/chrome.exe');
const browser=spawn(executable,['--no-first-run','--no-default-browser-check','--disable-search-engine-choice-screen','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size='+width+','+(height+109),'about:blank'],{stdio:['ignore','ignore','inherit']});
let browserError,ws;browser.on('error',e=>browserError=e);
// Test-only observer, installed in each fresh document before runtime starts.
// The exact bundle names its world RAF callback "tick". Delegate every request
// and cancellation to native Chrome, track only tick IDs/runs. Do not drive RAF,
// change document.hidden, or make timing assertions about the observer overhead.
const witness=String.raw`(() => {
 const raf=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window);
 const pending=new Set();
 const count={scheduled:0,ran:0,cancelled:0};
 window.requestAnimationFrame=function(callback){
   if(typeof callback!=='function'||callback.name!=='tick')return raf(callback);
   let id;
   id=raf(function(at){pending.delete(id);count.ran++;return callback(at);});
   pending.add(id);count.scheduled++;return id;
 };
 window.cancelAnimationFrame=function(id){
   if(pending.delete(id))count.cancelled++;
   return cancel(id);
 };
 window.__realmNativeTickWitness=()=>({...count,pending:pending.size});
})();`;
try{
 let port,path;
 for(let i=0;i<300;i++){
   if(browserError)throw browserError;
   if(browser.exitCode!==null)throw Error('Chrome exited');
   try{[port,path]=readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n');break;}catch{await sleep(100)}
 }
 assert(port&&path,'Chrome did not expose CDP');
 ws=new WebSocket('ws://127.0.0.1:'+port+path);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 let next=0;const waiting=new Map();
 ws.onmessage=({data})=>{
   const m=JSON.parse(data);
   if(m.method==='Browser.downloadWillBegin'||m.method==='Browser.downloadProgress'){
      const {guid,state,suggestedFilename,receivedBytes,totalBytes}=m.params??{};
      report.downloadEvents.push({method:m.method,guid,state,suggestedFilename,receivedBytes,totalBytes});
   }
   const cb=waiting.get(m.id);if(cb){waiting.delete(m.id);cb(m);}
 };
 function send(method,params={},sessionId){
   const id=++next;
   return new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>{waiting.delete(id);reject(Error(method+' timeout'));},30000);
     waiting.set(id,m=>{clearTimeout(timer);m.error?reject(Error(method+': '+JSON.stringify(m.error))):resolve(m.result);});
     ws.send(JSON.stringify({id,method,params,sessionId}));
   });
 }
 report.browser=await send('Browser.getVersion');
 await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloadDir,eventsEnabled:true});
 async function evalPage(t,expression){
   const result=await send('Runtime.evaluate',{expression,returnByValue:true},t.sessionId);
   if(result.exceptionDetails)throw Error('Runtime evaluate failed: '+JSON.stringify(result.exceptionDetails));
   return result.result.value;
 }
 async function create(background){
   const {targetId}=await send('Target.createTarget',{url:'about:blank',background,newWindow:false});
   const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
   const t={targetId,sessionId};
   await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor,mobile:false},sessionId);
   await send('Page.addScriptToEvaluateOnNewDocument',{source:witness},sessionId);
   return t;
 }
 const activate=t=>send('Target.activateTarget',{targetId:t.targetId});
 const nav=t=>send('Page.navigate',{url:url.href},t.sessionId);
 const state=t=>evalPage(t,`(()=>{const c=document.querySelector('canvas'),w=window.world;
   return {path:location.pathname,query:location.search,visibility:document.visibilityState,hidden:document.hidden,
     boot:c?.dataset.boot??null,ready:!!c?.hasAttribute('data-ready'),canvases:document.querySelectorAll('canvas').length,
     backing:c?c.width*c.height:0,frames:w?.frames??0,clock:w?.time??0,parked:w?.parked??false,
     lifecycle:typeof w?.lifecycleProfile==='function',tick:window.__realmNativeTickWitness?.()??null,
     dimensions:[innerWidth,innerHeight,devicePixelRatio],
     build:document.querySelector('meta[name="realm-build"]')?.content??null,
     assets:document.querySelector('meta[name="realm-asset-set"]')?.content??null};
 })()`);
 const tabs=[];
 async function allStates(){return Promise.all(tabs.map(state))}
 async function waitFor(label,fn,timeout=20000){
   const start=performance.now();const samples=[];
   while(performance.now()-start<timeout){
     const {ok,value}=await fn();
     if(samples.length<4)samples.push(value);
     if(ok){report.activationWitnesses.push({label,elapsedMs:performance.now()-start,first:samples[0],last:value});return value;}
     report.lastWait={label,elapsedMs:performance.now()-start,first:samples[0],last:value};await sleep(50);
   }
   save();throw Error('Timed out: '+label);
 }
 function identity(s){
   assert.equal(s.path,url.pathname);assert.equal(s.query,url.search);
   assert.deepEqual(s.dimensions,dims);assert.equal(s.build,expectedBuild);assert.equal(s.assets,expectedAssets);
 }
 function ready(s){
   return !s.hidden&&s.visibility==='visible'&&s.ready&&s.boot==='ready'&&s.backing>1&&!s.parked&&s.frames>2&&s.lifecycle&&s.tick?.ran>=3&&s.tick.pending===1;
 }
 function parked(s){
   return s.hidden&&s.visibility==='hidden'&&!s.ready&&s.boot==='parked'&&s.parked&&s.backing===1&&s.tick?.pending===0&&s.lifecycle;
 }
 async function visible(index,label){
   return waitFor(label,async()=>{
     const states=await allStates();
     return {ok:states.every((s,i)=>s.hidden===(i!==index)&&s.visibility===(i===index?'visible':'hidden')),value:states};
   });
 }
 async function startReady(index,cause){
   const t=tabs[index];
   const s=await waitFor('ready '+index,async()=>{const value=await state(t);return {ok:ready(value),value};},60000);
   identity(s);
   const life=await evalPage(t,'world.lifecycleProfile()');
   const row=life.records.find(r=>r.generation===1);
   assert(row&&life.generation===1&&life.pending===null,'Missing unique startup generation '+index);
   assert.equal(row.kind,'startup');assert.equal(row.cause,cause);assert.equal(row.status,'ready');assert.equal(row.frame,1);
   assert(Number.isFinite(row.triggerMs));
   assert.equal(row.visibilityHandlerMs,cause==='initial-visible'?null:row.triggerMs);
   assert.equal(row.imageDecodeInFlightAtVisibility,cause==='initial-visible'?null:row.imageDecodeInFlightAtTrigger);
   const values=[row.triggerMs,row.runtimeStartMs,row.rafStartMs,row.renderStartMs,row.drawCompletedMs,row.readyMs];
   assert(values.every(Number.isFinite)&&values.every((x,i)=>i===0||x>=values[i-1]),'Unordered startup record');
   assert(row.imageDecodeStarts>0,'Missing actual image decode starts at boot');
   assert.equal(row.imageDecodeStarts,row.imageDecodeCompletions);
   assert.equal(row.imageDecodeFailures,0);
   report.starts.push({index,state:s,row});save();
 }
 function checkParked(states,foreground){
   assert.equal(states.length,10);
   states.forEach((s,i)=>{identity(s);assert.equal(s.canvases,1);
     if(i===foreground)assert(ready(s),'Foreground is not actively ticking '+i);
     else assert(parked(s),'Target not genuinely parked with no pending world tick '+i);
   });
 }
 function unchanged(a,b,excluded){
   for(let i=0;i<a.length;i++)if(!excluded.includes(i)){
     assert.equal(a[i].frames,b[i].frames,'Parked render count advanced '+i);
     assert.equal(a[i].clock,b[i].clock,'Parked scene clock advanced '+i);
     assert.equal(a[i].tick.ran,b[i].tick.ran,'Native world RAF ran while parked '+i);
     assert.equal(a[i].tick.scheduled,b[i].tick.scheduled,'Native world RAF scheduled while parked '+i);
     assert.equal(b[i].tick.pending,0,'Parked RAF still outstanding '+i);
   }
 }
 async function probePageClock(t){
   const records=[];
   for(let i=0;i<3;i++){
      const hostStartMs=performance.now(),pageMs=await evalPage(t,'performance.now()'),hostEndMs=performance.now();
      records.push({hostStartMs,pageMs,hostEndMs});
   }
   return records;
 }
 async function returned(index,previousIndex,previous,label){
   const t=tabs[index],before=await state(t);assert(parked(before),'Return target not parked');
   const beforeClock=await probePageClock(t),priorGeneration=await evalPage(t,'world.lifecycleProfile().generation');
   const r={label,from:previousIndex,to:index,before,priorGeneration,observations:[],visibilityVerified:false};
   report.rapidSwitches.push(r);
   const hostActivationStartMs=performance.now();
   await activate(t);
   const hostActivationAckMs=performance.now();
   Object.assign(r,{hostActivationStartMs,hostActivationAckMs});
   let resumed,lastPollStartMs,lastPollEndMs,pollCount=0;
   while(performance.now()-hostActivationStartMs<10000){
      lastPollStartMs=performance.now();const s=await state(t);lastPollEndMs=performance.now();pollCount++;
      if(r.observations.length<4)r.observations.push(s);r.lastObserved=s;
      if(ready(s)&&s.frames>before.frames&&s.tick.ran>before.tick.ran){resumed=s;break;}
      await sleep(10);
   }
   const hostObservedReadyMs=performance.now();
   Object.assign(r,{resumed:resumed??null,observedReadyMs:hostObservedReadyMs-hostActivationStartMs,lastPollStartMs,lastPollEndMs,pollCount});
   assert(resumed,'No visible fresh completed draw after native activation: '+index);
   let settled;
   while(performance.now()-hostActivationStartMs<10000){
      const states=await allStates();r.lastParkingObserved=states;
      try{checkParked(states,index);settled=states;break;}catch{}
      await sleep(10);
   }
   assert(settled,'Native activation did not park other tabs: '+index);
   r.observedAllParkedMs=performance.now()-hostActivationStartMs;
   unchanged(previous,settled,[index,previousIndex]);r.visibilityVerified=true;
   const afterClock=await probePageClock(t),life=await evalPage(t,'world.lifecycleProfile()');
   const row=life.records.find(x=>x.generation===priorGeneration+1);
   assert(row&&life.generation===priorGeneration+1&&life.pending===null,'Missing/stale return generation');
   assert.equal(row.cause,'visibilitychange');assert.equal(row.triggerMs,row.visibilityHandlerMs);
   assert(row.frame>before.frames&&row.frame<=resumed.frames,'Wrong returned draw witness');
   r.lifecycle=attributeReturn(row,{hostActivationStartMs,hostActivationAckMs,hostObservedReadyMs,clockProbes:[...beforeClock,...afterClock]});
   r.lifecycle.targetOrdinal=index;
   // Null clock offset is explicitly unavailable host attribution, not a
   // fabricated value. The ordered page-clock draw record remains mandatory.
   save();return settled;
 }
 // Start one actually visible tab, then admit nine real deferred background
 // navigations with the same native Target APIs as the earlier 10-tab gate.
 tabs.push(await create(false));await activate(tabs[0]);await visible(0,'primary blank visibility');
 await nav(tabs[0]);await startReady(0,'initial-visible');
 for(let i=1;i<10;i++){
   tabs.push(await create(true));await visible(0,'native background target '+i);
   await nav(tabs[i]);
 }
 report.deferred=await waitFor('nine hidden/deferred boots',async()=>{
   const states=await allStates();
   const ok=states.slice(1).every(s=>s.hidden&&s.visibility==='hidden'&&s.boot==='deferred'&&!s.ready&&s.backing===1&&s.frames===0&&s.tick?.pending===0);
   return {ok,value:states};
 },60000);
 save();
 for(let i=1;i<10;i++){
   await activate(tabs[i]);await visible(i,'activate initial deferred '+i);await startReady(i,'visibilitychange');
 }
 const beforeWarm=await allStates();checkParked(beforeWarm,9);
 const warm=await returned(0,9,beforeWarm,'return after warming ten');report.warmReturn=report.rapidSwitches.pop();save();
 // Same actual long-park duration and exact 18 alternating switches, but no
 // broad motion or FPS workload; only lifecycle and export are under test.
 const start=performance.now();report.parkedDwell={before:warm,targetDurationMs:parkedMs};save();
 await sleep(parkedMs/2);
 const middle=await allStates();checkParked(middle,0);unchanged(warm,middle,[0]);
 assert(middle[0].frames>warm[0].frames);report.parkedDwell.middle=middle;save();
 while(performance.now()-start<parkedMs)await sleep(Math.max(1,parkedMs-(performance.now()-start)));
 const end=await allStates();checkParked(end,0);unchanged(middle,end,[0]);assert(end[0].frames>middle[0].frames);
 Object.assign(report.parkedDwell,{after:end,elapsedMs:performance.now()-start});save();
 let previous=end,previousIndex=0;
 for(const index of order){previous=await returned(index,previousIndex,previous,'rapid native '+report.rapidSwitches.length);previousIndex=index;}
 assert.equal(previousIndex,0);assert.equal(report.rapidSwitches.length,18);
 report.final=await allStates();checkParked(report.final,0);save();

 async function trustedClick(t,selector){
   const rect=await evalPage(t,`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)return null;e.scrollIntoView({block:'nearest'});const b=e.getBoundingClientRect();const x=b.x+b.width/2,y=b.y+b.height/2;return {x,y,visible:b.width>0&&b.height>0&&e.contains(document.elementFromPoint(x,y))};})()`);
   assert(rect?.visible,'Actual profiler control not clickable: '+selector);
   const {x,y}=rect;await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y},t.sessionId);
   await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1},t.sessionId);
   await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1},t.sessionId);
 }
 const primary=tabs[0];
 const lifeBeforeExport=await evalPage(primary,'world.lifecycleProfile()');
 report.beforeExport=lifeBeforeExport;save();
 await trustedClick(primary,'#realm-performance summary');
 assert.equal(await evalPage(primary,'document.querySelector("#realm-performance").open'),true,'Profiler panel did not open');
 // Click the exact existing app control, without changing the page DOM.
 const selector='#realm-performance button:last-child';
 assert.equal(await evalPage(primary,`document.querySelector(${JSON.stringify(selector)})?.textContent`),'Download JSON','Missing built-in Download JSON button');
 await trustedClick(primary,selector);
 const filename=join(downloadDir,'realm-performance.json');
 let exported;
 for(let i=0;i<200;i++){
   if(existsSync(filename)){try{exported=JSON.parse(readFileSync(filename,'utf8'));break;}catch{}}
   await sleep(50);
 }
 assert(exported,'Built-in Download JSON did not produce an actual readable browser download');
 assert.equal(exported.schema,'personal-realm-world-profile/v1');
 assert.equal(exported.context.build,expectedBuild);assert.equal(exported.context.assetSet,expectedAssets);
 assert.equal(exported.context.urlPath,url.pathname);assert.equal(exported.context.visibilityState,'visible');assert.equal(exported.context.parked,false);
 assert.deepEqual(exported.lifecycle.records,lifeBeforeExport.records,'Downloaded lifecycle records differ from actual page witness');
 assert.equal(exported.lifecycle.pending,null);
 assert.equal(exported.lifecycle.records[0].cause,'initial-visible');assert.equal(exported.lifecycle.records[0].visibilityHandlerMs,null);
 assert(exported.lifecycle.records.some(x=>x.kind==='return'&&x.status==='ready'&&x.cause==='visibilitychange'),'No completed return in actual downloaded profile');
 assert.match(exported.caveat,/not compositor presentation or physical display FPS/);
 report.download={filename:'realm-performance.json',sha256:createHash('sha256').update(readFileSync(filename)).digest('hex'),
   generation:exported.lifecycle.generation,recordCount:exported.lifecycle.records.length,matchedPageRecords:true};
 report.clockBracketsComplete=report.rapidSwitches.filter(x=>Array.isArray(x.lifecycle?.clockOffsetBoundsMs)).length;
 report.passes=true;save();
}catch(error){report.failure=String(error);throw error;}
finally{
 save();
 if(ws)ws.close();browser.kill();await sleep(500);
 try{rmSync(profile,{recursive:true,force:true});}catch{}
}
