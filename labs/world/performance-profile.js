// Opt-in, local-only measurement of the direct-world RAF/update/render path.
const SLOT_MS = 1000 / 60;
function series(capacity) {
  const data = new Float64Array(capacity);
  let count = 0, next = 0;
  return {
    add(value) {
      if (!Number.isFinite(value) || value < 0) return;
      data[next] = value;
      next = (next + 1) % capacity;
      count++;
    },
    reset() { count = next = 0; },
    values() {
      const size = Math.min(count, capacity);
      return Array.from({ length: size }, (_, i) => data[(next - size + i + capacity) % capacity]);
    },
    count: () => count,
  };
}
const round = n => Math.round(n * 1000) / 1000;
export function summarize(samples) {
  if (!samples.length) return { count: 0, meanMs: null, p50Ms: null, p95Ms: null, p99Ms: null, worstMs: null };
  const sorted = [...samples].sort((a, b) => a - b);
  const percentile = p => round(sorted[Math.ceil(sorted.length * p) - 1]);
  return {
    count: sorted.length,
    meanMs: round(sorted.reduce((sum, value) => sum + value, 0) / sorted.length),
    p50Ms: percentile(.5), p95Ms: percentile(.95), p99Ms: percentile(.99),
    worstMs: round(sorted.at(-1)),
  };
}

