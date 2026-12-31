// Real ten-document stress for the isolated direct-world route. Native CDP,
// no Playwright focus emulation, no spoofed visibility or forced lifecycle.
// Browser callback pacing is not physical display FPS.
import {spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir, release, totalmem} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {runMotion} from './world_motion_schedule.mjs';
import {activeFidelity} from './world_fidelity_active.mjs';
import {depthProbeWorkload} from './world_depth_probe_workload.mjs';
const url=new URL(process.argv[2]);
assert.equal(url.hostname,'127.0.0.1');
const out=process.argv[3]??'world-ten-tabs.json';
const qualificationName=process.env.REALM_TEN_TAB_PROFILE??'short';
const qualifications=JSON.parse(readFileSync(new URL('./world_tab_profiles.json',import.meta.url),'utf8'));
assert(Object.hasOwn(qualifications,qualificationName),'Unknown ten-tab qualification profile');
assert.equal(qualificationName,'long-warm');
const qualification={...qualifications[qualificationName],phaseMs:{single:5000,cold:5000,warm:12000,resumed:30000}};
const mode=url.searchParams.get('retain-parked-plates')??'off';
assert(['off','3m','cost3m','cost3m-hold'].includes(mode));assert.equal(url.searchParams.get('measure'),'1');assert.equal(url.searchParams.get('parked-cache-probe'),'1');
const limit=mode==='off'?0:3000000;
const profile=mkdtempSync(join(tmpdir(),'realm-tabs-'));
const dims=(process.env.REALM_VIEWPORT??'1536,791,2.5').split(',').map(Number);
assert(dims.length===3&&dims.every(x=>Number.isFinite(x)&&x>0));
const [width,height,deviceScaleFactor]=dims;
const depthSweep=process.env.REALM_DEPTH_PROBES?depthProbeWorkload(readFileSync(process.env.REALM_DEPTH_PROBES),dims):null;
let depthStageHashes=null;
if(depthSweep){
 assert.equal(qualificationName,'long-warm');assert(url.searchParams.has('depth-probe-profile'));
 depthStageHashes={};
 for(const name of ['world.js','world.json','world-depth-alpha.bin']){
  const response=await fetch(new URL(name,url));assert(response.ok,'Missing exact diagnostic stage file '+name);
  depthStageHashes[name]=createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex');
 }
 assert.equal(depthStageHashes['world-depth-alpha.bin'],'86c5357a47123dcaf132b53c50d663650f62072191b44ccd94bed19064578e25');
}

