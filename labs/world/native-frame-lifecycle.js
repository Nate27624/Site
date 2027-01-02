import {createNativeInputDeliveryProbe} from "./native-input-delivery.js";
// Source-only native lifecycle: no timer, context reallocation or draw on a hidden tab.
// Scheduler counters are CPU-side work/presentation submissions, not compositor FPS.
export function createVisibleGate(doc) {
  const waiting = new Set();
  let hiddenWaits = 0;
  const becameVisible = () => {
    if (doc.hidden) return;
    for (const resume of waiting) resume();
    waiting.clear();
  };
  doc.addEventListener("visibilitychange", becameVisible);
  return {
    async wait() {
      // Recheck after every async wake; visibility may change before continuation.
      while (doc.hidden) {
        hiddenWaits++;
        await new Promise(resolve => waiting.add(resolve));
      }
    },
    snapshot: () => ({ hiddenWaits, waiting: waiting.size })
  };
}

export function createNativeFrameScheduler({
  hidden, request, cancel, advance, draw, canAdvance, finishAdvance=null, preService=null, service=()=>{},hasWork=()=>false, onStop = () => {},
  onError = () => {}, profile = null, onCallback=null, now = () => performance.now(), stepMs = 1000 / 60, maxDelta = 50
}) {
  if (!(stepMs > 0 && maxDelta >= stepMs) || finishAdvance!==null&&typeof finishAdvance!=="function" || preService!==null&&typeof preService!=="function") throw Error("Invalid native frame clock or final-step capture");
  let raf = null, last = null, lastCallback = null, acc = 0, dirty = false, blocked = false;
  let generation = 0, requested = 0, callbacks = 0, simulated = 0,
    submitted = 0, parks = 0, maxStepsPerCallback = 0, rejectedCallbacks = 0, hiddenCallbacks = 0;
  function park() {
    // Invalidates a callback which was already queued when cancel was called.
    generation++;
    if (raf !== null) cancel(raf);
    raf = null; last = null; lastCallback = null; acc = 0; parks++;
  }
  function wake() {
    if (raf !== null || blocked || hidden() || (!dirty && !canAdvance() && !hasWork())) return;
    const token = generation;
    requested++;
    raf = request(ts => tick(ts, token));
  }
  function tick(ts, token) {
    if (hidden()) hiddenCallbacks++;
    if (token !== generation) { rejectedCallbacks++; return; }
    raf = null;
    if (blocked || hidden()) { park(); return; }
    callbacks++;onCallback?.(ts);
    const start = profile ? now() : 0;
    // The simulation clock intentionally resets when only the original DOM
    // guide needs a frame. Callback cadence must not reset with it.
    const gap = profile && lastCallback !== null ? ts - lastCallback : null;
    if(profile)lastCallback=ts;
    try {
      // Due UI acceptance before fixed-step capture; ordinary UI service
      // remains after world state. This lets accepted hover ownership reach
      // this callback's authoritative draw instead of dirtying a captured frame.
      if(preService)preService(now());
      const simulationStart=profile&&preService?now():start;
      if (last !== null) acc += Math.max(0, Math.min(maxDelta, ts - last));
      last = ts;
      let steps = 0;
      while (acc + 1e-9 >= stepMs && canAdvance()) {
        advance();
        acc = Math.max(0, acc - stepMs);
        dirty = true;
        simulated++; steps++;
      }
      maxStepsPerCallback = Math.max(maxStepsPerCallback, steps);
      // Optional presentation-owned capture, after every physics step has
      // run and before UI or draw consumes the final frame. Defaults unchanged.
      if(steps>0)finishAdvance?.();
      const simulationWork=profile?now()-simulationStart:0;
      // Original DOM guide shares this exact visible callback, even if the
      // reduced/static scene has no simulation work. No extra GPU draw needed.
      const uiDemand=profile?!!hasWork():false,serviceStart=profile?now():0;
      service(ts);
      const uiServiceWork=profile?now()-serviceStart+(simulationStart-start):0;
      // One submission, regardless of the number of fixed simulation steps.
      let drew = false,attempted=false,renderAttemptWork=0;
      if (dirty) {
        if (blocked || hidden()) { park(); return; }
        attempted=true;const drawStart=profile?now():0;
        drew = draw()!==false; if(drew)submitted++; dirty = false;
        if(profile)renderAttemptWork=now()-drawStart;
      }
      if (!canAdvance()) { last = null; acc = 0; onStop(); }
      const work=profile?now()-start:0;
      wake();
      if(profile){
        const idleAfter=raf===null;
        profile({gap,steps,drew,attempted,uiDemand,simulationWork,uiServiceWork,renderAttemptWork,work,idleAfter});
        // A later true-idle wake starts a new callback interval. UI-only
        // callbacks that keep the scheduler alive retain cadence continuity.
        if(idleAfter)lastCallback=null;
      }
    } catch (error) {
      blocked = true; park(); onError(error);
    }
  }
  return {
    wake, park,
    dirty() { dirty = true; wake(); },
    block() { blocked = true; park(); },
    unblock() { blocked = false; wake(); },
    // External guarded view commit consumed the pending full draw while parked.
    resumeAfterExternalDraw() { dirty = false; blocked = false; wake(); },
    // Optional owner defer: runtime canAdvance/draw remain gated; only
    // existing original UI frame demand may wake this shared callback.
    resumeServiceOnly() { dirty = false; blocked = false; wake(); },
    resetClock() { park(); },
    snapshot: () => ({
      requested, callbacks, simulated, submitted, parks, maxStepsPerCallback,
      rejectedCallbacks, hiddenCallbacks, pending: raf !== null, dirty, blocked
    })
  };
}

