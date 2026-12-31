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
  hidden, request, cancel, advance, draw, canAdvance, service=()=>{},hasWork=()=>false, onStop = () => {},
  onError = () => {}, profile = null, now = () => performance.now(), stepMs = 1000 / 60, maxDelta = 50
}) {
  if (!(stepMs > 0 && maxDelta >= stepMs)) throw Error("Invalid native frame clock");
  let raf = null, last = null, acc = 0, dirty = false, blocked = false;
  let generation = 0, requested = 0, callbacks = 0, simulated = 0,
    submitted = 0, parks = 0, maxStepsPerCallback = 0, rejectedCallbacks = 0, hiddenCallbacks = 0;
  function park() {
    // Invalidates a callback which was already queued when cancel was called.
    generation++;
    if (raf !== null) cancel(raf);
    raf = null; last = null; acc = 0; parks++;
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
    callbacks++;
    const start = profile ? now() : 0, gap = last === null ? null : ts - last;
    try {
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
      // Original DOM guide shares this exact visible callback, even if the
      // reduced/static scene has no simulation work. No extra GPU draw needed.
      service(ts);
      // One submission, regardless of the number of fixed simulation steps.
      let drew = false;
      if (dirty) {
        if (blocked || hidden()) { park(); return; }
        drew = draw()!==false; if(drew)submitted++; dirty = false;
      }
      if (!canAdvance()) { last = null; acc = 0; onStop(); }
      if(profile)profile({gap, steps, drew, work:now()-start});
      wake();
    } catch (error) {
      blocked = true; park(); onError(error);
    }
  }
  return {
    wake, park,
    dirty() { dirty = true; wake(); },
    block() { blocked = true; park(); },
    unblock() { blocked = false; wake(); },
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
  const created=now();
  let firstVisible=initiallyHidden?null:created, firstSubmission=null,
    returnedAt=null, wasHidden=initiallyHidden, phase=0, samples=0, returnsSeen=0;
  const ring=()=>({values:[],next:0}),gaps=ring(),work=ring(),returnDelay=ring();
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
    visibility(hidden){
      if(hidden){wasHidden=true;returnedAt=null;return;}
      if(firstVisible===null){firstVisible=now();wasHidden=false;return;}
      if(wasHidden){
        wasHidden=false;phase++;
        if(firstSubmission!==null){returnedAt=now();returnsSeen++;}
      }
    },
    submitted(){
      const t=now();
      if(firstSubmission===null)firstSubmission=t;
      if(returnedAt!==null){push(returnDelay,t-returnedAt);returnedAt=null;}
    },
    record({gap,work:duration}){
      samples++;
      if(gap!==null)push(gaps,gap);
      push(work,duration);
    },
    snapshot:()=>({
      scope:"JavaScript scheduling and successful render submissions; no physical presentation or GPU timing",
      limit,phase,samples,returnsSeen,
      startupFromFirstVisibleMs:firstSubmission===null||firstVisible===null?null:firstSubmission-firstVisible,
      callbackGapMs:distribution(gaps),callbackWorkMs:distribution(work),returnToFirstSubmissionMs:distribution(returnDelay),
      pendingReturn:returnedAt!==null
    })
  };
}
