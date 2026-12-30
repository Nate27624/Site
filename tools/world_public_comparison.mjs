// Match the actual previously published routes and direct-world candidate in
// a fresh native headed browser, same viewport and trusted movement. No
// engine-specific instrumentation inside measured intervals.
import {spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {runMotion} from './world_motion_schedule.mjs';
const url=new URL(process.argv[2]);assert.equal(url.hostname,'127.0.0.1');
const out=process.argv[3],kind=process.argv[4];assert(['test','static','world'].includes(kind));
const profile=mkdtempSync(join(tmpdir(),'realm-route-'));
const executable=process.env.REALM_CHROME_PATH??(process.platform==='win32'?join(process.env.PROGRAMFILES,'Google/Chrome/Application/chrome.exe'):'/usr/bin/chromium');
const args=['--no-first-run','--no-default-browser-check','--disable-search-engine-choice-screen','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=1536,900','about:blank'];
if(process.env.LAB_NO_SANDBOX==='1')args.unshift('--no-sandbox');
const browser=spawn(executable,args,{stdio:['ignore','ignore','inherit']});let error,ws;browser.on('error',e=>error=e);
const report={host:process.platform,kind,physicalDeviceVerified:false,passes:false,errors:[]};
try{
 let port,path;
 for(let i=0;i<300;i++){if(error)throw error;if(browser.exitCode!==null)throw Error('Chrome exited');try{[port,path]=readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n');break}catch{await sleep(100)}}
 assert(port&&path);ws=new WebSocket('ws://127.0.0.1:'+port+path);await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 let next=0;const waiting=new Map();let complete;
 ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.method==='Tracing.tracingComplete'&&complete)complete(m.params.stream);if(m.method==='Runtime.exceptionThrown')report.errors.push(m.params.exceptionDetails.text??'page exception');
  const f=waiting.get(m.id);if(f){waiting.delete(m.id);f(m);}};
 function send(method,params={},sessionId){const id=++next;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{waiting.delete(id);reject(Error(method+' timeout'))},30000);waiting.set(id,m=>{clearTimeout(timer);m.error?reject(Error(JSON.stringify(m.error))):resolve(m.result)});ws.send(JSON.stringify({id,method,params,sessionId}));});}
 const {targetId}=await send('Target.createTarget',{url:'about:blank',newWindow:false,background:false});
 const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
 await send('Runtime.enable',{},sessionId);
 await send('Page.enable',{},sessionId);
 await send('Emulation.setDeviceMetricsOverride',{width:1536,height:791,deviceScaleFactor:2.5,mobile:false},sessionId);
 await send('Target.activateTarget',{targetId});
 await send('Page.addScriptToEvaluateOnNewDocument',{source:`window.__comparisonMoves=0;document.addEventListener('pointermove',e=>{if(e.isTrusted)window.__comparisonMoves++},{passive:true,capture:true})`},sessionId);
 const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true},sessionId);if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value;};
 const state=()=>evaluate(`(()=>{
 const s=document.querySelector('#layered-stage'),w=window.world,c=document.querySelector('canvas[data-ready]');
 const oldReady=!!s&&s.dataset.scenePainted==='true'&&['active','native-fallback','native-static'].includes(s.dataset.sceneV2);
 return {url:location.href,ready:kind_placeholder?(!!c&&w?.frames>1):oldReady,
 now:performance.now(),moves:window.__comparisonMoves??0,dimensions:[innerWidth,innerHeight,devicePixelRatio],hidden:document.hidden,
 build:document.documentElement.dataset.realmBuild??null,mode:s?.dataset.sceneV2??'direct-world',legacyStage:!!s,
 canvases:document.querySelectorAll('canvas').length,images:document.querySelectorAll('img').length,
 visibleCanvas:[...document.querySelectorAll('canvas')].filter(x=>x.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})).length,
 visibleImages:[...document.querySelectorAll('img')].filter(x=>x.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})).length,frame:w?.frames??null}
 })()`.replace('kind_placeholder',kind==='world'?'true':'false'));
 const started=performance.now();await send('Page.navigate',{url:url.href},sessionId);
 // Readiness polling is intentionally O(1); full DOM inventory occurs
 // only once after the timestamp so old surfaces do not pay a biased scan.
 const readyExpr=kind==="world"?"!!document.querySelector('canvas[data-ready]')&&window.world?.frames>1&&!document.hidden":"(()=>{const s=document.querySelector('#layered-stage');return !!s&&s.dataset.scenePainted==='true'&&['active','native-fallback','native-static'].includes(s.dataset.sceneV2)&&!document.hidden})()";
 let ready=false;while(performance.now()-started<120000){
  try{if(await evaluate(readyExpr)){ready=true;break;}}catch{}
  await sleep(75);
 }
 assert(ready,"route never reached authored readiness");
 const observedFromNavigateMs=performance.now()-started,st=await state();
 assert(st.ready&&!st.hidden,JSON.stringify(st));
 assert.deepEqual(st.dimensions,[1536,791,2.5]);report.startup={...st,observedFromNavigateMs};
 // Prime a trusted mouse position and confirm our shared event counter.
 await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:710,y:420},sessionId);await sleep(500);
 function mark(x){return evaluate(`performance.mark('${x}')`)}
 async function phase(moving){
   const name=moving?'move':'idle';const before=await evaluate('window.__comparisonMoves');await mark('realm-accept-'+name+'-start');
   const start=performance.now();let workload={scheduled:0,sent:0,skipped:0,maxDispatchDelayMs:0};
   if(moving)workload=await runMotion(k=>send('Input.dispatchMouseEvent',{type:'mouseMoved',x:770+480*Math.sin(k),y:400+220*Math.cos(k)},sessionId));
   else while(performance.now()-start<5000)await sleep(100);
   await mark('realm-accept-'+name+'-stop');return {...workload,received:(await evaluate('window.__comparisonMoves'))-before};
 }
 let timer;const stream=new Promise((res,rej)=>{complete=res;timer=setTimeout(()=>rej(Error('Trace completion timeout')),90000)});
 await send('Tracing.start',{categories:'devtools.timeline,blink.user_timing,disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.frame',transferMode:'ReturnAsStream'});
 report.idle=await phase(false);report.motion=await phase(true);await send('Tracing.end');const handle=await stream;clearTimeout(timer);
 const parts=[];while(true){const p=await send('IO.read',{handle});parts.push(p.base64Encoded?Buffer.from(p.data,'base64'):Buffer.from(p.data));if(p.eof)break;}
 await send('IO.close',{handle});
 const names=new Set(['AnimationFrame::Presentation','BeginFrame','DrawFrame','DroppedFrame','EventDispatch','RunTask','Commit','Layerize','Layout','UpdateLayoutTree','Paint','Decode Image','FunctionCall','RasterTask']);
 const events=JSON.parse(Buffer.concat(parts).toString('utf8')).traceEvents.filter(e=>names.has(e.name)||e.name?.startsWith('realm-accept-'));
 writeFileSync(out.replace(/\.json$/,'')+'-trace.json',JSON.stringify({traceEvents:events}));
 report.final=await state();assert(report.final.ready&&!report.final.hidden);assert(!report.errors.length,JSON.stringify(report.errors));report.passes=true;
}finally{writeFileSync(out,JSON.stringify(report,null,2)+'\n');if(ws)ws.close();browser.kill();await sleep(500);try{rmSync(profile,{recursive:true,force:true})}catch{}}
