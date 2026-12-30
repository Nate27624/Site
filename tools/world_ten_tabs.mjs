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
import {depthProbeWorkload} from './world_depth_probe_workload.mjs';
import {attributeReturn} from './world_lifecycle_attribution.mjs';
const url=new URL(process.argv[2]);
assert.equal(url.hostname,'127.0.0.1');
const out=process.argv[3]??'world-ten-tabs.json';
const qualificationName=process.env.REALM_TEN_TAB_PROFILE??'short';
const qualifications=JSON.parse(readFileSync(new URL('./world_tab_profiles.json',import.meta.url),'utf8'));
assert(Object.hasOwn(qualifications,qualificationName),'Unknown ten-tab qualification profile');
const qualification=qualifications[qualificationName];
const lifecycleAttribution=process.env.REALM_LIFECYCLE_ATTRIBUTION==='1';
const parkedPlateDiagnostic=process.env.REALM_PARKED_PLATE_DIAGNOSTIC==='1';
const parkedPlateLimit=url.searchParams.get("retain-parked-plates")==="3m"?3000000:0;
if(parkedPlateDiagnostic){
 assert(lifecycleAttribution,"Retention trial requires exact native lifecycle attribution");
 assert.equal(url.searchParams.get("parked-cache-probe"),"1","Use identical opt-in cache telemetry in both arms");
}