const unit=Math.min((width-2*Math.min(26,Math.max(8,width*.012)))/1344,height/862);
const executable=process.env.REALM_CHROME_PATH??(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':process.platform==='win32'?join(process.env.PROGRAMFILES,'Google/Chrome/Application/chrome.exe'):'/usr/bin/chromium');
const args=['--no-first-run','--no-default-browser-check','--disable-search-engine-choice-screen','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size='+width+','+(height+109),'about:blank'];
if(process.env.LAB_HEADLESS==='1')args.unshift('--headless=new');
if(process.env.LAB_NO_SANDBOX==='1')args.unshift('--no-sandbox');
const browser=spawn(executable,args,{stdio:['ignore','ignore','inherit']});
let browserError;
browser.on('error',e=>browserError=e);
const report={host:process.platform,physicalDeviceVerified:false,headless:process.env.LAB_HEADLESS==='1',passes:false,viewport:dims,
 qualificationProfile:'return-focused-120s',cacheMode:mode,parkedPlateLimit:limit,workloadKind:depthSweep?'native-depth-probe-sweep':'standard',
 ...(depthSweep?{depthProbeWorkload:{sha256:depthSweep.sha,centers:depthSweep.centers,depthEnabled:!url.searchParams.has('no-extra-depth'),depthCompositeCacheEnabled:!url.searchParams.has('no-depth-composite-cache'),viewport:dims,stageHashes:depthStageHashes}}:{}),
 browserMetadata:{hostArchitecture:process.arch,hostOSRelease:release(),hostTotalRAMBytes:totalmem()},
 memoryEvidence:'Runtime.getHeapUsage is a renderer/target JavaScript heap proxy; backing is logical canvas pixels. Neither measures process RSS, GPU memory, or scanout. Do not sum potentially shared renderer heaps.',
 processEvidence:'CDP SystemInfo.getProcessInfo reports process identifiers/types and cumulative CPU seconds, not memory or display scanout.',
 resumeEvidence:'CDP activation to observed visible, nonparked, ready and newly rendered world frame; timing includes polling/host protocol, not first physical display scanout.'};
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
 let next=0;const waiting=new Map();let traceComplete;const requestCounts=new Map();
 const traceEnabled=process.env.REALM_PRESENTATION_TRACE==="1";
 ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.method==='Network.requestWillBeSent'&&m.sessionId)requestCounts.set(m.sessionId,(requestCounts.get(m.sessionId)??0)+1);if(m.method==="Tracing.tracingComplete"&&traceComplete)traceComplete(m.params);const cb=waiting.get(m.id);if(cb){waiting.delete(m.id);cb(m)}};
 function send(method,params={},sessionId){
    const id=++next;
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{waiting.delete(id);reject(Error(method+' timeout'))},30000);
      waiting.set(id,m=>{clearTimeout(timer);m.error?reject(Error(JSON.stringify(m.error))):resolve(m.result)});
      ws.send(JSON.stringify({id,method,params,sessionId}));
    });
 }
 // Optional metadata remains separate from the mandatory pacing/lifecycle evidence.
 async function diagnostic(method){
    try{return {available:true,value:await send(method)}}
    catch(e){return {available:false,error:String(e)}}
 }
 report.browserMetadata.version=await diagnostic('Browser.getVersion');
 const graphics=await diagnostic('SystemInfo.getInfo');
 report.browserMetadata.gpu=graphics.available?{available:true,value:graphics.value.gpu}:graphics;
 if(depthSweep)report.depthProbeWorkload.hostSignature={arch:report.browserMetadata.hostArchitecture,osRelease:report.browserMetadata.hostOSRelease,ram:report.browserMetadata.hostTotalRAMBytes,browserVersion:report.browserMetadata.version?.value?.product??null,gpuDevices:graphics.available?graphics.value.gpu.devices:null};
 report.processSnapshots={initial:await diagnostic('SystemInfo.getProcessInfo')};
 const evalPage=async(t,expression)=>(await send('Runtime.evaluate',{expression,returnByValue:true},t.sessionId)).result.value;
 async function state(t,heap=false){
   const s=await evalPage(t,`(()=>{const c=document.querySelector('canvas'),w=window.world;return {hidden:document.hidden,boot:c?.dataset.boot??null,ready:!!c?.hasAttribute('data-ready'),canvases:document.querySelectorAll('canvas').length,backing:c?c.width*c.height:0,frames:w?.frames??0,clock:w?.time??0,parked:w?.parked??false,hits:w?.hits??0,lights:w?.lights??0,moves:w?.moves??0,dimensions:[innerWidth,innerHeight,devicePixelRatio],depthProbe:w?.depthProbe??null,depthMask:w?.depthOcclusion?.()??null,plate:w?.cachedPlates?{cache:w.cachedPlates,limit:w.parkedPlateLimit??0,retained:w.parkedPlateCache??null}:null,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches}})()`);
   s.networkRequests=requestCounts.get(t.sessionId)??0;
   if(heap){assert.deepEqual(s.dimensions,dims);s.heap=await send('Runtime.getHeapUsage',{},t.sessionId);}
   return s;
 }
 async function create(background){
   const {targetId}=await send('Target.createTarget',{url:'about:blank',background,newWindow:false});
   const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
   await send('Network.enable',{},sessionId);
   await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor,mobile:false},sessionId);
   await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]},sessionId);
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
 await activate(first);const initialNav=performance.now();await nav(first);
 await waitFor(async()=>{const s=await state(first);return s.ready&&!s.hidden&&s.frames>3},'first ready');
 report.coldStartupMs=performance.now()-initialNav;
 async function visibility(index){
    const states=await Promise.all(tabs.map(t=>state(t)));
    return states.every((s,i)=>s.hidden===(i!==index));
 }
 async function phase(t,moving,durationMs){
    const name=moving?'move':'idle';
    if(depthSweep&&!moving){const [x,y]=depthSweep.idle;await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y},t.sessionId);await sleep(1000);}
    if(traceEnabled)await evalPage(t,`performance.mark('realm-accept-${name}-start')`);
    const before=await state(t);const start=performance.now();let workload={scheduled:0,sent:0,skipped:0,maxDispatchDelayMs:0};
    if(moving){
      // Preserve the exact 5s motion trajectory speed when a longer profile repeats it.
      workload=await runMotion(angle=>{
        const k=angle*durationMs/qualification.phaseMs.single;
        const [x,y]=depthSweep?depthSweep.point(angle):[process.env.REALM_VIEWPORT?width/2+520*unit*Math.sin(k):770+480*Math.sin(k),process.env.REALM_VIEWPORT?height/2+240*unit*Math.cos(k):400+220*Math.cos(k)];
        return send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y},t.sessionId);
      },{durationMs,hz:qualification.movementHz});
    }else while(performance.now()-start<durationMs)await sleep(Math.min(100,Math.max(1,durationMs-(performance.now()-start))));
    const elapsedMs=performance.now()-start;
    if(traceEnabled)await evalPage(t,`performance.mark('realm-accept-${name}-stop')`);
    const after=await state(t);
    let depthEvidence={};
    if(depthSweep){
      assert(before.depthProbe&&after.depthProbe,'Missing diagnostic mask counters');
      const delta=Object.fromEntries(['frames','maskedFrames','rollingMaskedFrames'].map(k=>[k,after.depthProbe[k]-before.depthProbe[k]]));
      depthEvidence={depthProbe:delta,maskBefore:before.depthMask,maskAfter:after.depthMask};
    }
    return {targetDurationMs:durationMs,elapsedMs,callbackFPS:1000*(after.frames-before.frames)/(performance.now()-start),trustedMoves:after.moves-before.moves,...workload,...depthEvidence};
 }
 async function phasePair(t,label){
    const durationMs=qualification.phaseMs[label];
    if(!traceEnabled)return {idle:await phase(t,false,durationMs),moving:await phase(t,true,durationMs)};
    // Match the existing strict renderer acceptance event categories.
    await send('Tracing.start',{categories:'devtools.timeline,blink.user_timing,disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.frame',transferMode:'ReturnAsStream'});
    const result={idle:await phase(t,false,durationMs),moving:await phase(t,true,durationMs)};
    // The 90s *completion* watchdog starts only when ending the trace.
    // Starting it before the 120s warm workload would reject mid-test.
    let timer,completion;
    const complete=new Promise((resolve,reject)=>{traceComplete=resolve;timer=setTimeout(()=>reject(Error('Tracing completion timed out')),90000)});
    try{await Promise.all([send('Tracing.end'),complete.then(value=>completion=value)])}
    finally{clearTimeout(timer);traceComplete=null;}
    assert(completion?.stream,'Chrome did not return trace stream');
    assert(completion.dataLossOccurred!==true,'Chrome reported trace data loss');
    const handle=completion.stream;
    const parts=[];
    while(true){const part=await send('IO.read',{handle});parts.push(part.base64Encoded?Buffer.from(part.data,'base64'):Buffer.from(part.data));if(part.eof)break;}
    await send('IO.close',{handle});
    const names=new Set(['AnimationFrame::Presentation','BeginFrame','DrawFrame','DroppedFrame','EventDispatch','RunTask','Commit','Layerize','Layout','UpdateLayoutTree','Paint','Decode Image','FunctionCall','RasterTask']);
    const events=JSON.parse(Buffer.concat(parts).toString('utf8')).traceEvents.filter(e=>names.has(e.name)||e.name?.startsWith('realm-accept-'));
    const raw=out.replace(/\.json$/,'')+'-'+label+'-trace.json';writeFileSync(raw,JSON.stringify({traceEvents:events}));result.trace=raw;
    return result;
 }
 report.single=await phasePair(first,'single');
 for(let i=0;i<9;i++){
    const t=await create(true);tabs.push(t);
    await waitFor(()=>visibility(0),'native visibility before background navigation');
    await nav(t);
 }
 await waitFor(async()=>{const s=await Promise.all(tabs.slice(1).map(t=>state(t)));return s.every(x=>x.boot==='deferred'&&x.backing===1&&!x.ready)},'nine cold boot deferred');
 report.cold=await Promise.all(tabs.map(t=>state(t,true)));
 report.coldPacing=await phasePair(first,'cold');
 for(let i=1;i<tabs.length;i++){
    await activate(tabs[i]);await waitFor(()=>visibility(i),'tab '+i+' visibility');
    await waitFor(async()=>{const s=await state(tabs[i]);return s.ready&&s.frames>2&&s.backing>1},'tab '+i+' ready');
 }
 await activate(first);await waitFor(()=>visibility(0),'return foreground');
 await waitFor(async()=>{const s=await state(first);return s.ready&&s.backing>1},'resume backing');
 report.loaded=await Promise.all(tabs.map(t=>state(t,true)));
 function checkParked(states, foreground=0){
    assert.equal(states.length,10);
    for(const [i,s] of states.entries()){
       assert.equal(s.canvases,1);
       assert.equal(s.reduced,false,'Unexpected reduced motion');
       assert.equal(s.hidden,i!==foreground);
       assert(s.frames>2);
       if(i===foreground)assert(s.ready&&!s.parked&&s.backing>1);
       else {assert(s.parked&&s.backing===1);assert.equal(s.plate.limit,limit);assert(s.plate.cache.pixels<=limit);if(limit)assert.equal(s.plate.retained?.pixels,s.plate.cache.pixels);else assert.equal(s.plate.retained,null);}

    }
 }
 function checkUnchanged(before,after,foreground=0){
    checkParked(before,foreground);checkParked(after,foreground);
    for(let i=0;i<tabs.length;i++)if(i!==foreground){
       assert.equal(before[i].frames,after[i].frames);
       assert.equal(before[i].clock,after[i].clock);
       assert.equal(before[i].networkRequests,after[i].networkRequests);
       assert.deepEqual(before[i].plate,after[i].plate);
    }
    assert(after[foreground].frames>before[foreground].frames,'Foreground stopped rendering');
 }
 checkParked(report.loaded);
 report.processSnapshots.loaded=await diagnostic('SystemInfo.getProcessInfo');
 if(qualification.parkedDwellMs){
    const start=performance.now(), before=report.loaded;
    report.parkedDwell={targetDurationMs:qualification.parkedDwellMs,before};
    // Real browser wall time, with an intermediate snapshot as well as the end.
    await sleep(qualification.parkedDwellMs/2);
    const middle=await Promise.all(tabs.map(t=>state(t,true)));
    report.parkedDwell.middle=middle;
    checkUnchanged(before,middle);
    while(performance.now()-start<qualification.parkedDwellMs)
      await sleep(Math.max(1,qualification.parkedDwellMs-(performance.now()-start)));
    const after=await Promise.all(tabs.map(t=>state(t,true)));
    Object.assign(report.parkedDwell,{after,elapsedMs:performance.now()-start});
    checkUnchanged(middle,after);
    report.processSnapshots.afterDwell=await diagnostic('SystemInfo.getProcessInfo');
 }
 report.loadedPacing=await phasePair(first,'warm');
 report.after=await Promise.all(tabs.map(t=>state(t,true)));
 for(let i=1;i<tabs.length;i++){
   assert.equal(report.loaded[i].frames,report.after[i].frames);
   assert.equal(report.loaded[i].clock,report.after[i].clock);
   assert.equal(report.after[i].backing,1);
 }
 checkUnchanged(report.loaded,report.after);
 assert(report.loadedPacing.moving.trustedMoves>10);
 if(qualification.switchTargets.length){
    report.rapidSwitches=[];
    let previousIndex=0, previous=report.after;
    for(const index of qualification.switchTargets){
       const target=tabs[index], before=await state(target);
       assert(before.hidden&&before.parked&&before.backing===1);
       const resumeBefore=await evalPage(target,'world.parkedProfileSnapshot().returnToFirstRafRender.totalCount');
       const cacheBefore=await evalPage(target,'world.parkedCacheBuilds()');
       const start=performance.now();
       await activate(target);
       let resumed;
       // Poll at short intervals; do not dwell between transitions. Require a
       // new world render so the baseline's eager data-ready is not sufficient.
       while(performance.now()-start<10000){
          const s=await state(target);
          if(!s.hidden&&!s.parked&&s.ready&&s.backing>1&&s.frames>before.frames){resumed=s;break;}
          await sleep(10);
       }
       const observedReadyMs=performance.now()-start;
       const record={from:previousIndex,to:index,observedReadyMs,before,resumed:resumed??null};
       report.rapidSwitches.push(record);
       assert(resumed,'Tab did not produce a fresh visible world frame: '+index);
       let settled;
       while(performance.now()-start<10000){
          const states=await Promise.all(tabs.map(t=>state(t)));
          try{checkParked(states,index);settled=states;break;}catch{}
          await sleep(10);
       }
       assert(settled,'Rapid activation did not park other tabs: '+index);
       record.observedAllParkedMs=performance.now()-start;
       // Poll after the first-ready host timestamp, never include this wait in it.
       let detail;
       for(let i=0;i<100;i++){
         detail=await evalPage(target,`(()=>{const p=world.parkedProfileSnapshot();return {count:p.returnToFirstRafRender.totalCount,draw:p.raw.returnToFirstRafRenderMs.at(-1),frames:world.parkedReturnFrames(),builds:world.parkedCacheBuilds()}})()`);
         if(detail?.frames?.length===8&&detail.count===resumeBefore+1)break;
         await sleep(10);
       }
       record.plateCache={before:before.plate,after:resumed.plate,...detail,newBuilds:detail?.builds?.filter(x=>!cacheBefore.some(y=>x.atMs===y.atMs&&x.name===y.name))??[]};
       if(mode==='cost3m-hold')assert.equal(record.plateCache.newBuilds.length,0,'Hold must not shift work into return frames');
       assert.equal(detail?.frames?.length,8);assert.equal(detail.count,resumeBefore+1);assert(Number.isFinite(detail.draw)&&detail.draw>=0);
       const frameGaps=detail.frames.slice(1).map((x,i)=>x.rafMs-detail.frames[i].rafMs);
       assert(frameGaps.every(x=>Number.isFinite(x)&&x>0));record.plateCache.gapsMs=frameGaps;
       assert.equal(resumed.networkRequests,before.networkRequests);
       // Preserve exact park witnesses after all next-frame samples.
       settled=await Promise.all(tabs.map(t=>state(t)));checkParked(settled,index);
       // Tabs unrelated to this activation must not render or advance clocks.
       for(let i=0;i<tabs.length;i++)if(i!==index&&i!==previousIndex){
          assert.equal(previous[i].frames,settled[i].frames);
          assert.equal(previous[i].clock,settled[i].clock);assert.deepEqual(previous[i].plate,settled[i].plate);assert.equal(previous[i].networkRequests,settled[i].networkRequests);
       }
       record.visibilityVerified=true;
       previousIndex=index;previous=settled;
    }
    assert.equal(previousIndex,0);
    report.rapidSwitchFinal=await Promise.all(tabs.map(t=>state(t,true)));
    checkParked(report.rapidSwitchFinal);
 }
 report.resumeBuildsBefore=await evalPage(first,'world.parkedCacheBuilds()');
 const resumedBefore=await Promise.all(tabs.map(t=>state(t,true)));
 report.resumeSteady=await phasePair(first,'resumed');
 report.resumeSteadyAfter=await Promise.all(tabs.map(t=>state(t,true)));
 checkUnchanged(resumedBefore,report.resumeSteadyAfter);
 report.resumeBuildsAfterSteady=await evalPage(first,'world.parkedCacheBuilds()');
 if(mode==='cost3m-hold')assert.deepEqual(report.resumeBuildsBefore,report.resumeBuildsAfterSteady,'No delayed rebuild in hold');
 report.processSnapshots.final=await diagnostic('SystemInfo.getProcessInfo');
 report.passes=true;
 // Keep standard qualification unchanged. Active is separate, after actual
 // 18 tab returns, with exactly one active and nine previously visited tabs.
 report.active={pass:false};
 try{
   assert(traceEnabled&&!depthSweep);
   const points=JSON.parse(readFileSync(process.env.REALM_FIDELITY_POINTS,'utf8'));
   const candidate=true; // all arms carry exact c75's restored actors
   const before=await Promise.all(tabs.map(t=>state(t)));
   checkParked(before);
   await send('Tracing.start',{categories:'devtools.timeline,blink.user_timing,disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.frame',transferMode:'ReturnAsStream'});
   await evalPage(first,"performance.mark('realm-accept-active-start')");
   let activeError=null;
   try{report.active=await activeFidelity({send,evalPage,target:first,dims,points,candidate})}
   catch(e){activeError=String(e);report.active={pass:false,error:activeError};}
   await evalPage(first,"performance.mark('realm-accept-active-stop')");
   let timer,completion;
   const complete=new Promise((resolve,reject)=>{traceComplete=resolve;timer=setTimeout(()=>reject(Error('Active trace completion timed out')),90000)});
   try{await Promise.all([send('Tracing.end'),complete.then(value=>completion=value)])}
   finally{clearTimeout(timer);traceComplete=null;}
   assert(completion?.stream);assert(completion.dataLossOccurred!==true);
   const handle=completion.stream, parts=[];
   while(true){const part=await send('IO.read',{handle});parts.push(part.base64Encoded?Buffer.from(part.data,'base64'):Buffer.from(part.data));if(part.eof)break;}
   await send('IO.close',{handle});
   const names=new Set(['AnimationFrame::Presentation','BeginFrame','DrawFrame','DroppedFrame','EventDispatch','RunTask','Commit','Layerize','Layout','UpdateLayoutTree','Paint','Decode Image','FunctionCall','RasterTask']);
   const events=JSON.parse(Buffer.concat(parts).toString('utf8')).traceEvents.filter(e=>names.has(e.name)||e.name?.startsWith('realm-accept-'));
   const raw=out.replace(/\.json$/,'')+'-active-trace.json';writeFileSync(raw,JSON.stringify({traceEvents:events}));report.active.trace=raw;
   const after=await Promise.all(tabs.map(t=>state(t)));
   checkUnchanged(before,after);report.active.parkedVerified=true;
   report.resumeBuildsAfterActive=await evalPage(first,'world.parkedCacheBuilds()');
   if(mode==='cost3m-hold')assert.deepEqual(report.resumeBuildsBefore,report.resumeBuildsAfterActive,'No delayed rebuild in active hold');
 }catch(e){report.active.pass=false;report.active.error=String(e);}
}finally{
 writeFileSync(out,JSON.stringify(report,null,2)+'\n');
 if(ws)ws.close();
 browser.kill();await sleep(500);
 try{rmSync(profile,{recursive:true,force:true})}catch{}
}