// Opt-in only. Bounded rolling samples of *JavaScript scheduling and draw
// submission*, never an inference about GPU presentation or physical scanout.
export function createNativeProfiler({now = () => performance.now(), initiallyHidden = false, limit = 2048} = {}) {
  if(!Number.isSafeInteger(limit)||limit<1||limit>10000)throw Error("Invalid native profiler capacity");
  const created=now(),inputDelivery=createNativeInputDeliveryProbe({limit:Math.min(limit,512)});
  let firstVisible=initiallyHidden?null:created, firstSubmission=null,lastSubmission=null,
    returnedAt=null, wasHidden=initiallyHidden, phase=0, samples=0, returnAttempts=0, returnCompleted=0, returnCanceled=0;
  let simulatedSteps=0,simulationCallbacks=0,uiDemandCallbacks=0,uiOnlyCallbacks=0,
    renderAttempts=0,successfulDrawCallbacks=0,callbacksWithoutDraw=0;
  const ring=()=>({values:[],next:0}),gaps=ring(),work=ring(),returnDelay=ring(),
    submissionGaps=ring(),uiOnlyGaps=ring(),simulationCpu=ring(),uiServiceCpu=ring(),renderAttemptCpu=ring();
  function push(buffer,value){
    if(!Number.isFinite(value)||value<0)return;
    // O(1) bounded ring, sort only when inspected/exported.
    buffer.values[buffer.next]=value;
    buffer.next=(buffer.next+1)%limit;
  }
  function distribution(buffer){
    const v=buffer.values.slice().sort((a,b)=>a-b);
    const quantile=p=>v.length?v[Math.max(0,Math.ceil(p*v.length)-1)]:null;
    return {count:v.length,p50:quantile(.50),p95:quantile(.95),p99:quantile(.99),worst:v.length?v.at(-1):null};
  }
  return {
    recordInput(category,event){return inputDelivery.record(category,event);},
    visibility(hidden){
      if(hidden){
        wasHidden=true;if(returnedAt!==null)returnCanceled++;
        returnedAt=null;lastSubmission=null;return;
      }
      if(firstVisible===null){firstVisible=now();wasHidden=false;return;}
      if(wasHidden){
        wasHidden=false;phase++;
        if(firstSubmission!==null){returnedAt=now();returnAttempts++;}
      }
    },
    submitted(){
      const t=now();
      if(firstSubmission===null)firstSubmission=t;
      if(lastSubmission!==null)push(submissionGaps,t-lastSubmission);
      lastSubmission=t;
      if(returnedAt!==null){push(returnDelay,t-returnedAt);returnedAt=null;returnCompleted++;}
    },
    record({gap,work:duration,steps=0,drew=false,attempted=false,uiDemand=false,simulationWork,uiServiceWork,renderAttemptWork,idleAfter=false}){
      samples++;simulatedSteps+=steps;
      if(steps>0)simulationCallbacks++;
      if(uiDemand)uiDemandCallbacks++;
      if(attempted)renderAttempts++;
      if(drew)successfulDrawCallbacks++;else callbacksWithoutDraw++;
      if(gap!==null)push(gaps,gap);
      if(uiDemand&&steps===0&&!attempted){uiOnlyCallbacks++;if(gap!==null)push(uiOnlyGaps,gap);}
      push(work,duration);push(simulationCpu,simulationWork);push(uiServiceCpu,uiServiceWork);
      if(attempted)push(renderAttemptCpu,renderAttemptWork);
      if(idleAfter)lastSubmission=null;
    },
    snapshot:()=>({
      scope:"JavaScript callback/service and successful CPU render submissions; no physical presentation, GPU timing or scanout",
      clockScope:"runtime monotonic clock; first-visible observed by runtime, not page-navigation time",
      submissionGapScope:"successful CPU submissions in continuous visible scheduler activity; intentional UI-only intervals may be included",
      phaseWorkScope:"CPU wall durations per callback; simulation checks, shared UI service, and attempted render submission",
      limit,phase,samples,returnsSeen:returnAttempts,returnAttempts,returnCompleted,returnCanceled,
      runtimeCreatedAtMs:created,runtimeFirstVisibleAtMs:firstVisible,firstSubmissionAtMs:firstSubmission,
      startupFromFirstVisibleMs:firstSubmission===null||firstVisible===null?null:firstSubmission-firstVisible,
      callbackGapMs:distribution(gaps),callbackWorkMs:distribution(work),
      successfulSubmissionGapMs:distribution(submissionGaps),uiOnlyCallbackGapMs:distribution(uiOnlyGaps),
      simulationPhaseCpuMs:distribution(simulationCpu),uiServiceCpuMs:distribution(uiServiceCpu),renderAttemptCpuMs:distribution(renderAttemptCpu),
      phaseCounts:{simulatedSteps,simulationCallbacks,uiDemandCallbacks,uiOnlyCallbacks,renderAttempts,successfulDrawCallbacks,callbacksWithoutDraw},
      inputDelivery:inputDelivery.snapshot(),
      returnToFirstSubmissionMs:distribution(returnDelay),pendingReturn:returnedAt!==null
    })
  };
}