// All sampling storage is bounded; sorting / serializing happens on request, never inside RAF.
export function createFrameProfile({ now = () => performance.now(), hidden = false, capacity = 3600 } = {}) {
  if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 7200) throw new Error("Invalid profile sample capacity");
  const gaps = series(capacity), work = series(capacity), resumes = series(64);
  const stageSeries={queue:series(capacity),render:series(capacity),cacheBuild:series(capacity)};
  const tails=[],interactions=[],pending=new Map(),awaitingOpenFrame=new Map();
  // Only live during a visible transition while this opt-in profiler records.
  // Raw values share the document performance.now clock; never infer scanout.
  const lifecycleRecords=[];
  let activeResume=null,resumeGeneration=0,lifecycleCount=0,imageDecodesInFlight=0;
  let hiddenAtMs=null,lastSuccessfulReadyMs=null,lastReadyFrame=null;
  const lifecycleLimit=64;
  function finishLifecycle(status,at=now()) {
    if(!activeResume)return;
    const row=activeResume;activeResume=null;
    row.status=status;
    row.finishedMs=at;
    lifecycleCount++;
    if(lifecycleRecords.length===lifecycleLimit)lifecycleRecords.shift();
    lifecycleRecords.push(row);
  }
  function beginLifecycle(at,cause) {
    if(!recording||activeResume)return;
    activeResume={generation:++resumeGeneration,kind:firstRenderMs===null?"startup":"return",
      cause,triggerMs:at,visibilityHandlerMs:cause==="visibilitychange"?at:null,status:"pending",runtimeStartMs:null,rafStartMs:null,
      hiddenAtMs,parkedVisibilityDurationMs:hiddenAtMs===null?null:Math.max(0,at-hiddenAtMs),
      previousSuccessfulReadyMs:lastSuccessfulReadyMs,previousReadyFrame:lastReadyFrame,
      renderStartMs:null,drawCompletedMs:null,readyMs:null,frame:null,
      resizeAttempts:0,resizeChanges:0,resizeFirstStartMs:null,resizeLastEndMs:null,resizeTotalMs:0,
      imageDecodeInFlightAtTrigger:imageDecodesInFlight,imageDecodeInFlightAtVisibility:cause==="visibilitychange"?imageDecodesInFlight:null,imageDecodeStarts:0,imageDecodeCompletions:0,
      imageDecodeFailures:0,imageDecodeCompletedInclusiveMs:0,cacheBuildAttempts:0,cacheBuildInclusiveMs:0};
  }
  function resumeMark(name,at) {
    if(!activeResume||activeResume[name]!==null||!["runtimeStartMs","rafStartMs"].includes(name))return;
    activeResume[name]=at??now();
  }
  function resumeResizeStart() {
    if(!activeResume)return null;
    const at=now();
    activeResume.resizeAttempts++;
    if(activeResume.resizeFirstStartMs===null)activeResume.resizeFirstStartMs=at;
    return {generation:activeResume.generation,at};
  }
  function resumeResizeEnd(token,changed) {
    if(!token||activeResume?.generation!==token.generation)return;
    const at=now();
    if(changed)activeResume.resizeChanges++;
    activeResume.resizeTotalMs+=Math.max(0,at-token.at);
    activeResume.resizeLastEndMs=at;
  }
  function imageDecodeStart() {
    imageDecodesInFlight++;
    if(activeResume)activeResume.imageDecodeStarts++;
    return now();
  }
  function imageDecodeEnd(at,failed=false) {
    if(!Number.isFinite(at))return;
    imageDecodesInFlight=Math.max(0,imageDecodesInFlight-1);
    if(activeResume){
      activeResume.imageDecodeCompletions++;
      if(failed)activeResume.imageDecodeFailures++;
      activeResume.imageDecodeCompletedInclusiveMs+=Math.max(0,now()-at);
    }
  }
  function resumePaintStart() {
    if(!activeResume||activeResume.renderStartMs!==null)return null;
    activeResume.renderStartMs=now();
    return activeResume.generation;
  }
  function resumePaintEnd(generation) {
    if(generation===null||generation===undefined||activeResume?.generation!==generation)return;
    activeResume.drawCompletedMs=now();
  }
  function resumeReady(generation,frame) {
    if(suspended)return;
    if(generation!==null&&generation!==undefined&&activeResume?.generation!==generation)return;
    if(activeResume&&(activeResume.generation!==generation||activeResume.drawCompletedMs===null))return;
    const at=now();
    lastSuccessfulReadyMs=at;lastReadyFrame=frame;
    if(activeResume){
      activeResume.readyMs=at;activeResume.frame=frame;
      finishLifecycle("ready",at);
    }
  }
  function lifecycleReport() {
    return {clock:"Document performance.now() milliseconds (not host clock or display presentation).",
      caveat:"A ready record follows successful synchronous world render; actual compositor presentation is not measured. Initial-visible triggerMs is profiler creation; visibilityHandlerMs is only an actual visibilitychange. Inclusive resize/cache/decode durations may overlap other stages and each other; only explicit Image.decode requests are counted, not browser lazy/GPU decoding.",
      generation:resumeGeneration,totalCount:lifecycleCount,lastSuccessfulReadyMs,lastReadyFrame,hiddenAtMs,droppedOldest:lifecycleCount-lifecycleRecords.length,
      records:lifecycleRecords.map(row=>({...row})),pending:activeResume?{...activeResume}:null};
  }
  let priorValid=false,priorWork=0,priorQueue=null,priorRender=null,priorCache=0,priorAttempts=0,cacheMs=0,cacheAttempts=0;
  const push=(a,v)=>{if(a.length===128)a.shift();a.push(v)};
  function beginFrame(){cacheMs=cacheAttempts=0}
  function cacheBuild(ms){if(recording&&!suspended&&Number.isFinite(ms)&&ms>=0){cacheMs+=ms;cacheAttempts++;
    if(activeResume){activeResume.cacheBuildAttempts++;activeResume.cacheBuildInclusiveMs+=ms;}}}
  function openRequest(name,inputTimestamp,mode){
    if(!recording||suspended||!['dailyDive','mailbox'].includes(name))return;
    const at=now();
    pending.set(name,{name,mode,requestMs:at,inputMs:Number.isFinite(inputTimestamp)&&inputTimestamp>=0&&inputTimestamp<=at?inputTimestamp:null});
  }
  function opened(name){
    if(!recording||suspended||!['dailyDive','mailbox'].includes(name))return;
    const at=now(),r=pending.get(name)||{name,mode:'unattributed',requestMs:null,inputMs:null};
    pending.delete(name);awaitingOpenFrame.set(name,{...r,openMs:at});
  }
  function clearTransient(){priorValid=false;pending.clear();awaitingOpenFrame.clear();beginFrame()}
  const startup = {};
  const moduleStart = now();
  startup.moduleStartMs = round(moduleStart);
  hiddenAtMs=hidden?moduleStart:null;
  let recording = true, since = moduleStart, last = null, visible = hidden ? null : moduleStart,
    visibleTotal = 0, firstVisible = visible, awaitingRender = visible, suspended = hidden,
    callbackCount = 0, visibilityChanges = 0, firstRenderMs = null;
  if(!hidden)beginLifecycle(moduleStart,"initial-visible");
  function stopVisible(at) {
    if (visible !== null) visibleTotal += Math.max(0, at - visible);
    visible = null;
  }
  function visibility(isHidden, at = now()) {
    if (suspended === isHidden) return;
    suspended = isHidden;
    visibilityChanges++;
    last = null;clearTransient();
    if (isHidden) { hiddenAtMs=at;stopVisible(at); awaitingRender = null; finishLifecycle("hidden",at); }
    else {
      if (firstVisible === null) firstVisible = at;
      awaitingRender = at;
      if (recording) visible = at;
      beginLifecycle(at,"visibilitychange");
      hiddenAtMs=null;
    }
  }
  function mark(name, at = now()) {
    if (!(name in startup)) startup[name] = round(at);
  }
  function frame(timestamp, began, completed, stages=null) {
    if (!Number.isFinite(timestamp) || !Number.isFinite(began) || !Number.isFinite(completed)
        || completed < began || suspended) return;
    if (firstRenderMs === null) {
      firstRenderMs = completed;
      mark("firstRafRenderCompleteMs", completed);
    }
    if (awaitingRender !== null) {
      if (recording && firstVisible !== awaitingRender) resumes.add(completed - awaitingRender);
      awaitingRender = null;
    }
    if (!recording) return;
    const gap=last!==null&&timestamp>last?timestamp-last:null;
    if(gap!==null){
      gaps.add(gap);
      if(gap>25)push(tails,{callbackGapMs:round(gap),previousFrame:priorValid?{workMs:round(priorWork),queueMs:priorQueue===null?null:round(priorQueue),renderMs:priorRender===null?null:round(priorRender),cacheBuildMs:round(priorCache),cacheBuildAttempts:priorAttempts}:null});
    }
    last=timestamp;work.add(completed-began);callbackCount++;
    if(stages){stageSeries.queue.add(stages.queue);stageSeries.render.add(stages.render);stageSeries.cacheBuild.add(cacheMs)}
    priorValid=true;priorWork=completed-began;priorQueue=stages?.queue??null;priorRender=stages?.render??null;priorCache=cacheMs;priorAttempts=cacheAttempts;
    if(awaitingOpenFrame.size)for(const [name,r] of awaitingOpenFrame){
      if(completed>=r.openMs){
        push(interactions,{name,mode:r.mode,inputToOpenRequestMs:r.inputMs===null||r.requestMs===null?null:round(r.requestMs-r.inputMs),openRequestToCompleteMs:r.requestMs===null?null:round(r.openMs-r.requestMs),openCompleteToNextRenderMs:round(completed-r.openMs),inputToNextRenderMs:r.inputMs===null?null:round(completed-r.inputMs)});
        awaitingOpenFrame.delete(name);
      }
    }
  }
  function pause(at = now()) {
    if (!recording) return;
    recording = false;
    finishLifecycle("paused",at);
    stopVisible(at);
    last = null;clearTransient();
  }
  function resume(at = now()) {
    if (recording) return;
    recording = true;
    last = null;clearTransient();
    if (!suspended) visible = at;
  }
  function reset(at = now()) {
    gaps.reset(); work.reset(); resumes.reset();
    activeResume=null;lifecycleRecords.length=0;lifecycleCount=0;
    for(const values of Object.values(stageSeries))values.reset();tails.length=interactions.length=0;clearTransient();
    last = null; callbackCount = visibilityChanges = visibleTotal = 0;
    since = at; visible = recording && !suspended ? at : null;
  }
  function report(at = now()) {
    const gapSamples = gaps.values(), workSamples = work.values(), resumeSamples = resumes.values();
    const gapStats = summarize(gapSamples);
    return {
      recording, hidden: suspended, visibilityChanges,
      sessionAgeMs: round(Math.max(0, at - since)),
      recordedVisibleMs: round(visibleTotal + (visible === null ? 0 : Math.max(0, at - visible))),
      sampleCapacity: capacity,
      callbackCount,
      attribution:{caveat:'Previous callback synchronous work is not proof of causation. Cache attempts are inclusive within render; next render is CPU completion, not visual presentation. Hover may include deliberate dwell.',stages:Object.fromEntries(Object.entries(stageSeries).map(([k,v])=>[k,summarize(v.values())])),longGaps:tails.slice(),interactions:interactions.slice()},
      callbackGap: { ...gapStats, totalCount: gaps.count(), droppedOldest: gaps.count() - gapSamples.length,
        meanCallbackHz: gapStats.meanMs > 0 ? round(1000 / gapStats.meanMs) : null,
        medianCallbackHz: gapStats.p50Ms > 0 ? round(1000 / gapStats.p50Ms) : null,
        gapsOver25Ms: gapSamples.filter(g => g > SLOT_MS * 1.5).length,
        estimatedMissed60HzSlots: gapSamples.reduce((n, g) => n + Math.max(0, Math.round(g / SLOT_MS) - 1), 0) },
      frameWork: { ...summarize(workSamples), totalCount: work.count(), droppedOldest: work.count() - workSamples.length },
      returnToFirstRafRender: { ...summarize(resumeSamples), totalCount: resumes.count() },
      lifecycle: lifecycleReport(),
      startup: { ...startup, firstVisibleMs: firstVisible === null ? null : round(firstVisible),
        firstVisibleToRafRenderMs: firstRenderMs === null || firstVisible === null ? null : round(firstRenderMs - firstVisible) },
      // Raw bounded samples in order for reproducible external calculations.
      raw: { callbackGapMs: gapSamples.map(round), frameWorkMs: workSamples.map(round),
        returnToFirstRafRenderMs: resumeSamples.map(round) },
    };
  }
  return { frame, mark, visibility, pause, resume, reset, report, beginFrame,cacheBuild,openRequest,opened,
    resumeMark,resumeResizeStart,resumeResizeEnd,imageDecodeStart,imageDecodeEnd,resumePaintStart,
    resumePaintEnd,resumeReady,lifecycleReport,cancelLifecycle:status=>{if(activeResume)finishLifecycle(status)},
    isRecording: () => recording };
}