if(lifecycleAttribution){
 assert.equal(url.searchParams.get('measure'),'1','Lifecycle attribution requires the opt-in in-site profiler');
 assert.equal(qualificationName,'long-warm','Use the actual ten-tab return sequence, not an isolated focus shim');
}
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
 qualificationProfile:qualificationName,workloadKind:depthSweep?'native-depth-probe-sweep':'standard',
 ...(lifecycleAttribution?{lifecycleAttribution:{scope:'Diagnostic only; in-site profiling is enabled. Actual CDP activation, page-clock synchronous draw, and host polling are distinct from physical presentation.',clockProbesPerSide:3}}:{}),
 ...(depthSweep?{depthProbeWorkload:{sha256:depthSweep.sha,centers:depthSweep.centers,depthEnabled:!url.searchParams.has('no-extra-depth'),depthCompositeCacheEnabled:!url.searchParams.has('no-depth-composite-cache'),viewport:dims,stageHashes:depthStageHashes}}:{}),
 ...(parkedPlateDiagnostic?{parkedPlateDiagnostic:{limitPixelsPerHiddenTab:parkedPlateLimit,
 memoryMeaning:"Immutable ImageBitmap logical pixels ×4 is RGBA-equivalent memory proxy only, not RSS/GPU allocation.",
 returnFrames:"Already-observed first up-to-eight real RAF samples after visibility; no added dwell or additional probes in timed activation."}}:{}),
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
 let next=0;const waiting=new Map();let traceComplete;
 const traceEnabled=process.env.REALM_PRESENTATION_TRACE==="1";
 const requestCounts=new Map();
 ws.onmessage=({data})=>{
   const m=JSON.parse(data);
   if(parkedPlateDiagnostic&&m.method==="Network.requestWillBeSent"&&m.sessionId){
     requestCounts.set(m.sessionId,(requestCounts.get(m.sessionId)??0)+1);
   }
   if(m.method==="Tracing.tracingComplete"&&traceComplete)traceComplete(m.params);
   const cb=waiting.get(m.id);if(cb){waiting.delete(m.id);cb(m)}
 };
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
 // Only outside the original timed activation/poll loop. Network request
 // counts come from existing CDP messages, not extra per-frame page probes.
 const plateExpression=detail=>`(()=>{const w=world;return {cache:w.cachedPlates,limit:w.parkedPlateLimit??0,parked:w.parkedPlateCache??null,
   ${detail?"builds:w.parkedCacheBuilds?.()??[],frames:w.parkedReturnFrames?.()??[],":""}
 }})()`;
 const withNetwork=(t,plate)=>({...plate,networkRequests:requestCounts.get(t.sessionId)??0});
 async function plateState(t,detail=false){return withNetwork(t,await evalPage(t,plateExpression(detail)));}

 async function state(t,heap=false){
   const s=await evalPage(t,`(()=>{const c=document.querySelector('canvas'),w=window.world;return {hidden:document.hidden,boot:c?.dataset.boot??null,ready:!!c?.hasAttribute('data-ready'),canvases:document.querySelectorAll('canvas').length,backing:c?c.width*c.height:0,frames:w?.frames??0,clock:w?.time??0,parked:w?.parked??false,hits:w?.hits??0,lights:w?.lights??0,moves:w?.moves??0,dimensions:[innerWidth,innerHeight,devicePixelRatio],depthProbe:w?.depthProbe??null,depthMask:w?.depthOcclusion?.()??null}})()`);
   if(heap){assert.deepEqual(s.dimensions,dims);s.heap=await send('Runtime.getHeapUsage',{},t.sessionId);if(parkedPlateDiagnostic)s.plateCache=await plateState(t);}
   return s;
 }
 async function create(background){
   const {targetId}=await send('Target.createTarget',{url:'about:blank',background,newWindow:false});
   const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
   await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor,mobile:false},sessionId);
   if(parkedPlateDiagnostic)await send('Network.enable',{},sessionId);
   return {targetId,sessionId};
 }
 async function activate(t){await send('Target.activateTarget',{targetId:t.targetId})}
 async function probePageClock(t){
   const probes=[];
   for(let i=0;i<3;i++){
      const hostStartMs=performance.now();
      const pageMs=await evalPage(t,'performance.now()');
      const hostEndMs=performance.now();
      probes.push({hostStartMs,pageMs,hostEndMs});
   }
   return probes;
 }
 async function nav(t){await send('Page.navigate',{url:url.href},t.sessionId)}
 async function waitFor(fn,label){
    for(let i=0;i<400;i++){const r=await fn();if(r)return r;await sleep(150)}
    throw Error('Timed out: '+label);
 }
 const tabs=[await create(false)];
 const first=tabs[0];
 await activate(first);const initialNavStart=performance.now();await nav(first);
 await waitFor(async()=>{const s=await state(first);return s.ready&&!s.hidden&&s.frames>3},'first ready');
 if(parkedPlateDiagnostic)report.parkedPlateDiagnostic.coldStartup={hostNavigationToReadyMs:performance.now()-initialNavStart,plate:await plateState(first,true),lifecycle:await evalPage(first,'world.lifecycleProfile()')};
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
       assert.equal(s.hidden,i!==foreground);
       assert(s.frames>2);
       if(i===foreground)assert(s.ready&&!s.parked&&s.backing>1);
       else{
         assert(s.parked&&s.backing===1);
         if(parkedPlateDiagnostic&&s.plateCache){
           const c=s.plateCache;
           assert.equal(c.limit,parkedPlateLimit);
           assert(c.cache.pixels<=parkedPlateLimit,"Hidden immutable pixels exceed budget");
           if(parkedPlateLimit){
             assert(c.cache.pixels>0&&c.cache.count>0,"No actual opt-in retention at unchanged viewport");
             assert.equal(c.parked?.pixels,c.cache.pixels);
             assert.equal(c.parked?.count,c.cache.count);
             assert.equal(c.parked.retained.reduce((n,x)=>n+x.pixels,0),c.cache.pixels);
           }else assert.equal(c.cache.pixels,0);
         }
       }
    }
 }
 function checkUnchanged(before,after,foreground=0){
    checkParked(before,foreground);checkParked(after,foreground);
    for(let i=0;i<tabs.length;i++)if(i!==foreground){
       assert.equal(before[i].frames,after[i].frames);
       assert.equal(before[i].clock,after[i].clock);
       if(parkedPlateDiagnostic){
         assert.deepEqual(before[i].plateCache,after[i].plateCache,"Parked cache or request inventory changed while hidden");
       }
    }
    assert(after[foreground].frames>before[foreground].frames,'Foreground stopped rendering');
 }
 const parkedMemory=states=>{
   const pixels=states.filter(s=>s.hidden).reduce((n,s)=>n+s.plateCache.cache.pixels,0);
   return {pixels,rgbaEquivalentBytes:pixels*4,rgbaEquivalentMiB:pixels*4/1048576};
 };
 checkParked(report.loaded);
 if(parkedPlateDiagnostic)report.parkedPlateDiagnostic.loadedMemory=parkedMemory(report.loaded);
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
    if(parkedPlateDiagnostic)report.parkedPlateDiagnostic.afterDwellMemory=parkedMemory(after);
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
       const clockBefore=lifecycleAttribution?await probePageClock(target):null;
       const beforeEvidence=lifecycleAttribution?await evalPage(target,parkedPlateDiagnostic?
          `({generation:world.lifecycleProfile().generation,plate:${plateExpression(true)}})`:'({generation:world.lifecycleProfile().generation})'):null;
       const generationBefore=beforeEvidence?.generation??null;
       const plateBefore=parkedPlateDiagnostic?withNetwork(target,beforeEvidence.plate):null;
       if(plateBefore){assert.equal(plateBefore.limit,parkedPlateLimit);assert(plateBefore.cache.pixels<=parkedPlateLimit);}

       const start=performance.now();
       await activate(target);
       const ack=lifecycleAttribution?performance.now():null;
       let resumed,pollCount=0,lastPollStartMs=null,lastPollEndMs=null;
       // Poll at short intervals; do not dwell between transitions. Require a
       // new world render so the baseline's eager data-ready is not sufficient.
       while(performance.now()-start<10000){
          if(lifecycleAttribution)lastPollStartMs=performance.now();
          const s=await state(target);
          if(lifecycleAttribution){pollCount++;lastPollEndMs=performance.now();}
          if(!s.hidden&&!s.parked&&s.ready&&s.backing>1&&s.frames>before.frames){resumed=s;break;}
          await sleep(10);
       }
       const observedReadyAt=performance.now(),observedReadyMs=observedReadyAt-start;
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
       // Tabs unrelated to this activation must not render or advance clocks.
       for(let i=0;i<tabs.length;i++)if(i!==index&&i!==previousIndex){
          assert.equal(previous[i].frames,settled[i].frames);
          assert.equal(previous[i].clock,settled[i].clock);
       }
       record.visibilityVerified=true;
       if(lifecycleAttribution){
          // Calibration after parking cannot alter the already measured ready
          // or parking times. No extra page probes run during actual activation.
          const clockAfter=await probePageClock(target);
          const afterEvidence=await evalPage(target,parkedPlateDiagnostic?
            `({lifecycle:world.lifecycleProfile(),plate:${plateExpression(true)}})`:'({lifecycle:world.lifecycleProfile()})');
          const lifecycle=afterEvidence.lifecycle;
          const row=lifecycle.records.find(r=>r.generation===generationBefore+1);
          assert(row&&lifecycle.generation===generationBefore+1,'Missing or stale resume generation');
          assert(row.frame>before.frames&&row.frame<=resumed.frames,'Attributed draw not the newly observed frame');
          record.lifecycle=attributeReturn(row,{hostActivationStartMs:start,hostActivationAckMs:ack,
            hostObservedReadyMs:observedReadyAt,clockProbes:[...clockBefore,...clockAfter]});
          record.lifecycle.pollCount=pollCount;
          record.lifecycle.lastPollStartMs=lastPollStartMs;record.lifecycle.lastPollEndMs=lastPollEndMs;
          record.lifecycle.targetOrdinal=index;
          if(parkedPlateDiagnostic){
            const plateAfter=withNetwork(target,afterEvidence.plate);
            const attempts=plateAfter.builds.filter(x=>x.atMs>=row.renderStartMs&&x.atMs<=row.drawCompletedMs);
            const frames=plateAfter.frames;
            assert(frames.length>0&&frames[0].frame===row.frame,"First retained diagnostic frame is not this lifecycle generation");
            assert(attempts.length===row.cacheBuildAttempts,"Unattributed cache build attempts on returned draw");
            assert.equal(plateBefore.networkRequests,plateAfter.networkRequests,"Unexpected additional network requests on warm tab return");
            record.plateCache={before:plateBefore.cache,retained:plateBefore.parked,after:plateAfter.cache,attempts,
              nextFrames:frames,gapsMs:frames.slice(1).map((f,i)=>f.rafMs-frames[i].rafMs)};
          }
       }
       previousIndex=index;previous=settled;
    }
    assert.equal(previousIndex,0);
    report.rapidSwitchFinal=await Promise.all(tabs.map(t=>state(t,true)));
    checkParked(report.rapidSwitchFinal);
    if(parkedPlateDiagnostic)report.parkedPlateDiagnostic.finalMemory=parkedMemory(report.rapidSwitchFinal);
 }
 report.processSnapshots.final=await diagnostic('SystemInfo.getProcessInfo');
 report.passes=true;
}finally{
 writeFileSync(out,JSON.stringify(report,null,2)+'\n');
 if(ws)ws.close();
 browser.kill();await sleep(500);
 try{rmSync(profile,{recursive:true,force:true})}catch{}
}
