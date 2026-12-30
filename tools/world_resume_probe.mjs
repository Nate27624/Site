// Standalone page-owned signal for native tab reactivation. This function is
// serialized into Runtime.evaluate; it must not depend on module scope. The
// pre-existing world visibility handler queues its redraw first. One read-only
// observer RAF follows it; no synthetic events, image reads or lifecycle override.
export function installResumeProbe(windowFrames,g=globalThis){
  if(!Number.isInteger(windowFrames)||windowFrames<1||windowFrames>120)throw Error('Invalid resume window');
  const doc=g.document;
  if(!doc.hidden||!g.world?.parked)throw Error('Resume probe must arm in a parked tab');
  g.__realmResumeProbe?.stop();
  const canvas=doc.querySelector('canvas'),beforeFrames=g.world.frames;
  const record={visibilityAtMs:null,visibilityObserverHandlerAtMs:null,firstObserverRaf:null,firstReady:null,subsequent:[],aborted:false,complete:false,beforeFrames};
  let raf=0,started=false;
  function stop(){
    if(raf)g.cancelAnimationFrame(raf);
    raf=0;doc.removeEventListener('visibilitychange',changed);
  }
  function sample(timestamp){
    raf=0;
    if(doc.hidden){record.aborted=true;stop();return;}
    const item={timestamp,observedAtMs:g.performance.now(),worldFrames:g.world.frames,ready:canvas.hasAttribute('data-ready')&&g.world.parked===false};
    record.firstObserverRaf??=item;
    if(!record.firstReady){
      if(item.ready&&item.worldFrames>beforeFrames)record.firstReady=item;
    }else{
      record.subsequent.push(item);
      if(record.subsequent.length===windowFrames){record.complete=true;stop();return;}
    }
    raf=g.requestAnimationFrame(sample);
  }
  function changed(event){
    if(doc.hidden){
      if(started){record.aborted=true;stop();}
      return;
    }
    if(started)return;
    started=true;
    // Browser event timestamp shares the page monotonic origin, unlike a
    // late listener's now(). Preserve earlier world visibility-handler work.
    const handler=g.performance.now();
    const eventTime=event.timeStamp;
    if(!Number.isFinite(eventTime)||eventTime<0||eventTime>handler){record.aborted=true;stop();return;}
    record.visibilityAtMs=eventTime;record.visibilityObserverHandlerAtMs=handler;
    raf=g.requestAnimationFrame(sample);
  }
  doc.addEventListener('visibilitychange',changed);
  // Only this plain data object is copied by CDP. No background polling or work.
  g.__realmResumeProbe={record,stop};
  return true;
}
export function summarizeResumeProbe(record,expected){
  if(!record?.complete||record.aborted||record.subsequent.length!==expected||!record.firstReady||!record.firstObserverRaf||!Number.isFinite(record.visibilityAtMs))
    throw Error('Incomplete foreground resume probe');
  const samples=[record.firstReady,...record.subsequent];
  const gaps=[],observedGaps=[],frameAdvances=[];
  for(let i=1;i<samples.length;i++){
    const a=samples[i-1],b=samples[i];
    if(!a.ready||!b.ready||!Number.isFinite(b.timestamp)||b.timestamp<=a.timestamp||b.observedAtMs<a.observedAtMs||b.worldFrames<=a.worldFrames)throw Error('Resume frame stream invalid');
    gaps.push(b.timestamp-a.timestamp);observedGaps.push(b.observedAtMs-a.observedAtMs);frameAdvances.push(b.worldFrames-a.worldFrames);
  }
  const summarize=values=>{
    const a=values.slice().sort((a,b)=>a-b),p=q=>a[Math.ceil(q*a.length)-1];
    return {p50Ms:p(.5),p95Ms:p(.95),p99Ms:p(.99),worstMs:a.at(-1)};
  };
  return {visibilityToObserverHandlerMs:record.visibilityObserverHandlerAtMs-record.visibilityAtMs,
    visibilityToObserverRafMs:record.firstObserverRaf.observedAtMs-record.visibilityAtMs,
    visibilityToReadyObserverMs:record.firstReady.observedAtMs-record.visibilityAtMs,
    firstReadyWorldFrames:record.firstReady.worldFrames-record.beforeFrames,
    callbackGap:summarize(gaps),completionObservationGap:summarize(observedGaps),gapsMs:gaps,observedGapsMs:observedGaps,worldFrameAdvances:frameAdvances,raw:record};
}