function appendText(parent, tag, value) {
  const el = parent.ownerDocument.createElement(tag);
  el.textContent = value;
  parent.append(el);
  return el;
}
function metadata(doc, canvas, getWorld) {
  const meta = name => doc.querySelector('meta[name="' + name + '"]')?.content || null;
  const view = doc.defaultView, world = getWorld() || {};
  return {
    build: meta("realm-build") || "unstamped",
    assetSet: meta("realm-asset-set") || "unstamped",
    urlPath: view.location.pathname,
    viewportCSS: [view.innerWidth, view.innerHeight],
    devicePixelRatio: view.devicePixelRatio,
    backing: [canvas.width, canvas.height],
    effectiveBackingScale: [canvas.width / Math.max(1, view.innerWidth), canvas.height / Math.max(1, view.innerHeight)],
    visibilityState: doc.visibilityState,
    parked: world.parked ?? null,
    sceneFrames: world.frames ?? null,
    trustedMoves: world.moves ?? null,
    suspendCount: world.suspends ?? null,
    userAgent: view.navigator.userAgent,
    reducedMotion: view.matchMedia("(prefers-reduced-motion: reduce)").matches,
  };
}
const LABEL = "Callback cadence and synchronous frame work are browser-side proxies, not compositor presentation or physical display FPS.";

export function mountWorldProfiler({ enabled, canvas, doc = document, getWorld = () => globalThis.world } = {}) {
  if (!enabled) return null;
  const view = doc.defaultView;
  const profiler = createFrameProfile({ now: () => view.performance.now(), hidden: doc.hidden });
  doc.addEventListener("visibilitychange", () => profiler.visibility(doc.hidden));
  const root = doc.createElement("details");
  root.id = "realm-performance";
  root.style.cssText = [
    "position:fixed", "z-index:2147483000", "right:12px", "bottom:12px",
    "max-width:min(480px,calc(100% - 24px))", "max-height:calc(100% - 24px)", "overflow:auto",
    "padding:8px 12px", "box-sizing:border-box", "background:#142333", "color:#f5f4e8",
    "border:1px solid #819aa9", "border-radius:8px", "font:13px/1.45 system-ui,sans-serif",
    "cursor:auto", "pointer-events:auto", "color-scheme:dark",
  ].join(";");
  // The panel owns keyboard events so its buttons don't steer or scatter petals.
  root.addEventListener("keydown", e => e.stopPropagation());
  root.addEventListener("keyup", e => e.stopPropagation());
  appendText(root, "summary", "Performance capture — recording").style.cursor = "pointer";
  const blurb = appendText(root, "p", "Use the world normally, switch among your tabs, then pause and copy or download the report. " + LABEL + " Nothing is uploaded automatically.");
  blurb.style.maxWidth = "48ch";
  const out = appendText(root, "pre", "Select Refresh after using the world.");
  out.style.cssText = "white-space:pre-wrap;overflow-wrap:anywhere;margin:8px 0;max-height:30vh;overflow:auto";
  const controls = doc.createElement("div");
  controls.style.cssText = "display:flex;flex-wrap:wrap;gap:6px";
  root.append(controls);
  const status = appendText(root, "p", "");
  status.setAttribute("role", "status");
  status.style.margin = "6px 0 0";
  const button = (name, click) => {
    const b = appendText(controls, "button", name);
    b.type = "button";
    b.style.cssText = "font:inherit;padding:6px 8px;cursor:pointer";
    b.addEventListener("click", click);
    return b;
  };
  function snapshot() {
    return {
      schema: "personal-realm-world-profile/v1",
      caveat: LABEL,
      clock: "Raw RAF timestamps and synchronous performance.now() before/after update + render; excludes hidden periods, uses latest bounded samples. 60 Hz missed slots are estimates.",
      context: metadata(doc, canvas, getWorld),
      ...profiler.report(),
    };
  }
  function refresh() {
    const s = snapshot(), g = s.callbackGap, w = s.frameWork, r = s.returnToFirstRafRender;
    const lifecycleReturns=s.lifecycle.records.filter(v=>v.status==="ready"&&v.kind==="return");
    const show = value => value === null ? "—" : value;
    const timings = v => `p50 ${show(v.p50Ms)} · p95 ${show(v.p95Ms)} · p99 ${show(v.p99Ms)} · worst ${show(v.worstMs)} ms`;
    out.textContent = [
      `Callback cadence (mean): ${show(g.meanCallbackHz)} callbacks/s`,
      `Gap: ${timings(g)}`, `Frame work: ${timings(w)}`,
      `Missed 60 Hz slots (estimate): ${g.estimatedMissed60HzSlots}`,
      `Return to render: ${timings(r)}`, `First visible to render: ${show(s.startup.firstVisibleToRafRenderMs)} ms`,
      `Visibility to completed return draw: ${timings(summarize(lifecycleReturns.map(v=>v.drawCompletedMs-v.visibilityHandlerMs)))}`,
      `Samples: ${g.count} / ${g.totalCount} gaps; ${s.recordedVisibleMs} ms visible capture`,
      `Backing: ${s.context.backing.join(" × ")}; DPR ${s.context.devicePixelRatio}`,
      `Build: ${s.context.build}`,
    ].join("\n");
  }
  button("Refresh", refresh);
  const toggle = button("Pause", () => {
    if (profiler.isRecording()) profiler.pause(); else profiler.resume();
    toggle.textContent = profiler.isRecording() ? "Pause" : "Resume";
    root.querySelector("summary").textContent = "Performance capture — " + (profiler.isRecording() ? "recording" : "paused");
    refresh();
  });
  button("Reset", () => { profiler.reset(); refresh(); status.textContent = "Samples cleared."; });
  button("Copy JSON", async () => {
    try {
      await view.navigator.clipboard.writeText(JSON.stringify(snapshot(), null, 2));
      status.textContent = "Report copied.";
    } catch {
      status.textContent = "Clipboard unavailable. Use Download JSON.";
    }
  });
  button("Download JSON", () => {
    const blob = new view.Blob([JSON.stringify(snapshot(), null, 2)], { type: "application/json" });
    const url = view.URL.createObjectURL(blob), a = doc.createElement("a");
    a.href = url; a.download = "realm-performance.json";
    root.append(a); a.click(); a.remove();
    view.setTimeout(() => view.URL.revokeObjectURL(url), 1000);
    status.textContent = "Report downloaded.";
  });
  root.addEventListener("toggle", () => { if (root.open) refresh(); });
  doc.body.append(root);
  return profiler;
}
